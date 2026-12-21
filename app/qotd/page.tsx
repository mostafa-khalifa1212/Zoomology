'use client';
import Link from 'next/link';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import QotdCard from '@/components/QotdCard';
import { Header, Footer } from '@/components/Chrome';

function Inner() {
  const d = useSearchParams().get('d') || undefined;
  return (
    <main className="wrap" style={{ padding: '24px 0 56px', maxWidth: 820 }}>
      <div className="ctas" style={{ marginBottom: 26 }}>
        <Link className="pill" href="/archive#qotd">← All questions</Link>
        <Link className="pill" href="/">Home</Link>
      </div>
      <QotdCard d={d} />
    </main>
  );
}

export default function QotdPage() {
  return (
    <>
      <Header />
      <Suspense fallback={<p className="wrap muted">Loading…</p>}><Inner /></Suspense>
      <Footer />
    </>
  );
}
