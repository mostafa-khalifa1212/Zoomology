'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { addDays, dparse, nice, tierOf } from '@/lib/num';
import { Header, Footer, SetupNotice } from '@/components/Chrome';
import { Words } from '@/components/Motion';

export default function Archive() {
  const { ready, stats, refreshStats, error } = useAuth();
  const [shown, setShown] = useState(30);
  useEffect(() => { if (ready) refreshStats(); }, [ready, refreshStats]);

  const days = useMemo(() => {
    if (!stats) return [];
    const out: string[] = [];
    let d = stats.today;
    while (dparse(d) >= dparse(stats.epoch) && out.length < 1000) { out.push(d); d = addDays(d, -1); }
    return out;
  }, [stats]);
  const hist = useMemo(() => new Map((stats?.history || []).map((h) => [h.d, h])), [stats]);
  const qh = useMemo(() => new Map((stats?.qotd_history || []).map((h) => [h.d, h.correct])), [stats]);
  const qd = useMemo(() => new Set(stats?.qotd_dates || []), [stats]);

  if (error === 'setup') return <SetupNotice />;
  return (
    <>
      <Header />
      <main className="wrap" style={{ paddingTop: 54 }}>
        <Words as="h1" className="ptitle">Every game so far</Words>
        <p className="hand" style={{ marginBottom: 34 }}>Missed a day? Catch up here. Past games don’t count for streaks.</p>
        {!stats ? <p className="muted">Loading…</p> : (
          <div className="arch">
            {days.slice(0, shown).map((d) => {
              const h = hist.get(d), num = Math.round((dparse(d).getTime() - dparse(stats.epoch).getTime()) / 864e5) + 1;
              const q = qh.get(d);
              return (
                <div key={d} className={`arow${h ? '' : ' new'}`}>
                  <div className="dt"><b>#{num}</b><small>{d === stats.today ? 'Today' : nice(d)}</small></div>
                  <div>
                    {h ? <span className="sq">{h.squares.map((p, i) => <i key={i} style={{ background: tierOf(p).c }} />)}</span> : <span className="muted">Not played yet</span>}
                    {h && !h.live && <span className="chip" style={{ marginLeft: 8 }}>archive</span>}
                  </div>
                  <div className="sc">{h ? `${h.total}/${h.max}` : ''}</div>
                  <div className="acts">
                    <Link className="mini" href={`/play?d=${d}`}>{h ? 'Review' : 'Play'}</Link>
                    {qd.has(d) && <Link className={`mini${q === undefined ? '' : ''}`} href={`/qotd?d=${d}`}>QOTD {q === undefined ? '' : q ? '✓' : '✗'}</Link>}
                  </div>
                </div>
              );
            })}
            {days.length > shown && <button className="pill" onClick={() => setShown(shown + 30)}>Show older days</button>}
          </div>
        )}
        <section id="qotd" style={{ paddingBottom: 48 }}>
          <h2 className="scrib" data-in style={{ display: 'inline-block', marginBottom: 24, fontSize: 'clamp(36px,4.4vw,56px)' }}>Past questions of the day</h2>
          {!stats ? null : (stats.qotd_dates || []).length === 0 ? <p className="empty">No questions of the day yet.</p> : (
            <div className="cal">
              {(stats.qotd_dates || []).map((d) => {
                const c = qh.get(d);
                return <Link key={d} href={`/qotd?d=${d}`} className="pill" style={{ justifyContent: 'space-between' }}>{d === stats.today ? 'Today' : nice(d)} <span>{c === undefined ? '•' : c ? '✓' : '✗'}</span></Link>;
              })}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}
