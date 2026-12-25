import { NextResponse } from 'next/server';
import { dbCall, mailReady, sendAll } from '@/lib/mailer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const auth = (req: Request) => (req.headers.get('authorization') || '').replace(/^Bearer /, '');

/** Is the Gmail sender set up? Teachers only. */
export async function GET(req: Request) {
  try { await dbCall('admin_email_status', {}, auth(req) || 'none'); } catch { return NextResponse.json({ error: 'Teachers only' }, { status: 401 }); }
  return NextResponse.json({ ready: mailReady() });
}

/** "Send me a test": emails the signed-in teacher only. */
export async function POST(req: Request) {
  const token = auth(req);
  let st: { site: string };
  try { st = await dbCall('admin_email_status', {}, token || 'none'); } catch { return NextResponse.json({ error: 'Teachers only' }, { status: 401 }); }
  if (!mailReady()) return NextResponse.json({ error: 'Add GMAIL_USER and GMAIL_APP_PASSWORD in Vercel first, then redeploy.' }, { status: 503 });
  try {
    const email = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).email as string;
    const q = await dbCall<{ stem: string; image_url: string | null } | null>('get_qotd', { p_d: null }, token);
    const [r] = await sendAll([{ id: 'test', email, name: null, token: null }], { stem: q?.stem || 'This is a test. Today has no question set yet, so students would get no email.', has_image: !!q?.image_url, site: st.site });
    return r.ok ? NextResponse.json({ to: email }) : NextResponse.json({ error: r.error }, { status: 502 });
  } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 500 }); }
}
