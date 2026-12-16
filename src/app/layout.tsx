import type { Metadata } from 'next';
import { Suspense } from 'react';
import './globals.css';
import Navbar from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'SKMI Nagercoil - Clinic Management',
  description: 'Sreekumar Maruthuva Illam - Nagercoil Clinic Management System',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <Suspense fallback={<div className="h-14 bg-emerald-950" />}>
          <Navbar />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
