'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useStaffProfile } from '@/hooks/useStaffProfile';

export default function HomePage() {
  const router = useRouter();
  const { profile, branch, loading } = useStaffProfile();

  useEffect(() => {
    if (loading) return;

    if (!profile) {
      router.replace('/login');
      return;
    }

    router.replace(`/reception?branch=${branch}`);
  }, [branch, loading, profile, router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-600">
      Redirecting...
    </main>
  );
}
