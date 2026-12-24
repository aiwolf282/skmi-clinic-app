'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type StaffRole =
  | 'staffnagercoil'
  | 'stafftenkasi'
  | 'adminnagercoil'
  | 'admintenkasi';

export type BranchKey = 'nagercoil' | 'tenkasi';

export interface StaffProfile {
  user_id: string;
  email: string;
  role: StaffRole;
  branch: BranchKey;
  is_admin: boolean;
}

const ROLE_META: Record<StaffRole, { branch: BranchKey; isAdmin: boolean; label: string }> = {
  staffnagercoil: { branch: 'nagercoil', isAdmin: false, label: 'Staff · Nagercoil' },
  adminnagercoil: { branch: 'nagercoil', isAdmin: true, label: 'Admin · Nagercoil' },
  stafftenkasi: { branch: 'tenkasi', isAdmin: false, label: 'Staff · Tenkasi' },
  admintenkasi: { branch: 'tenkasi', isAdmin: true, label: 'Admin · Tenkasi' },
};

let hookSupabase: SupabaseClient | null = null;

function getSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  if (!hookSupabase) {
    hookSupabase = createClient(url, key);
  }
  return hookSupabase;
}

export function useStaffProfile() {
  const supabase = useMemo(() => getSupabase(), []);
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    if (!supabase) {
      setErrorMsg('Missing Supabase environment variables.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const user = sessionData.session?.user;

    if (sessionError || !user) {
      setProfile(null);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('staff_profiles')
      .select('user_id, email, role, branch, is_admin')
      .eq('user_id', user.id)
      .single<StaffProfile>();

    if (error || !data) {
      setProfile(null);
      setErrorMsg(error?.message ?? 'Staff profile not found.');
      setLoading(false);
      return;
    }

    const meta = ROLE_META[data.role];
    setProfile({
      ...data,
      branch: meta?.branch ?? data.branch,
      is_admin: meta?.isAdmin ?? data.is_admin,
    });
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void loadProfile();
    if (!supabase) return;

    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      void loadProfile();
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [loadProfile, supabase]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
  }, [supabase]);

  const roleLabel = profile ? ROLE_META[profile.role]?.label ?? profile.role : null;

  return {
    supabase,
    profile,
    roleLabel,
    branch: (profile?.branch ?? 'nagercoil') as BranchKey,
    isAdmin: Boolean(profile?.is_admin),
    loading,
    errorMsg,
    refresh: loadProfile,
    signOut,
  };
}
