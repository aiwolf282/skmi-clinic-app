'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function PatientOnboardingDisabledPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/patient/login');
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-center text-sm text-slate-600">
      New patient registration is handled only by clinic staff or admin. Redirecting to sign in...
    </main>
  );
}
