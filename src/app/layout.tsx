'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useEffect, useState } from "react";
import { useStaffProfile } from '@/hooks/useStaffProfile';
import './globals.css';

function HeaderBar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [branch, setBranch] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const { supabase, profile, roleLabel, loading, errorMsg, signOut } = useStaffProfile();

  useEffect(() => {
    setMounted(true);
    const params = new URLSearchParams(window.location.search);
    setBranch(params.get('branch'));
  }, [pathname]);

  if (pathname === '/login' || pathname?.startsWith('/patient')) {
    return null;
  }

  const activeBranch = branch || 'nagercoil';
  const isHome = pathname === '/' && !branch;
  const branchQuery = `?branch=${encodeURIComponent(activeBranch)}`;

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      await supabase?.auth.signOut({ scope: 'local' });
      router.replace('/login');
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="border-b border-emerald-900/20 bg-emerald-950 text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="text-base font-bold tracking-wide text-white hover:text-emerald-200"
          >
            SREEKUMAR MARUTHUVA ILLAM
          </Link>
          {mounted && !loading && roleLabel && (
            <span className="rounded-full bg-emerald-900/80 px-2.5 py-0.5 text-xs font-medium text-emerald-100">
              {roleLabel}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-medium sm:gap-3 sm:text-sm">
          {!isHome && (
            <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <Link
                href={`/reception${branchQuery}`}
                className="rounded px-2.5 py-1.5 text-emerald-100 hover:bg-emerald-900 hover:text-white"
              >
                Reception &amp; Queue
              </Link>
              <Link
                href={`/consultations${branchQuery}`}
                className="rounded px-2.5 py-1.5 text-emerald-100 hover:bg-emerald-900 hover:text-white"
              >
                Consultations &amp; Rx
              </Link>
              <Link
                href={`/pharmacy${branchQuery}`}
                className="rounded px-2.5 py-1.5 text-emerald-100 hover:bg-emerald-900 hover:text-white"
              >
                Pharmacy &amp; Stock
              </Link>
              <Link
                href={`/billing${branchQuery}`}
                className="rounded px-2.5 py-1.5 text-emerald-100 hover:bg-emerald-900 hover:text-white"
              >
                Billing
              </Link>
              <Link
                href={`/accounts${branchQuery}`}
                className="rounded px-2.5 py-1.5 text-emerald-100 hover:bg-emerald-900 hover:text-white"
              >
                Accounts &amp; Cashflow
              </Link>
            </nav>
          )}

          {mounted && (
            profile ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={signingOut}
                className="rounded-lg border border-emerald-300/40 bg-emerald-900/60 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {signingOut ? 'Signing out...' : 'Sign Out'}
              </button>
            ) : (
              <Link
                href="/login"
                className="rounded-lg border border-emerald-300/40 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-900"
              >
                Sign In
              </Link>
            )
          )}
        </div>
      </div>

      {mounted && errorMsg && (
        <div className="bg-amber-50 px-6 py-1.5 text-xs text-amber-900">
          Profile error: {errorMsg}
        </div>
      )}
    </header>
  );
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
          <Suspense
            fallback={
              <header className="border-b border-emerald-900/20 bg-emerald-950 text-white">
                <div className="mx-auto flex max-w-7xl items-center px-6 py-4">
                  <span className="text-base font-bold tracking-wide text-white">
                    SREEKUMAR MARUTHUVA ILLAM
                  </span>
                </div>
              </header>
            }
          >
            <HeaderBar />
          </Suspense>
        {children}
      </body>
    </html>
  );
}
