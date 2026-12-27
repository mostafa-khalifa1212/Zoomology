// Server only: builds and sends the daily question email through the teacher's Gmail.
import nodemailer from 'nodemailer';

export const mailReady = () => !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);

/** Call a database function with the public key (or a signed-in user's token). */
export async function dbCall<T>(fn: string, args: object, token?: string): Promise<T> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Supabase keys are missing');
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST', cache: 'no-store',
    headers: { apikey: key, 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : key.startsWith('eyJ') ? { authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify(args),
  });
  const text = await r.text();
  if (!r.ok) { let m = text; try { m = JSON.parse(text).message || text; } catch {} throw new Error(m.slice(0, 300)); }
  return (text ? JSON.parse(text) : null) as T;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export type Person = { id: string; email: string; name: string | null; token: string | null };
export type Question = { stem: string; has_image: boolean; site: string };

export function buildMail(p: Person, q: Question) {
  const site = q.site.replace(/\/$/, ''), link = `${site}/qotd`;
  const off = p.token ? `${site}/unsubscribe?t=${p.token}` : link;
  const stem = q.stem.length > 420 ? q.stem.slice(0, 400).replace(/\s+\S*$/, '') + '…' : q.stem;
  const hi = p.name ? `Hi ${p.name},` : 'Hi,';
  const html = `<!doctype html><html><body style="margin:0;background:#f2eee7;padding:24px 12px;font-family:Helvetica,Arial,sans-serif;color:#1c1b18">
<table role="presentation" align="center" width="100%" style="max-width:560px;margin:auto;background:#fcf9f4;border:2px solid #1c1b18"><tr><td style="padding:26px 26px 30px">
<p style="margin:0 0 14px;font-size:13px;font-weight:bold;letter-spacing:1.5px;color:#c24400">QUESTION OF THE DAY</p>
<p style="margin:0 0 14px;font-size:16px">${esc(hi)} today’s biology question is up:</p>
<p style="margin:0 0 20px;font-family:Georgia,serif;font-size:20px;line-height:1.4;font-weight:bold">${esc(stem).replace(/\n/g, '<br>')}</p>
${q.has_image ? '<p style="margin:0 0 20px;font-size:14px;color:#5f5a51">This one has a diagram, so open it on the site to see it.</p>' : ''}
<a href="${esc(link)}" style="display:inline-block;background:#ff5a0a;color:#1c1b18;font-weight:bold;font-size:17px;text-decoration:none;padding:14px 24px;border:2px solid #1c1b18">Answer it now</a>
</td></tr></table>
<p style="max-width:560px;margin:16px auto 0;font-size:12px;line-height:1.5;color:#5f5a51;text-align:center">You get this because you signed in to Zoomology with Google. <a href="${esc(off)}" style="color:#5f5a51">Stop these emails</a></p>
</body></html>`;
  return {
    to: p.email,
    subject: 'Today’s biology question is up',
    html,
    text: `${hi} today's biology question is up:\n\n${stem}\n\nAnswer it: ${link}\n\nStop these emails: ${off}`,
    headers: p.token ? { 'List-Unsubscribe': `<${site}/api/unsubscribe?t=${p.token}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : undefined,
  };
}

const transport = () => nodemailer.createTransport({
  ...(process.env.SMTP_TEST_PORT ? { host: '127.0.0.1', port: +process.env.SMTP_TEST_PORT, secure: false, ignoreTLS: true } : { host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: process.env.GMAIL_USER!.trim(), pass: process.env.GMAIL_APP_PASSWORD!.replace(/\s/g, '') } }),
  pool: true, maxConnections: 3, connectionTimeout: 15000, socketTimeout: 20000,
});
const from = () => ({ name: 'Mostafa Khalifa · Biology', address: process.env.GMAIL_USER!.trim() });

export async function sendAll(people: Person[], q: Question) {
  const tx = transport();
  const out = await Promise.all(people.map(async (p) => {
    try { await tx.sendMail({ from: from(), ...buildMail(p, q) }); return { id: p.id, ok: true }; }
    catch (e) { return { id: p.id, ok: false, error: (e as Error).message.slice(0, 280) }; }
  }));
  tx.close();
  return out;
}

export type Milestone = { id: string; name: string; email: string; points: number; total: number };

/** Tells the teacher that a student has collected another 10 blue points. */
export async function sendMilestones(teachers: string[], items: Milestone[], site: string) {
  const tx = transport();
  const out = await Promise.all(items.map(async (m) => {
    const line = `${m.name.replace(/\s+/g, ' ')} has gained 10 points! buy them a chocolate!`;
    const more = `${m.points} blue points in total. ${m.email}`;
    const html = `<!doctype html><html><body style="margin:0;background:#f2eee7;padding:24px 12px;font-family:Helvetica,Arial,sans-serif;color:#1c1b18">
<table role="presentation" align="center" width="100%" style="max-width:560px;margin:auto;background:#fcf9f4;border:2px solid #1c1b18"><tr><td style="padding:26px 26px 30px">
<p style="margin:0 0 14px;font-size:26px">&#128309; &#127851;</p>
<p style="margin:0 0 14px;font-family:Georgia,serif;font-size:24px;line-height:1.35;font-weight:bold">${esc(line)}</p>
<p style="margin:0 0 22px;font-size:15px;color:#5f5a51">${esc(more)}</p>
<a href="${esc(site.replace(/\/$/, ''))}/admin#students" style="display:inline-block;background:#ff5a0a;color:#1c1b18;font-weight:bold;font-size:16px;text-decoration:none;padding:12px 20px;border:2px solid #1c1b18">See everyone’s points</a>
</td></tr></table></body></html>`;
    try { await tx.sendMail({ from: { ...from(), name: 'Zoomology' }, to: teachers, subject: line, html, text: `${line}\n\n${more}` }); return { id: m.id, points: m.points, ok: true }; }
    catch (e) { return { id: m.id, points: m.points, ok: false, error: (e as Error).message.slice(0, 280) }; }
  }));
  tx.close();
  return out;
}
