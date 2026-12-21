'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { sb } from '@/lib/supabase';
import { parseNum, scoreOf, tierOf, withU, type Scale } from '@/lib/num';

type Q = { id: string; prompt: string; answer: number; unit: string; scale: Scale; tol: number; explanation: string; category: string; pin_date: string | null; active: boolean; created_at: string };
const CATS = ['Cells', 'Genetics', 'Human body', 'Medicine', 'Dental', 'Microbes', 'Nervous system', 'Biochemistry', 'Plants & ecology'];
const blank = { prompt: '', answer: '', unit: '', scale: 'rel' as Scale, tol: '50', explanation: '', category: '', pin_date: '' };
const tolHelp: Record<Scale, string> = {
  rel: 'Zero points at this % error, e.g. 50 means a guess 50% off scores nothing.',
  log: 'Zero points when the guess is off by this factor, e.g. 10 = ten times too high or low. Best for huge numbers.',
  abs: 'Zero points when the guess is off by this many units, e.g. 3 for a pH.',
};
const SC: Record<string, Scale> = { log: 'log', percent: 'rel', rel: 'rel', absolute: 'abs', abs: 'abs' };

export default function Questions() {
  const [all, setAll] = useState<Q[] | null>(null);
  const [term, setTerm] = useState('');
  const [cat, setCat] = useState('');
  const [f, setF] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [tryG, setTryG] = useState('');
  const [msg, setMsg] = useState('');
  const [io, setIo] = useState('');
  const [armed, setArmed] = useState<string | null>(null);

  const load = useCallback(() => { sb().from('questions').select('*').order('created_at', { ascending: false }).then(({ data, error }) => { if (error) setMsg(error.message); setAll((data as Q[]) || []); }); }, []);
  useEffect(load, [load]);

  const shown = useMemo(() => (all || []).filter((q) => (!cat || q.category === cat) && (!term || (q.prompt + ' ' + q.explanation).toLowerCase().includes(term.toLowerCase()))), [all, cat, term]);
  const cats = useMemo(() => [...new Set([...CATS, ...(all || []).map((q) => q.category)])], [all]);

  function toRow() {
    const tol = parseFloat(f.tol);
    return { prompt: f.prompt.trim(), answer: parseNum(f.answer), unit: f.unit.trim(), scale: f.scale, tol: f.scale === 'rel' ? tol / 100 : tol, explanation: f.explanation.trim(), category: f.category.trim() || 'General', pin_date: f.pin_date || null };
  }
  const preview = (() => { const r = toRow(), g = parseNum(tryG); if (!isFinite(r.answer) || !(r.tol > 0) || !isFinite(g)) return '—'; const p = scoreOf(r, g); return `${p} points · ${tierOf(p).n}`; })();

  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg('');
    const r = toRow();
    if (r.prompt.length < 3) return setMsg('Write the question first.');
    if (!isFinite(r.answer)) return setMsg('The answer must be a number, e.g. 180 or 3.1 billion.');
    if (!(r.tol > 0)) return setMsg('Set how far off a guess can be before it scores zero.');
    if (r.scale === 'log' && (r.answer <= 0 || r.tol <= 1)) return setMsg('Orders-of-magnitude scoring needs a positive answer and a factor above 1.');
    const { error } = editing ? await sb().from('questions').update(r).eq('id', editing) : await sb().from('questions').insert(r);
    if (error) return setMsg('Couldn’t save: ' + error.message);
    setMsg(editing ? 'Saved changes.' : 'Added to the bank.'); setF(blank); setEditing(null); setTryG(''); load();
  }
  function edit(q: Q) {
    setEditing(q.id);
    setF({ prompt: q.prompt, answer: String(q.answer), unit: q.unit, scale: q.scale, tol: String(q.scale === 'rel' ? Math.round(q.tol * 100) : q.tol), explanation: q.explanation, category: q.category, pin_date: q.pin_date || '' });
    document.getElementById('qform')?.scrollIntoView({ behavior: 'smooth' });
  }
  async function toggle(q: Q) { await sb().from('questions').update({ active: !q.active }).eq('id', q.id); load(); }
  async function del(q: Q) {
    if (armed !== q.id) { setArmed(q.id); return; }
    const { error } = await sb().from('questions').delete().eq('id', q.id);
    setArmed(null); setMsg(error ? error.message : 'Deleted.'); load();
  }
  async function importIt() {
    let arr: Record<string, unknown>[];
    try { const j = JSON.parse(io); arr = Array.isArray(j) ? j : [j]; } catch { return setMsg('That isn’t valid JSON.'); }
    const rows = arr.map((o) => {
      const s = SC[String(o.scoring ?? o.scale ?? 'percent')] || 'rel';
      let tol = Number(o.tolerance ?? o.tol); if (o.tolerance != null && s === 'rel') tol /= 100;
      const a = o.answer;
      return { prompt: String(o.prompt ?? '').trim(), answer: typeof a === 'string' ? parseNum(a) : Number(a), unit: String(o.unit ?? ''), scale: s, tol: tol > 0 ? tol : s === 'log' ? 10 : s === 'abs' ? 1 : 0.5, explanation: String(o.explanation ?? ''), category: String(o.category ?? 'General'), pin_date: /^\d{4}-\d{2}-\d{2}$/.test(String(o.pin_date ?? o.date ?? '')) ? String(o.pin_date ?? o.date) : null };
    }).filter((r) => r.prompt.length >= 3 && isFinite(r.answer) && !(r.scale === 'log' && r.answer <= 0));
    if (!rows.length) return setMsg('No usable questions found. Each needs a prompt and a numeric answer.');
    const { error } = await sb().from('questions').insert(rows);
    setMsg(error ? 'Import failed: ' + error.message : `Imported ${rows.length} question${rows.length > 1 ? 's' : ''}.`); if (!error) { setIo(''); load(); }
  }
  function exportIt() {
    setIo(JSON.stringify((all || []).map((q) => ({ prompt: q.prompt, answer: q.answer, unit: q.unit, scoring: q.scale === 'rel' ? 'percent' : q.scale === 'abs' ? 'absolute' : 'log', tolerance: q.scale === 'rel' ? Math.round(q.tol * 100) : q.tol, category: q.category, explanation: q.explanation, ...(q.pin_date ? { pin_date: q.pin_date } : {}) })), null, 2));
  }

  return (
    <section>
      <form id="qform" onSubmit={save} className="card paper" style={{ marginBottom: 28 }}>
        <h2 style={{ fontSize: 26 }}>{editing ? 'Edit question' : 'Add a number question'}</h2>
        <label className="lbl" htmlFor="qp">Question</label>
        <textarea id="qp" className="field" maxLength={400} value={f.prompt} onChange={(e) => setF({ ...f, prompt: e.target.value })} placeholder="e.g. How many litres of plasma do your kidneys filter per day?" />
        <div className="grid2">
          <div><label className="lbl" htmlFor="qa">Correct answer</label><input id="qa" className="field" value={f.answer} onChange={(e) => setF({ ...f, answer: e.target.value })} placeholder="e.g. 180 or 3.1 billion" /></div>
          <div><label className="lbl" htmlFor="qu">Unit (optional)</label><input id="qu" className="field" maxLength={20} value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} placeholder="e.g. L, µm, %" /></div>
          <div><label className="lbl" htmlFor="qs">How to score closeness</label>
            <select id="qs" className="field" value={f.scale} onChange={(e) => { const s = e.target.value as Scale; setF({ ...f, scale: s, tol: s === 'log' ? '10' : s === 'abs' ? '1' : '50' }); }}>
              <option value="rel">Percentage error (most questions)</option><option value="log">Orders of magnitude (huge numbers)</option><option value="abs">Plus or minus a fixed amount</option>
            </select></div>
          <div><label className="lbl" htmlFor="qt">Zero points at…</label><input id="qt" className="field" inputMode="decimal" value={f.tol} onChange={(e) => setF({ ...f, tol: e.target.value })} /><p className="small muted" style={{ margin: '6px 0 0' }}>{tolHelp[f.scale]}</p></div>
          <div><label className="lbl" htmlFor="qc">Topic</label><input id="qc" className="field" list="qcats" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} placeholder="e.g. Human body" /><datalist id="qcats">{cats.map((c) => <option key={c} value={c} />)}</datalist></div>
          <div><label className="lbl" htmlFor="qd">Pin to a date (optional)</label><input id="qd" className="field" type="date" value={f.pin_date} onChange={(e) => setF({ ...f, pin_date: e.target.value })} /></div>
        </div>
        <label className="lbl" htmlFor="qx">Explanation shown after answering</label>
        <textarea id="qx" className="field" maxLength={600} value={f.explanation} onChange={(e) => setF({ ...f, explanation: e.target.value })} placeholder="One or two sentences: the answer, plus why it matters." />
        <label className="lbl" htmlFor="qg">Test the scoring with a guess</label>
        <div className="ctas"><input id="qg" className="field" style={{ flex: '1 1 160px', width: 'auto' }} value={tryG} onChange={(e) => setTryG(e.target.value)} placeholder="Type a guess" /><b style={{ fontFamily: 'var(--hd)' }}>{preview}</b></div>
        <div className="ctas" style={{ marginTop: 20 }}>
          <button className="big">{editing ? 'Save changes' : 'Add question'}</button>
          {editing && <button type="button" className="pill" onClick={() => { setEditing(null); setF(blank); }}>Cancel</button>}
        </div>
        {msg && <p className="okmsg">{msg}</p>}
      </form>

      <div className="ctas" style={{ marginBottom: 12 }}>
        <input className="field" style={{ flex: '2 1 220px', width: 'auto' }} placeholder="Search questions" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search" />
        <select className="field" style={{ flex: '1 1 160px', width: 'auto' }} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Topic"><option value="">All topics</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      <p className="small muted">{shown.length} shown · {(all || []).filter((q) => q.active).length} switched on</p>
      {!all ? <p className="muted">Loading…</p> : shown.map((q) => (
        <div key={q.id} className={`qrow${q.active ? '' : ' isoff'}`}>
          <div><b>{q.prompt}</b><small>{withU(q.answer, q.unit)} · {q.category} · {q.scale === 'log' ? `within ×${q.tol}` : q.scale === 'abs' ? `±${q.tol}` : `±${Math.round(q.tol * 100)}%`}{q.pin_date ? ' · pinned to ' + q.pin_date : ''}</small></div>
          <div className="acts">
            <button className={`mini${q.active ? ' on' : ''}`} onClick={() => toggle(q)} aria-pressed={q.active}>{q.active ? 'On' : 'Off'}</button>
            <button className="mini" onClick={() => edit(q)}>Edit</button>
            <button className="mini warn" onClick={() => del(q)}>{armed === q.id ? 'Sure?' : 'Delete'}</button>
          </div>
        </div>
      ))}

      <div className="card paper" style={{ marginTop: 28 }}>
        <h2 style={{ fontSize: 24 }}>Import / export</h2>
        <p className="small muted">JSON list, e.g. <code>{'[{"prompt":"…","answer":206,"unit":"bones","scoring":"percent","tolerance":35,"category":"Human body","explanation":"…"}]'}</code>. Scoring can be percent, log or absolute.</p>
        <textarea className="field" style={{ minHeight: 180, fontFamily: 'ui-monospace,monospace', fontSize: 14 }} value={io} onChange={(e) => setIo(e.target.value)} aria-label="Questions JSON" />
        <div className="ctas" style={{ marginTop: 12 }}>
          <button className="big" type="button" onClick={importIt}>Import</button>
          <button className="pill" type="button" onClick={exportIt}>Export all</button>
          <button className="pill" type="button" onClick={() => navigator.clipboard.writeText(io).then(() => setMsg('Copied.'), () => setMsg('Select the text and copy it.'))}>Copy</button>
        </div>
      </div>
    </section>
  );
}
