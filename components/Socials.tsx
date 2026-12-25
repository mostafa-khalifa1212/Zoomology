export const WHATSAPP = 'https://wa.me/201550881126';
export const EMAIL = 'mostafakhalifaa1212@gmail.com';
const L = [
  ['Instagram', 'https://www.instagram.com/mostafakhalifaaa', <path key="i" fill="none" stroke="currentColor" strokeWidth="2" d="M7.5 3h9A4.5 4.5 0 0 1 21 7.5v9a4.5 4.5 0 0 1-4.5 4.5h-9A4.5 4.5 0 0 1 3 16.5v-9A4.5 4.5 0 0 1 7.5 3zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM17.2 6.7v.1" strokeLinecap="round" />],
  ['YouTube', 'https://www.youtube.com/@MostafaKhalifaa', <path key="y" fill="currentColor" d="M22 8.2a3 3 0 0 0-2.1-2.3C18 5.4 12 5.4 12 5.4s-6 0-7.9.5A3 3 0 0 0 2 8.2C1.6 10 1.6 12 1.6 12s0 2 .4 3.8A3 3 0 0 0 4.1 18c1.9.6 7.9.6 7.9.6s6 0 7.9-.6a3 3 0 0 0 2.1-2.2c.4-1.8.4-3.8.4-3.8s0-2-.4-3.8zM10 15.2V8.8l5.3 3.2z" />],
  ['WhatsApp', WHATSAPP, <path key="w" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" d="M3.5 20.5l1.3-4.5A8.7 8.7 0 1 1 8.2 19.3zM9 8.2c-.6 2.8 3.3 7 6.3 6.7l.9-1.7-2-1.2-1 .9c-1-.4-1.9-1.3-2.3-2.3l.9-1-1.1-2z" />],
  ['Email', 'mailto:' + EMAIL, <path key="e" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" d="M3 5.5h18v13H3zM3 6l9 7 9-7" />],
] as const;

export default function Socials() {
  return (
    <div className="socs">
      {L.map(([n, href, icon]) => (
        <a key={n} className="soc" href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true">{icon}</svg>{n}</a>
      ))}
    </div>
  );
}
