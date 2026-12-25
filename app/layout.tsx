import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth';
import Confetti from '@/components/Confetti';
import ClickSound from '@/components/ClickSound';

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
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#fcf9f4' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{document.documentElement.dataset.theme=localStorage.getItem('zoomology-theme')==='dark'?'dark':'light'}catch(e){document.documentElement.dataset.theme='light'}" }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Caveat:wght@500;600;700&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,700&family=Playfair+Display:wght@700;800;900&display=swap"
        />
      </head>
      <body>
        <AuthProvider>
          {children}
          <Confetti />
          <ClickSound />
        </AuthProvider>
      </body>
    </html>
  );
}
