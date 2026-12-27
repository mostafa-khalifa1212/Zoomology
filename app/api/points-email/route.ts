import { NextResponse } from 'next/server';
import { dbCall, mailReady, sendMilestones, type Milestone } from '@/lib/mailer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Called by the database when a student reaches 10, 20, 30… blue points. */
export async function POST(req: Request) {
  const key = req.headers.get('x-email-key');
  if (!key) return NextResponse.json({ error: 'not allowed' }, { status: 401 });
  if (!mailReady()) return NextResponse.json({ error: 'GMAIL_USER and GMAIL_APP_PASSWORD are not set' }, { status: 503 });
  let job: { teachers: string[]; items: Milestone[]; site: string };
  try { job = await dbCall('points_claim', { p_key: key }); }
  catch (e) { const m = (e as Error).message; return NextResponse.json({ error: m }, { status: m === 'not allowed' ? 401 : 500 }); }
  if (!job.items.length) return NextResponse.json({ sent: 0 });
  const results = await sendMilestones(job.teachers, job.items, job.site);
  await dbCall('points_done', { p_key: key, p_results: results });
  return NextResponse.json({ sent: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length });
}
