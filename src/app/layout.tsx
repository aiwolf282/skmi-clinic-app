'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import './globals.css';

function TopBanner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const branch = searchParams.get('branch');
  const isHome = pathname === '/' && !branch;

  const branchQuery = branch ? `?branch=${encodeURIComponent(branch)}` : '';

  return (
    <header className="border-b border-emerald-900/20 bg-emerald-950 text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
        <Link
          href="/"
          className="text-base font-bold tracking-wide text-white hover:text-emerald-200"
        >
          SREEKUMAR MARUTHUVA ILLAM
        </Link>
        <a href="https://clinic-queue-app-kappa.vercel.app" target="_blank" rel="noopener noreferrer" className="rounded-lg border border-emerald-700 px-3 py-1.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-700 hover:text-white">Queue ↗</a>

        {!isHome && (
          <nav className="flex flex-wrap items-center gap-2 text-xs font-medium sm:gap-4 sm:text-sm">
            <Link
              href={`/reception${branchQuery}`}
              className="rounded px-2.5 py-1.5 text-emerald-100 hover:bg-emerald-900 hover:text-white"
            >
              Reception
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
