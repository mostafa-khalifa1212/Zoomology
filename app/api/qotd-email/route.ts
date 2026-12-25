import { NextResponse } from 'next/server';
import { dbCall, mailReady, sendAll, type Person, type Question } from '@/lib/mailer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Called by the database every few minutes while students are still owed today's email. */
export async function POST(req: Request) {
  const key = req.headers.get('x-email-key');
  if (!key) return NextResponse.json({ error: 'not allowed' }, { status: 401 });
  if (!mailReady()) return NextResponse.json({ error: 'GMAIL_USER and GMAIL_APP_PASSWORD are not set' }, { status: 503 });
  let job: Question & { d: string; to: Person[] };
  try { job = await dbCall('email_claim', { p_key: key, p_limit: 25 }); }
  catch (e) { const m = (e as Error).message; return NextResponse.json({ error: m }, { status: m === 'not allowed' ? 401 : 500 }); }
  if (!job.to.length) return NextResponse.json({ sent: 0 });
  const results = await sendAll(job.to, job);
  await dbCall('email_done', { p_key: key, p_d: job.d, p_results: results });
  return NextResponse.json({ sent: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length });
}
