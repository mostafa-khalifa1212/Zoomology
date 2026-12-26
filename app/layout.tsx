import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth';
import Confetti from '@/components/Confetti';
import ClickSound from '@/components/ClickSound';
import Motion from '@/components/Motion';

export const metadata: Metadata = {
  metadataBase: new URL('https://zoomology.vercel.app'),
  title: 'Zoomology · the daily biology guessing game',
  description: 'Seven biology questions a day, and every answer is a number. The closer you guess, the deeper the microscope zooms. Free, no account needed. By Mostafa Khalifa.',
  openGraph: {
    title: 'Zoomology · the daily biology guessing game',
    description: 'Guess the number. The closer you are, the deeper you zoom.',
    type: 'website',
  },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#fdf8f2' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('mo');try{document.documentElement.dataset.theme=localStorage.getItem('zoomology-theme')==='dark'?'dark':'light'}catch(e){document.documentElement.dataset.theme='light'}" }} />
        {['caslon-400', 'hand', 'manrope'].map((f) => <link key={f} rel="preload" as="font" type="font/woff2" crossOrigin="" href={`/fonts/${f}.woff2`} />)}
      </head>
      <body>
        <AuthProvider>
          {children}
          <Confetti />
          <ClickSound />
          <Motion />
        </AuthProvider>
      </body>
    </html>
  );
}
