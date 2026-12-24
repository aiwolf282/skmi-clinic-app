'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { useStaffProfile } from '@/hooks/useStaffProfile';
import './globals.css';

function StaffAuthControls() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const { supabase, profile, roleLabel, loading, errorMsg, signOut } = useStaffProfile();

  useEffect(() => {
    setMounted(true);
  }, []);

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

  if (!mounted) return null;

  return (
    <>
      {!loading && roleLabel && (
        <span className="rounded-full bg-emerald-900/80 px-2.5 py-0.5 text-xs font-medium text-emerald-100">
          {roleLabel}
        </span>
      )}
      {profile ? (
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
      )}
      {errorMsg && (
        <span className="rounded bg-amber-50 px-2 py-0.5 text-xs text-amber-900">
          Profile error: {errorMsg}
        </span>
      )}
    </>
  );
}

function TopBanner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  if (pathname === '/login') {
    return null;
  }

  const queryBranch = searchParams.get('branch');
  const activeBranch = queryBranch || 'nagercoil';
  const isHome = pathname === '/' && !queryBranch;
  const branchQuery = `?branch=${encodeURIComponent(activeBranch)}`;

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
          <Suspense fallback={null}>
            <StaffAuthControls />
          </Suspense>
        </div>

        {!isHome && (
          <nav className="flex flex-wrap items-center gap-1.5 text-xs font-medium sm:gap-2 sm:text-sm">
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
      </div>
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
          <TopBanner />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
