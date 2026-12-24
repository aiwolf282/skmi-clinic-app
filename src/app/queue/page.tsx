import { Suspense } from 'react';
import { redirect } from 'next/navigation';

async function QueueRedirect({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string }>;
}): Promise<never> {
  const params = await searchParams;
  const branch = params?.branch || 'nagercoil';
  redirect(`/reception?branch=${encodeURIComponent(branch)}&tab=desk`);
}

export default function QueueRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <QueueRedirect searchParams={searchParams} />
    </Suspense>
  );
}
