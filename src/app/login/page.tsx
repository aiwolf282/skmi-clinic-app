'use client';

import React, { Suspense, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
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

const ROLE_CONFIG: Record<StaffRole, { branch: BranchKey; isAdmin: boolean; label: string }> = {
  staffnagercoil: { branch: 'nagercoil', isAdmin: false, label: 'Staff — Nagercoil' },
  adminnagercoil: { branch: 'nagercoil', isAdmin: true, label: 'Admin — Nagercoil' },
  stafftenkasi: { branch: 'tenkasi', isAdmin: false, label: 'Staff — Tenkasi' },
  admintenkasi: { branch: 'tenkasi', isAdmin: true, label: 'Admin — Tenkasi' },
};

let authSupabase: SupabaseClient | null = null;

function getAuthClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  if (!authSupabase) {
    authSupabase = createClient(url, key);
  }
  return authSupabase;
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedBranch = (searchParams.get('branch') ?? 'nagercoil').toLowerCase();
  const nextPath = searchParams.get('next') ?? '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const supabase = useMemo(() => getAuthClient(), []);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!supabase) {
      setErrorMsg('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.');
      return;
    }

    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error || !data.user) {
      setLoading(false);
      setErrorMsg(error?.message ?? 'Sign-in failed.');
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from('staff_profiles')
      .select('user_id, email, role, branch, is_admin')
      .eq('user_id', data.user.id)
      .single<StaffProfile>();

    setLoading(false);

    if (profileError || !profile) {
      await supabase.auth.signOut();
      setErrorMsg('No role profile found for this account. Contact the clinic administrator.');
      return;
    }

    const cfg = ROLE_CONFIG[profile.role];
    const assignedBranch = cfg?.branch ?? profile.branch;
    const isAdmin = cfg?.isAdmin ?? profile.is_admin;

    let destination = `/reception?branch=${assignedBranch}`;
    if (nextPath.startsWith('/')) {
      const blocksAccounts = !isAdmin && nextPath.startsWith('/accounts');
      destination = blocksAccounts ? `/reception?branch=${assignedBranch}` : nextPath;
    }

    router.replace(destination);
    router.refresh();
  }

  return (
    <main className="mx-auto flex min-h-[80vh] max-w-md items-center px-4 py-10">
      <section className="w-full space-y-6 rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Clinic Management Portal
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            SREEKUMAR MARUTHUVA ILLAM
          </h1>
          <p className="text-sm text-slate-600">
            Sign in to continue.
          </p>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {errorMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleSignIn(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-sm font-semibold text-slate-700">
              Staff Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="reception.ngl@skmi.in or reception.tks@skmi.in"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-700 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-sm font-semibold text-slate-700">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-700 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="p-6 text-sm text-slate-500">Loading sign-in...</main>}>
      <LoginFormContent />
    </Suspense>
  );
}
