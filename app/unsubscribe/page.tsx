'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Header, Footer } from '@/components/Chrome';

export default function Unsubscribe() {
  const [st, setSt] = useState<'ask' | 'busy' | 'done' | 'bad'>('ask');
  async function stop() {
    setSt('busy');
    try {
      const r = await fetch('/api/unsubscribe' + window.location.search, { method: 'POST' });
      setSt((await r.json()).ok ? 'done' : 'bad');
    } catch { setSt('bad'); }
  }
  return (
    <>
      <Header focus />
      <main className="wrap qpage">
        <div className="card paper tape">
          {st === 'done' ? <><h1 style={{ fontSize: 34 }}>Done, no more emails</h1><p>You can switch them back on any time from the question page.</p><Link className="big" href="/qotd">Question of the day</Link></>
            : st === 'bad' ? <><h1 style={{ fontSize: 34 }}>That didn’t work</h1><p>Sign in with Google on the question page and switch off “Email me daily” there.</p><Link className="big" href="/qotd">Question of the day</Link></>
              : <><h1 style={{ fontSize: 34 }}>Stop the daily question emails?</h1><p>You’ll keep your account and your progress.</p><button className="big" disabled={st === 'busy'} onClick={stop}>{st === 'busy' ? 'Stopping…' : 'Stop the emails'}</button></>}
        </div>
      </main>
      <Footer />
    </>
  );
}
