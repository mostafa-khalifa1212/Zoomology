'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { rpc, sb } from '@/lib/supabase';
import { addDays, dparse, nice } from '@/lib/num';

type Opt = { key: string; text: string; why: string };
type Row = { d: string; stem: string; image_url: string | null; options: Opt[]; correct: string; explanation: string; source: string };
const KEYS = ['A', 'B', 'C', 'D'];
const emptyRow = (d: string): Row => ({ d, stem: '', image_url: null, options: KEYS.map((key) => ({ key, text: '', why: '' })), correct: 'A', explanation: '', source: '' });
const HEAD = ['question', 'A', 'B', 'C', 'D', 'correct', 'explanation', 'why A', 'why B', 'why C', 'why D', 'source', 'image url'];

function parseTsvLine(line: string) { return line.split('\t').map((c) => c.trim().replace(/^"(.*)"$/s, '$1').replace(/""/g, '"')); }
/** Accepts a JSON list, or rows pasted from Google Sheets / Excel (tab-separated) in the template's column order. */
type BRow = Omit<Row, 'd'> & { date?: string };
function parseBatch(text: string): BRow[] {
  const t = text.trim();
  if (!t) return [];
  if (t.startsWith('[') || t.startsWith('{')) {
    const j = JSON.parse(t), arr = Array.isArray(j) ? j : [j];
    return arr.map((o: Record<string, unknown>) => {
      const opts = o.options as Record<string, string> | { key: string; text: string; why?: string }[];
      const why = (o.why || {}) as Record<string, string>;
      const options = KEYS.map((k, i) => {
        if (Array.isArray(opts)) { const x = opts.find((y) => y.key === k) || opts[i]; return { key: k, text: String(x?.text ?? ''), why: String(x?.why ?? why[k] ?? '') }; }
        return { key: k, text: String(opts?.[k] ?? ''), why: String(why[k] ?? '') };
      });
      return { stem: String(o.stem ?? o.question ?? ''), image_url: (o.image_url as string) || null, options, correct: String(o.correct ?? '').toUpperCase(), explanation: String(o.explanation ?? ''), source: String(o.source ?? ''), date: /^\d{4}-\d{2}-\d{2}$/.test(String(o.date ?? '')) ? String(o.date) : undefined };
    });
  }
  const lines = t.split(/\r?\n/).filter((l) => l.trim());
  const rows = lines.map(parseTsvLine).filter((c) => !/^(question|stem)$/i.test(c[0]));
  return rows.map((c) => ({
    stem: c[0] || '', options: KEYS.map((k, i) => ({ key: k, text: c[1 + i] || '', why: c[7 + i] || '' })), correct: (c[5] || '').toUpperCase().trim(),
    explanation: c[6] || '', source: c[11] || '', image_url: c[12] || null,
  }));
}

