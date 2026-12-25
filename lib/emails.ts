'use client';
import { useCallback, useEffect, useState } from 'react';
import { rpc, sb } from './supabase';
import { useAuth } from './auth';

/** Daily-email switch for the signed-in student. `available` is false until the teacher turns emails on. */
export function useEmailPref() {
  const { ready, user, guest } = useAuth();
  const [available, setAvailable] = useState(false);
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    if (!ready || !user) return;
    let live = true;
    (async () => {
      const { data } = await sb().from('settings').select('email_on').eq('id', 1).maybeSingle();
      if (!live) return;
      setAvailable(!!data?.email_on);
      if (data?.email_on && !guest) rpc<boolean>('my_email_pref').then((v) => live && setOn(v), () => {});
    })().catch(() => {});
    return () => { live = false; };
  }, [ready, user, guest]);
  const toggle = useCallback(async (v: boolean) => {
    setOn(v);
    try { await rpc('set_my_email_pref', { p_on: v }); } catch { setOn(!v); }
  }, []);
  return { available, on, toggle };
}
