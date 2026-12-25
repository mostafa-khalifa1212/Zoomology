import { NextResponse } from 'next/server';
import { dbCall } from '@/lib/mailer';

export const dynamic = 'force-dynamic';
const token = (req: Request) => new URL(req.url).searchParams.get('t') || '';

/** One-click unsubscribe (the button Gmail shows next to the sender), also used by /unsubscribe. */
export async function POST(req: Request) {
  try { return NextResponse.json({ ok: await dbCall<boolean>('email_unsubscribe', { p_token: token(req) }) }); }
  catch { return NextResponse.json({ ok: false }, { status: 400 }); }
}
/** Opening the link only shows the page: mail scanners open links, and that shouldn't unsubscribe anyone. */
export const GET = (req: Request) => NextResponse.redirect(new URL('/unsubscribe?t=' + encodeURIComponent(token(req)), req.url));