export default function QotdAdmin({ today }: { today: string }) {
  const [range, setRange] = useState(60);
  const [rows, setRows] = useState<Map<string, Row>>(new Map());
  const [stats, setStats] = useState<Record<string, { n: number; right: number }>>({});
  const [sel, setSel] = useState(today);
  const [f, setF] = useState<Row>(emptyRow(today));
  const [orig, setOrig] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [batch, setBatch] = useState('');
  const [bStart, setBStart] = useState('');
  const [skip, setSkip] = useState(true);
  const [bMsg, setBMsg] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const from = addDays(today, -14), to = addDays(today, range);
  const load = useCallback(async () => {
    const { data } = await sb().from('qotd').select('*').gte('d', addDays(today, -400)).order('d');
    setRows(new Map(((data as Row[]) || []).map((r) => [r.d, r])));
    setLoaded(true);
    rpc<Record<string, { n: number; right: number }>>('admin_qotd_stats', { p_from: addDays(today, -60), p_to: today }).then((s) => setStats(s || {}), () => {});
  }, [today]);
  useEffect(() => { load(); }, [load]);

  const days = useMemo(() => { const out: string[] = []; for (let d = from; dparse(d) <= dparse(to); d = addDays(d, 1)) out.push(d); return out; }, [from, to]);
  const nextEmpty = useCallback((after: string, m = rows) => { let d = after; for (let i = 0; i < 800; i++) { d = addDays(d, 1); if (!m.has(d)) return d; } return d; }, [rows]);
  useEffect(() => { if (!bStart && loaded) setBStart(rows.has(today) ? nextEmpty(addDays(today, -1)) : today); }, [rows, today, bStart, nextEmpty, loaded]);

  function pick(d: string) {
    setSel(d); setMsg(''); setConfirmDel(false);
    const r = rows.get(d);
    setF(r ? JSON.parse(JSON.stringify(r)) : emptyRow(d)); setOrig(r ? d : null);
    document.getElementById('qeditor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  const setOpt = (i: number, k: 'text' | 'why', v: string) => setF((x) => ({ ...x, options: x.options.map((o, j) => (j === i ? { ...o, [k]: v } : o)) }));

  async function upload(file: File) {
    if (!file.type.startsWith('image/')) return setMsg('That file isn’t an image.');
    if (file.size > 5 * 1024 * 1024) return setMsg('Images must be under 5 MB.');
    setBusy(true); setMsg('Uploading image…');
    const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace('svg+xml', 'svg');
    const path = `${f.d}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await sb().storage.from('qotd').upload(path, file, { contentType: file.type, upsert: false });
    setBusy(false);
    if (error) return setMsg('Upload failed: ' + error.message);
    const { data } = sb().storage.from('qotd').getPublicUrl(path);
    setF((x) => ({ ...x, image_url: data.publicUrl })); setMsg('Image added.');
  }
  function onPaste(e: React.ClipboardEvent) {
    const item = [...e.clipboardData.items].find((i) => i.type.startsWith('image/'));
    const file = item?.getAsFile();
    if (file) { e.preventDefault(); upload(file); }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg('');
    if (!f.stem.trim()) return setMsg('Write the question first.');
    if (f.options.some((o) => !o.text.trim())) return setMsg('Fill in all four options.');
    if (orig !== f.d && rows.has(f.d)) return setMsg(`${nice(f.d)} already has a question. Pick another date or edit that one.`);
    setBusy(true);
    const row = { ...f, stem: f.stem.trim(), explanation: f.explanation.trim(), source: f.source.trim(), options: f.options.map((o) => ({ key: o.key, text: o.text.trim(), why: o.key === f.correct ? '' : o.why.trim() })) };
    const { error } = await sb().from('qotd').upsert(row);
    if (!error && orig && orig !== f.d) await sb().from('qotd').delete().eq('d', orig);
    setBusy(false);
    if (error) return setMsg('Couldn’t save: ' + error.message);
    const m = new Map(rows); if (orig && orig !== f.d) m.delete(orig); m.set(f.d, row); setRows(m);
    const nx = nextEmpty(f.d, m);
    setSel(nx); setF(emptyRow(nx)); setOrig(null);
    setMsg(`Saved for ${nice(row.d)}. Next empty day is ${nice(nx)} — keep going below.`);
    load();
  }
  async function del() {
    if (!orig) return;
    if (!confirmDel) { setConfirmDel(true); return; }
    const { error } = await sb().from('qotd').delete().eq('d', orig);
    setConfirmDel(false);
    if (error) return setMsg(error.message);
    setMsg(`Deleted the question for ${nice(orig)}.`); setF(emptyRow(orig)); setOrig(null); load();
  }

  const parsed = useMemo(() => { try { return { list: parseBatch(batch), err: '' }; } catch (e) { return { list: [], err: (e as Error).message }; } }, [batch]);
  const plan = useMemo(() => {
    const out: { d: string; r: BRow; bad: string }[] = [];
    let d = addDays(bStart || today, -1);
    const taken = new Set(rows.keys());
    for (const r of parsed.list) {
      let date = r.date;
      if (!date) { d = addDays(d, 1); if (skip) while (taken.has(d)) d = addDays(d, 1); date = d; }
      taken.add(date);
      const bad = !r.stem ? 'no question' : r.options.some((o) => !o.text) ? 'missing an option' : !KEYS.includes(r.correct) ? 'correct must be A–D' : '';
      out.push({ d: date, r, bad });
    }
    return out;
  }, [parsed, bStart, skip, rows, today]);
  async function schedule() {
    const good = plan.filter((p) => !p.bad);
    if (!good.length) return setBMsg('Nothing valid to schedule yet.');
    const { error } = await sb().from('qotd').upsert(good.map(({ d, r }) => ({ d, stem: r.stem, image_url: r.image_url || null, options: r.options.map((o) => ({ ...o, why: o.key === r.correct ? '' : o.why })), correct: r.correct, explanation: r.explanation, source: r.source })));
    if (error) return setBMsg('Couldn’t schedule: ' + error.message);
    setBMsg(`Scheduled ${good.length} question${good.length > 1 ? 's' : ''}: ${nice(good[0].d)} → ${nice(good[good.length - 1].d)}.`); setBatch(''); setBStart(''); load();
  }
  function template() {
    const csv = [HEAD, ['Which statement about … is correct?', 'Option A', 'Option B', 'Option C', 'Option D', 'B', 'One-line reason B is right', 'Why A is wrong', '', 'Why C is wrong', 'Why D is wrong', '9700/12/M/J/24 Q7', '']]
      .map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'qotd-template.csv'; a.click();
  }

  const filled = days.filter((d) => d >= today && rows.has(d)).length;
  return (
    <section>
      <div className="sec-h">
        <div><h2 style={{ fontSize: 30 }}>Question of the day</h2><p className="muted" style={{ margin: '4px 0 0' }}>{filled} of the next {range + 1} days are set. Click a day to write or edit it.</p></div>
      </div>
      <div className="cal" role="list">
        {days.map((d) => {
          const r = rows.get(d), s = stats[d];
          return (
            <button key={d} role="listitem" className={`${r ? 'has' : ''}${d === sel ? ' sel' : ''}`} onClick={() => pick(d)} style={d < today ? { opacity: 0.7 } : undefined}>
              <b>{d === today ? 'Today' : nice(d)}</b>
              <small>{r ? r.stem : d < today ? '—' : 'Empty'}</small>
              {s && <small>{s.n} answered · {Math.round((s.right / s.n) * 100)}% right</small>}
            </button>
          );
        })}
      </div>
      <button className="mini" style={{ marginTop: 10 }} onClick={() => setRange(range + 60)}>Show 60 more days</button>

      <form id="qeditor" onSubmit={save} onPaste={onPaste} className="card paper" style={{ marginTop: 28 }}>
        <div className="sec-h" style={{ marginBottom: 6 }}>
          <h2 style={{ fontSize: 26 }}>{orig ? 'Edit' : 'Write'} the question for {nice(f.d, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          <input type="date" className="field" style={{ width: 'auto' }} value={f.d} onChange={(e) => e.target.value && setF({ ...f, d: e.target.value })} aria-label="Date" />
        </div>
        {orig && stats[orig]?.n ? <p className="err" style={{ margin: '4px 0 0' }}>{stats[orig].n} student{stats[orig].n === 1 ? ' has' : 's have'} already answered this one — changing it changes it for them too.</p> : null}
        <label className="lbl" htmlFor="stem">Question</label>
        <textarea id="stem" className="field" value={f.stem} onChange={(e) => setF({ ...f, stem: e.target.value })} placeholder="Type or paste the question stem. Line breaks are kept." />
        <label className="lbl">Diagram or table (optional)</label>
        <div className="ctas">
          <label className="pill" style={{ cursor: 'pointer' }}>Upload image<input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></label>
          <span className="small muted">…or paste a screenshot anywhere in this form (Ctrl/Cmd + V).</span>
          {f.image_url && <button type="button" className="mini warn" onClick={() => setF({ ...f, image_url: null })}>Remove image</button>}
        </div>
        {f.image_url && <img className="imgprev" src={f.image_url} alt="Question diagram" />}

        <label className="lbl">Options — click a letter to mark the correct answer</label>
        {f.options.map((o, i) => (
          <div key={o.key} className="optedit">
            <button type="button" className={`key${f.correct === o.key ? ' correct' : ''}`} onClick={() => setF({ ...f, correct: o.key })} aria-pressed={f.correct === o.key} aria-label={`Mark ${o.key} as correct`}>{o.key}</button>
            <div>
              <textarea className="field" value={o.text} onChange={(e) => setOpt(i, 'text', e.target.value)} placeholder={`Option ${o.key}`} aria-label={`Option ${o.key}`} />
              {f.correct === o.key ? <p className="small okmsg" style={{ margin: '6px 0 0' }}>✓ Correct answer</p> : (
                <input className="field" style={{ marginTop: 6, minHeight: 40 }} value={o.why} onChange={(e) => setOpt(i, 'why', e.target.value)} placeholder={`Why ${o.key} is wrong (one line, shown if a student picks it)`} aria-label={`Why ${o.key} is wrong`} />
              )}
            </div>
          </div>
        ))}
        <div className="grid2">
          <div><label className="lbl" htmlFor="expl">One-line explanation of the answer</label><input id="expl" className="field" value={f.explanation} onChange={(e) => setF({ ...f, explanation: e.target.value })} placeholder="Why the correct answer is right" /></div>
          <div><label className="lbl" htmlFor="srcf">Source (optional)</label><input id="srcf" className="field" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} placeholder="e.g. 9700/12/M/J/24 Q7" /></div>
        </div>
        <div className="ctas" style={{ marginTop: 20 }}>
          <button className="big" disabled={busy}>{busy ? 'Saving…' : 'Save & go to next empty day'}</button>
          {orig && <button type="button" className="mini warn" onClick={del}>{confirmDel ? 'Click again to delete' : 'Delete this day'}</button>}
        </div>
        {msg && <p className="okmsg">{msg}</p>}
      </form>

      <div className="card paper" style={{ marginTop: 28 }}>
        <h2 style={{ fontSize: 26 }}>Schedule a batch</h2>
        <p className="muted" style={{ marginTop: 6 }}>Fill in the spreadsheet template (one question per row), select the rows in Google Sheets or Excel, copy, and paste them below. Questions go onto consecutive days from the start date. JSON works too.</p>
        <div className="ctas"><button type="button" className="pill" onClick={template}>Download spreadsheet template</button></div>
        <label className="lbl" htmlFor="batch">Paste rows here</label>
        <textarea id="batch" className="field" style={{ minHeight: 160, fontFamily: 'ui-monospace,monospace', fontSize: 13 }} value={batch} onChange={(e) => { setBatch(e.target.value); setBMsg(''); }} placeholder={HEAD.join('  ⇥  ')} />
        <div className="grid2">
          <div><label className="lbl" htmlFor="bstart">First day</label><input id="bstart" type="date" className="field" value={bStart} onChange={(e) => setBStart(e.target.value)} /></div>
          <div><label className="lbl" htmlFor="bskip"><input id="bskip" type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} /> Skip days that already have a question</label><p className="small muted">Untick to overwrite them.</p></div>
        </div>
        {parsed.err && <p className="err">Couldn’t read that: {parsed.err}</p>}
        {plan.length > 0 && (
          <div style={{ marginTop: 14 }}>
            {plan.map((p, i) => <div key={i} className="qrow"><div><b>{nice(p.d)} · {p.r.stem.slice(0, 120) || '(no question)'}</b><small>Correct: {p.r.correct || '?'}{p.r.image_url ? ' · has image' : ''}</small>{p.bad && <small className="err"> Skipped: {p.bad}</small>}</div></div>)}
            <div className="ctas" style={{ marginTop: 12 }}><button className="big" type="button" onClick={schedule}>Schedule {plan.filter((p) => !p.bad).length} question{plan.filter((p) => !p.bad).length === 1 ? '' : 's'}</button></div>
          </div>
        )}
        {bMsg && <p className="okmsg">{bMsg}</p>}
      </div>
    </section>
  );
}
