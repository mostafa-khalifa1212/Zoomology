'use client';
import { Suspense } from 'react';
import Game from '@/components/Game';
import { Header, Footer } from '@/components/Chrome';

export default function PlayPage() {
  return (
    <>
      <Header quiet />
      <Suspense fallback={<p className="wrap muted">Loading…</p>}>
        <Game />
      </Suspense>
      <Footer />
    </>
  );
}
