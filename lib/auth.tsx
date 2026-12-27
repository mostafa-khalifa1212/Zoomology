'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { hasKeys, rpc, sb } from './supabase';

type Stats = {
  today: string; epoch: string; name: string | null; streak: number; best: number; played: number; live_days: number;
  bull: boolean; fast: boolean; sharp: boolean; club: boolean; qotd_right: number;
  history: { d: string; total: number; max: number; squares: number[]; live: boolean }[];
  qotd_history: { d: string; correct: boolean }[];
  qotd_dates: string[];
};
type Ctx = {
  ready: boolean; error: string; user: User | null; guest: boolean; email: string | null; avatar: string | null;
  stats: Stats | null; points: number | null; refreshStats: () => Promise<void>; version: number;
  signInGoogle: (next?: string) => Promise<void>; signOut: () => Promise<void>;
};
const AuthCtx = createContext<Ctx>(null as unknown as Ctx);
export const useAuth = () => useContext(AuthCtx);

const MERGE_KEY = 'zoomology-merge';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [version, setVersion] = useState(0);
  const [points, setPoints] = useState<number | null>(null);

  const refreshStats = useCallback(async () => {
    rpc<number>('my_points').then(setPoints, () => {}); // blue points; stays hidden until the database has them
    try { setStats(await rpc<Stats>('my_stats')); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!hasKeys()) { setError('setup'); setReady(true); return; }
    const s = sb();
    const { data: sub } = s.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null));
    (async () => {
      try {
        let { data: { session } } = await s.auth.getSession();
        if (!session) {
          const { data, error } = await s.auth.signInAnonymously();
          if (error) throw error;
          session = data.session;
        }
        setUser(session?.user ?? null);
        const u = new URL(window.location.href);
        if (u.searchParams.has('code') || u.searchParams.has('error_description')) {
          if (u.searchParams.has('error_description')) setError(u.searchParams.get('error_description') || '');
          ['code', 'error', 'error_code', 'error_description', 'state'].forEach((k) => u.searchParams.delete(k));
          window.history.replaceState(null, '', u.pathname + (u.search ? u.search : '') + u.hash);
        }
        // Just came back from Google? Move the guest's progress into the account.
        const tok = localStorage.getItem(MERGE_KEY);
        if (tok && session && !session.user.is_anonymous) {
          localStorage.removeItem(MERGE_KEY);
          try { await rpc('redeem_merge_token', { p_token: tok }); } catch { /* token expired: nothing to move */ }
        }
        await refreshStats();
      } catch (e) {
        setError((e as Error).message || 'Could not start a session');
      } finally {
        setReady(true);
      }
    })();
    return () => sub.subscription.unsubscribe();
  }, [refreshStats]);

  const signInGoogle = useCallback(async (next?: string) => {
    const s = sb();
    const { data: { session } } = await s.auth.getSession();
    if (session?.user.is_anonymous) {
      try {
        const tok = await rpc<string | null>('create_merge_token');
        if (tok) localStorage.setItem(MERGE_KEY, tok);
      } catch { /* sign in anyway */ }
    }
    const to = new URL(next || window.location.pathname + window.location.search, window.location.origin).toString();
    await s.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: to, queryParams: { prompt: 'select_account' } } });
  }, []);

  const signOut = useCallback(async () => {
    const s = sb();
    await s.auth.signOut();
    const { data } = await s.auth.signInAnonymously();
    setUser(data.user ?? null);
    setStats(null); setPoints(null);
    await refreshStats();
    setVersion((v) => v + 1);
  }, [refreshStats]);

  const guest = !user || !!user.is_anonymous;
  // Lets the teacher see who's here: a quiet check-in while a signed-in student has the site on screen.
  const uid = ready && !guest ? user!.id : '';
  useEffect(() => {
    if (!uid) return;
    const ping = () => { if (document.visibilityState === 'visible') rpc('ping').catch(() => {}); };
    ping();
    const t = setInterval(ping, 45000);
    document.addEventListener('visibilitychange', ping);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', ping); };
  }, [uid]);
  const meta = (user?.user_metadata || {}) as Record<string, string>;
  return (
    <AuthCtx.Provider value={{
      ready, error, user, guest, email: guest ? null : user?.email ?? null, avatar: guest ? null : meta.avatar_url || meta.picture || null,
      stats, points, refreshStats, version, signInGoogle, signOut,
    }}>
      {children}
    </AuthCtx.Provider>
  );
}
