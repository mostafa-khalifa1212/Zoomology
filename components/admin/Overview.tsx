'use client';
import { useState } from 'react';
import { nice } from '@/lib/num';

export type OverviewData = {
  today: string; started_today: number; finished_today: number; avg_today: number | null; qotd_today: number; qotd_right_today: number;
  players_7d: number; signed_in_players: number; parties: number; questions_on: number; qotd_scheduled_ahead: number; next_empty_qotd: string | null;
};

function QotdLink() {
  const [ok, setOk] = useState(false);
  const url = window.location.origin + '/qotd';
  return (
    <div className="nudge" style={{ margin: '0 0 24px' }}>
      <span>Question-of-the-day link for your students: <a href="/qotd">{url.replace(/^https?:\/\//, '')}</a></span>
      <button className="mini" onClick={() => navigator.clipboard.writeText(url).then(() => setOk(true), () => {})}>{ok ? 'Copied' : 'Copy link'}</button>
    </div>
  );
}

export default function Overview({ data, go }: { data: OverviewData; go: (t: 'qotd' | 'bank' | 'days' | 'set') => void }) {
  const s: [string, string | number][] = [
    ['Started today’s game', data.started_today],
    ['Finished it', data.finished_today],
    ['Average score today', data.avg_today ?? '—'],
    ['Answered today’s QOTD', data.qotd_today],
    ['Got the QOTD right', data.qotd_today ? `${Math.round((data.qotd_right_today / data.qotd_today) * 100)}%` : '—'],
    ['Players this week', data.players_7d],
    ['Signed-in players', data.signed_in_players],
    ['Parties', data.parties],
    ['Number questions on', data.questions_on],
    ['QOTDs scheduled ahead', data.qotd_scheduled_ahead],
  ];
  return (
    <section>
      <h1 style={{ fontSize: 'clamp(30px,4vw,44px)', marginBottom: 6 }}>{nice(data.today, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
      {data.next_empty_qotd && (
        <p className="hand" style={{ marginBottom: 20 }}>
          {data.next_empty_qotd === data.today ? 'Today has no question of the day yet!' : `Questions of the day are set until ${nice(data.next_empty_qotd)}.`}{' '}
          <button className="mini" onClick={() => go('qotd')}>Set more</button>
        </p>
      )}
      <QotdLink />
      <div className="stats">{s.map(([l, v]) => <div key={l} className="stat"><b>{v}</b><span>{l}</span></div>)}</div>
      <div className="card paper" style={{ marginTop: 28 }}>
        <h2 style={{ fontSize: 24, marginBottom: 8 }}>How it works</h2>
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          <li><b>Question of the day</b>: write one MCQ per day, or paste a whole batch from a spreadsheet. Each wrong option can have a one-line “why it’s wrong”.</li>
          <li><b>Number questions</b>: the bank the daily game draws from. Pin a question to a date to force it into that day’s game.</li>
          <li><b>Daily sets</b>: preview what any day’s game will contain. A day’s set is locked as soon as someone plays it.</li>
          <li>This page isn’t linked anywhere in the student site. Only Google accounts on the teacher list can use it.</li>
        </ul>
      </div>
    </section>
  );
}
