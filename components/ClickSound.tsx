'use client';
import { useEffect } from 'react';
import { sfx } from '@/lib/sfx';

/** One quiet tap for every button and button-like link on the site. Follows the header's sound switch. */
export default function ClickSound() {
  useEffect(() => {
    const f = (e: MouseEvent) => {
      const b = (e.target as Element | null)?.closest?.('button, a.big, a.pill, a.mini, a.soc, .logo');
      if (b && !(b as HTMLButtonElement).disabled) sfx.tap();
    };
    document.addEventListener('click', f, true);
    return () => document.removeEventListener('click', f, true);
  }, []);
  return null;
}
