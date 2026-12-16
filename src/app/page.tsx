import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-[75vh] max-w-5xl flex-col justify-center space-y-8 p-6">
      <div className="space-y-2 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
          Clinic Management Portal
        </p>
        <h1 className="text-2xl font-bold text-emerald-950 sm:text-3xl">
          SREEKUMAR MARUTHUVA ILLAM
        </h1>
        <p className="text-sm text-slate-600">
          Select a branch to continue.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Link
          href="/reception?branch=nagercoil"
          className="group rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm transition hover:border-emerald-600 hover:shadow-md"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-block rounded bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                Branch 01
              </span>
              <h2 className="text-lg font-bold text-emerald-950 group-hover:text-emerald-700">
                SREEKUMAR MARUTHUVA ILLAM NAGERCOIL
              </h2>
            </div>
            <span className="text-lg font-semibold text-emerald-700 transition group-hover:translate-x-1">
              &rarr;
            </span>
          </div>
        </Link>

        <Link
          href="/reception?branch=tenkasi"
          className="group rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm transition hover:border-emerald-600 hover:shadow-md"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-block rounded bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                Branch 02
              </span>
              <h2 className="text-lg font-bold text-emerald-950 group-hover:text-emerald-700">
                SREEKUMAR MARUTHUVA ILLAM TENKASI
              </h2>
            </div>
            <span className="text-lg font-semibold text-emerald-700 transition group-hover:translate-x-1">
              &rarr;
            </span>
          </div>
        </Link>
      </div>
    </main>
  );
}
