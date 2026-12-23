'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { href: '/', label: 'Reception' },
  { href: '/consultations', label: 'Consultations & Rx' },
  { href: '/pharmacy', label: 'Pharmacy & Stock' },
  { href: '/billing', label: 'Billing' },
  { href: '/accounts', label: 'Accounts & Cashflow' },
];

export default function Navbar() {
  const pathname = usePathname();
  if (pathname?.startsWith('/print')) return null;

  return (
    <nav className="border-b bg-emerald-950 text-white shadow-sm print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-3.5">
        <div>
          <Link href="/" className="text-lg font-bold tracking-wide text-emerald-100">
            SREEKUMAR MARUTHUVA ILLAM
          </Link>
        <a href="https://clinic-queue-app-kappa.vercel.app" target="_blank" rel="noopener noreferrer" className="rounded-lg border border-emerald-700 px-3 py-1.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-700 hover:text-white">Queue ↗</a>
          <span className="ml-2 rounded bg-emerald-800 px-2 py-0.5 text-xs text-emerald-200">
            NAGERCOIL
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-emerald-100 hover:bg-emerald-900'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
