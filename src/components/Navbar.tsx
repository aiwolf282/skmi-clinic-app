'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useStaffProfile } from '@/hooks/useStaffProfile';

export default function Navbar() {
  const pathname = usePathname();
  if (pathname?.startsWith('/patient')) return null;
  const router = useRouter();
  const { supabase, profile, roleLabel, branch, isAdmin, loading, errorMsg, signOut } = useStaffProfile();
  const [signingOut, setSigningOut] = useState(false);

  if (pathname === '/login') {
    return null;
  }

  const navItems = [
    { href: `/reception?branch=${branch}`, label: 'Reception & Queue', match: '/reception' },
    { href: `/consultations?branch=${branch}`, label: 'Consultations', match: '/consultations' },
    { href: `/pharmacy?branch=${branch}`, label: 'Pharmacy', match: '/pharmacy' },
    { href: `/billing?branch=${branch}`, label: 'Billing', match: '/billing' },
    ...(isAdmin
      ? [{ href: `/accounts?branch=${branch}`, label: 'Accounts & Cashflow', match: '/accounts' }]
      : []),
  ];

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      await supabase?.auth.signOut({ scope: 'local' });
      router.replace(`/login?branch=${branch}`);
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link
            href={`/reception?branch=${branch}`}
            className="text-sm font-extrabold tracking-tight text-slate-900"
          >
            SKMI Clinic
          </Link>

          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold uppercase text-emerald-800">
            {branch} (Locked)
          </span>

          {!loading && roleLabel && (
            <span className="hidden rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 sm:inline-block">
              {roleLabel}
            </span>
          )}
        </div>

        <nav className="flex flex-wrap items-center gap-1.5">
          {navItems.map((item) => {
            const active = pathname === item.match;
            return (
              <Link
                key={item.match}
                href={item.href}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          {profile && (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              className="ml-2 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              {signingOut ? 'Signing out...' : 'Sign Out'}
            </button>
          )}

          <Link
            href={`/login?branch=${branch}`}
            className="ml-1 rounded-lg border border-emerald-700 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
          >
            Sign In
          </Link>
        </nav>
      </div>
      {errorMsg && <div className="bg-amber-50 px-4 py-1 text-xs text-amber-900">Profile error: {errorMsg}</div>}
    </header>
  );
}
