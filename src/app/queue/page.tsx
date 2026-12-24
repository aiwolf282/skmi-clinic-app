import { redirect } from 'next/navigation';

export default async function QueueRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string }>;
}) {
  const params = await searchParams;
  const branch = params?.branch || 'nagercoil';
  redirect(`/reception?branch=${encodeURIComponent(branch)}&tab=desk`);
}
