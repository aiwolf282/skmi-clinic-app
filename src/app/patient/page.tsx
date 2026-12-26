'use client';

import { Suspense, useEffect, useMemo, useState, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { publicSupabase as supabaseClient } from '@/lib/supabase';
const getSupabase = () => supabaseClient;
import {
  clearPatientSession,
  PATIENT_COPY,
  PatientLang,
  PatientSession,
  readPatientSession,
} from '@/lib/patient-i18n';

type ClinicCard = {
  id: string;
  key: 'nagercoil' | 'tenkasi';
  specialty: string;
  statusLabel: string;
  statusTone: 'blue' | 'green';
  name: string;
  address: string;
  hours: string;
  openDays?: string;
  nextOpen?: string;
  avgMins: number;
  cta: 'prebook' | 'join';
};

const CLINIC_IDS: Record<'nagercoil' | 'tenkasi', string> = {
  nagercoil: '5cf7cd50-7466-4c5e-b7c3-0c1229cab958',
  tenkasi: '2422922d-3792-4477-8309-b48916cfa6a8',
};

const DEFAULT_CLINICS: ClinicCard[] = [
  {
    id: 'nagercoil',
    key: 'nagercoil',
    specialty: 'SIDDHA/AYURVEDIC/UNANI/HOMEO/ACUPUNCTURE',
    statusLabel: 'Closed Now • Pre-Booking Open',
    statusTone: 'blue',
    name: 'SREEKUMAR MARUTHUVA ILLAM / MYTH HERBALS',
    address: 'Opposite street to Balaji Kalyana Mandapam, Near Enkodi Sastha kovil • Ozhuginasery, Nagercoil 629001',
    hours: '10:00 AM - 1:30 PM',
    openDays: 'Sun',
    nextOpen: 'Sun, 6 Dec, 2026',
    avgMins: 5,
    cta: 'prebook',
  },
  {
    id: 'tenkasi',
    key: 'tenkasi',
    specialty: 'Ayurvedic/siddha/unani/Acupuncture',
    statusLabel: 'Accepting Patients',
    statusTone: 'green',
    name: 'Sreekumar Maruthuva Illam',
    address: 'Near Kandasamy saw mill • 2/250, Tenkasi- Shencottai mainroad, Tenkasi',
    hours: '3:00 AM - 8:00 PM',
    avgMins: 15,
    cta: 'join',
  },
];

function normalizeBranch(raw?: string | null): 'nagercoil' | 'tenkasi' | null {
  const v = (raw ?? '').trim().toLowerCase();
  if (v === 'nagercoil' || v === 'tenkasi') return v;
  return null;
}

function PatientLandingContent() {
  const router = useRouter();
  const supabase = useMemo(() => getSupabase(), []);
  const searchParams = useSearchParams();
  const redirectedBranchRef = useRef<string | null>(null);

  const [lang, setLang] = useState<PatientLang>('en');
  const [session, setSession] = useState<PatientSession | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'favorites' | 'nagercoil' | 'tenkasi'>('all');
  const [favorites, setFavorites] = useState<string[]>(['nagercoil', 'tenkasi']);
  const [queueCounts, setQueueCounts] = useState<Record<string, number>>({ nagercoil: 1, tenkasi: 9 });
  const [notice, setNotice] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const t = PATIENT_COPY[lang];

  const queryBranch = normalizeBranch(searchParams?.get('branch'));
  const sessionBranch = normalizeBranch((session as { branch?: string } | null)?.branch);
  const lockedBranch = sessionBranch ?? queryBranch;

  useEffect(() => {
    const current = readPatientSession();
    if (!current) {
      router.replace('/patient/login');
      return;
    }
    setSession(current);
    setSessionLoaded(true);

    const currentBranch = normalizeBranch((current as { branch?: string }).branch);
    const urlBranch = normalizeBranch(searchParams?.get('branch'));
    if (currentBranch && urlBranch !== currentBranch) {
      router.replace(`/patient?branch=${encodeURIComponent(currentBranch)}`);
    }
  }, [router, searchParams]);

  useEffect(() => {
    if (!supabase) return;
    void (async () => {
      const { data: clinics } = await supabase.from('queue_clinics').select('id,name,legacy_id');
      const { data: entries } = await supabase
        .from('queue_entries')
        .select('clinic_id,status')
        .in('status', ['waiting', 'in-consult']);
      if (!clinics || !entries) return;

      const map: Record<string, 'nagercoil' | 'tenkasi'> = {};
      for (const c of clinics as Array<{ id: string; name?: string; legacy_id?: string }>) {
        const text = `${c.legacy_id ?? ''} ${c.name ?? ''}`.toLowerCase();
        map[c.id] = text.includes('tenkasi') ? 'tenkasi' : 'nagercoil';
      }
      const counts: Record<string, number> = { nagercoil: 0, tenkasi: 0 };
      for (const e of entries as Array<{ clinic_id: string }>) {
        const k = map[e.clinic_id] ?? 'nagercoil';
        counts[k] = (counts[k] ?? 0) + 1;
      }
      setQueueCounts((prev) => ({
        nagercoil: counts.nagercoil || prev.nagercoil,
        tenkasi: counts.tenkasi || prev.tenkasi,
      }));
    })();
  }, [supabase]);

  const filtered = DEFAULT_CLINICS.filter((c) => {
    if (lockedBranch) return c.key === lockedBranch;
    if (filter === 'favorites' && !favorites.includes(c.key)) return false;
    if (filter === 'nagercoil' && c.key !== 'nagercoil') return false;
    if (filter === 'tenkasi' && c.key !== 'tenkasi') return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return `${c.name} ${c.specialty} ${c.address}`.toLowerCase().includes(q);
  });

  async function handleJoin(clinic: ClinicCard, bookingType: 'walk-in' | 'pre-book') {
    if (!session) return;
    setBusyKey(clinic.key);
    setNotice(null);
    try {
      const res = await fetch('/api/patient/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branch: clinic.key,
          patient_name: session.full_name,
          register_number: session.reg_no ?? null,
          booking_type: bookingType,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { token_number?: number; error?: string };
      if (!res.ok || !data.token_number) {
        setNotice(`Queue insert failed: ${data.error ?? res.statusText}`);
        return;
      }
      setQueueCounts((prev) => ({ ...prev, [clinic.key]: (prev[clinic.key] ?? 0) + 1 }));
      setNotice(`${t.joinedNotice} #${data.token_number} (${clinic.name})`);
    } finally {
      setBusyKey(null);
    }
  }
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-base font-bold text-white">♥</div>
            <span className="text-xl font-extrabold text-slate-900">{t.brand}</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <div className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
              <button type="button" onClick={() => setLang('en')} className={`rounded-full px-2.5 py-1 ${lang === 'en' ? 'bg-white text-teal-700' : 'text-slate-600'}`}>EN</button>
              <button type="button" onClick={() => setLang('ta')} className={`rounded-full px-2.5 py-1 ${lang === 'ta' ? 'bg-white text-teal-700' : 'text-slate-600'}`}>தமிழ்</button>
            </div>
            <span className="font-medium text-slate-700">Hi, {session?.full_name ?? ''}</span>
            <button
              type="button"
              onClick={() => {
                clearPatientSession();
                router.push('/patient/login');
              }}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {t.signOut}
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        {notice && (
          <div className="rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-900">
            {notice}
          </div>
        )}

        {sessionLoaded && !lockedBranch && (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-teal-600"
            />
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <button type="button" onClick={() => setFilter('favorites')} className={`rounded-full px-3.5 py-1.5 ${filter === 'favorites' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                ♡ {t.favorites}
              </button>
              <button type="button" onClick={() => setFilter('all')} className={`rounded-full px-3.5 py-1.5 ${filter === 'all' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                {t.all}
              </button>
              <button type="button" onClick={() => setFilter('nagercoil')} className={`rounded-full px-3.5 py-1.5 ${filter === 'nagercoil' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                Ozhuginasery, Nagercoil
              </button>
              <button type="button" onClick={() => setFilter('tenkasi')} className={`rounded-full px-3.5 py-1.5 ${filter === 'tenkasi' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                Tenkasi
              </button>
            </div>
          </div>
        )}

        {!sessionLoaded ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading your branch...
          </div>
        ) : (
          <div className={`grid grid-cols-1 gap-6 ${lockedBranch ? 'mx-auto max-w-2xl' : 'md:grid-cols-2'}`}>
            {filtered.map((clinic) => {
              const count = queueCounts[clinic.key] ?? 0;
              const isFav = favorites.includes(clinic.key);
              return (
                <article key={clinic.id} className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1.5">
                        <span className="inline-block rounded-md bg-teal-50 px-2.5 py-1 text-[11px] font-bold tracking-wide text-teal-800">
                          {clinic.specialty}
                        </span>
                        <div>
                          <span className={`inline-block rounded-full px-3 py-0.5 text-xs font-semibold ${clinic.statusTone === 'blue' ? 'bg-sky-50 text-sky-700' : 'bg-emerald-50 text-emerald-700'}`}>
                            {clinic.statusLabel}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFavorites((prev) => (prev.includes(clinic.key) ? prev.filter((x) => x !== clinic.key) : [...prev, clinic.key]))}
                        className="text-xl text-slate-400 hover:text-rose-500"
                        aria-label="Favorite"
                      >
                        {isFav ? '♥' : '♡'}
                      </button>
                    </div>

                    <h2 className="text-xl font-extrabold text-slate-900">{clinic.name}</h2>
                    <p className="text-sm text-slate-600">{clinic.address}</p>
                    <p className="text-sm font-medium text-slate-700">Hours: {clinic.hours}</p>
                    {clinic.openDays && (
                      <p className="text-xs text-slate-600">
                        Open Days: <strong className="text-slate-900">{clinic.openDays}</strong>
                      </p>
                    )}
                    {clinic.nextOpen && (
                      <span className="inline-block rounded-lg bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                        Next Open: {clinic.nextOpen}
                      </span>
                    )}

                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5">
                        <div className="text-xs text-slate-500">{t.inQueue}</div>
                        <div className="mt-1 text-lg font-extrabold text-slate-900">{count} {t.patients}</div>
                      </div>
                      <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5">
                        <div className="text-xs text-slate-500">{clinic.cta === 'prebook' ? 'Starts 10:00 AM' : t.estWait}</div>
                        <div className="mt-1 text-lg font-extrabold text-teal-700">
                          {clinic.cta === 'prebook' ? `+${clinic.avgMins} mins` : `~${count * clinic.avgMins} mins`}
                        </div>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busyKey === clinic.key}
                    onClick={() => void handleJoin(clinic, clinic.cta === 'prebook' ? 'pre-book' : 'walk-in')}
                    className={`mt-6 w-full rounded-2xl py-3.5 text-sm font-bold text-white disabled:opacity-60 ${clinic.cta === 'prebook' ? 'bg-sky-700 hover:bg-sky-800' : 'bg-teal-600 hover:bg-teal-700'}`}
                  >
                    {busyKey === clinic.key ? '...' : clinic.cta === 'prebook' ? t.preBook : t.joinQueue}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

export default function PatientLandingPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">Loading...</main>}>
      <PatientLandingContent />
    </Suspense>
  );
}
