'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase as supabaseClient } from '@/lib/supabase';
import { PATIENT_COPY, PatientLang, writePatientSession } from '@/lib/patient-i18n';

type BranchKey = 'nagercoil' | 'tenkasi';

type PatientRow = {
  id?: string;
  reg_no?: string | null;
  full_name?: string | null;
  patient_name?: string | null;
  name?: string | null;
  phone?: string | null;
  address?: string | null;
  age_gender?: string | null;
  branch?: string | null;
};

const getSupabase = () => supabaseClient;

export default function PatientLoginPage() {
  const router = useRouter();
  const supabase = useMemo(() => getSupabase(), []);

  const [lang, setLang] = useState<PatientLang>('en');
  const [branch, setBranch] = useState<BranchKey>('nagercoil');
  const [phoneLookup, setPhoneLookup] = useState('');
  const [regNoLookup, setRegNoLookup] = useState('');
  const [matches, setMatches] = useState<PatientRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const t = PATIENT_COPY[lang];

  function completeLogin(row: PatientRow, fallbackPhone?: string, fallbackReg?: string) {
    const resolvedName = (row.patient_name || row.full_name || row.name || '').trim();
    const resolvedBranch = (row.branch === 'tenkasi' || row.branch === 'nagercoil' ? row.branch : branch);
    writePatientSession({
      id: row.id,
      reg_no: row.reg_no ?? (fallbackReg || undefined),
      full_name: resolvedName || `Patient ${row.reg_no ?? ''}`.trim(),
      phone: row.phone ?? (fallbackPhone || undefined),
      address: row.address ?? undefined,
      age_gender: row.age_gender ?? undefined,
      branch: resolvedBranch,
    });
    router.push(`/patient?branch=${encodeURIComponent(resolvedBranch)}`);
  }

  function dedupeRows(rows: PatientRow[]): PatientRow[] {
    const seen = new Set<string>();
    return rows.filter((r, idx) => {
      const key = r.id || `${r.branch ?? ''}:${r.reg_no ?? ''}:${idx}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  async function findPatientsByPhoneOrReg(
    phoneInput: string,
    regInput: string,
    selectedBranch: BranchKey
  ): Promise<{ rows: PatientRow[]; errorText: string | null }> {
    if (!supabase) return { rows: [], errorText: 'Supabase client is not initialized.' };
    const cleanPhone = phoneInput.replace(/\D/g, '');
    const cleanReg = regInput.trim();
    let lastError: string | null = null;

    const branchQueries: Array<() => PromiseLike<{ data: unknown[] | null; error: { message?: string } | null }>> = [];
    if (cleanReg) {
      branchQueries.push(
        () =>
          supabase
            .schema('skmi_clinic')
            .from('patients')
            .select('*')
            .eq('branch', selectedBranch)
            .eq('reg_no', cleanReg)
            .limit(10),
        () =>
          supabase
            .from('patients')
            .select('*')
            .eq('branch', selectedBranch)
            .eq('reg_no', cleanReg)
            .limit(10)
      );
    }
    if (cleanPhone.length >= 6) {
      branchQueries.push(
        () =>
          supabase
            .schema('skmi_clinic')
            .from('patients')
            .select('*')
            .eq('branch', selectedBranch)
            .ilike('phone', `%${cleanPhone}%`)
            .limit(10),
        () =>
          supabase
            .from('patients')
            .select('*')
            .eq('branch', selectedBranch)
            .ilike('phone', `%${cleanPhone}%`)
            .limit(10)
      );
    }

    for (const run of branchQueries) {
      const { data, error } = await run();
      if (error?.message) lastError = error.message;
      if (!error && data && data.length > 0) {
        return { rows: dedupeRows(data as PatientRow[]), errorText: null };
      }
    }

    if (cleanPhone.length >= 6 && !cleanReg) {
      const fallbackQueries = [
        () =>
          supabase
            .schema('skmi_clinic')
            .from('patients')
            .select('*')
            .eq('branch', selectedBranch)
            .ilike('phone', `%${cleanPhone}%`)
            .limit(10),
        () =>
          supabase
            .from('patients')
            .select('*')
            .eq('branch', selectedBranch)
            .ilike('phone', `%${cleanPhone}%`)
            .limit(10),
      ];
      for (const run of fallbackQueries) {
        const { data, error } = await run();
        if (error?.message) lastError = error.message;
        if (!error && data && data.length > 0) {
          const sameBranch = (data as PatientRow[]).filter(
            (r) => !r.branch || r.branch.toLowerCase() === selectedBranch
          );
          if (sameBranch.length > 0) {
            return { rows: dedupeRows(sameBranch), errorText: null };
          }
        }
      }
    }

    return { rows: [], errorText: lastError };
  }

  async function handleLookupOrLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setMatches([]);

    const cleanPhone = phoneLookup.replace(/\D/g, '');
    const cleanReg = regNoLookup.trim();
    if (!cleanPhone && !cleanReg) {
      setErrorMsg(t.missingIdentifier);
      return;
    }

    setLoading(true);
    try {
      const rawResult = await findPatientsByPhoneOrReg(cleanPhone, cleanReg, branch);
      const rows = cleanReg
        ? rawResult.rows.filter((r) => (r.branch || branch).toLowerCase() === branch)
        : rawResult.rows;
      const errorText = rawResult.errorText;
      if (rows.length === 1) {
        completeLogin(rows[0], cleanPhone, cleanReg);
        return;
      }
      if (rows.length > 1) {
        setMatches(rows);
        return;
      }

      setErrorMsg(
        errorText
          ? `Lookup error: ${errorText}`
          : lang === 'ta'
            ? 'பதிவு கிடைக்கவில்லை. புதிய பதிவுக்கு வரவேற்பு / நிர்வாகத்தைத் தொடர்பு கொள்ளவும்.'
            : 'No patient record found for the selected branch. New patient registration is only done by clinic staff or admin.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900">
      <div className="mx-auto w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-lg font-bold text-white">
              ♥
            </div>
            <span className="text-xl font-extrabold tracking-tight text-slate-900">{t.brand}</span>
          </div>

          <div className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`rounded-full px-3 py-1 ${lang === 'en' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'}`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('ta')}
              className={`rounded-full px-3 py-1 ${lang === 'ta' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'}`}
            >
              தமிழ்
            </button>
          </div>
        </div>

        <h1 className="mb-5 text-center text-xl font-bold text-slate-800">{t.signInTitle}</h1>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
            {errorMsg}
          </div>
        )}

        {matches.length > 1 ? (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-slate-600">
              {lang === 'ta' ? 'கிளையைத் தேர்ந்தெடுக்கவும்:' : 'Multiple records found — select your branch:'}
            </p>
            {matches.map((row, idx) => (
              <button
                key={row.id || idx}
                type="button"
                onClick={() => completeLogin(row, phoneLookup.replace(/\D/g, ''), regNoLookup.trim())}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-left text-sm hover:border-teal-600 hover:bg-teal-50/40"
              >
                <div>
                  <div className="font-bold text-slate-900">{row.patient_name || row.full_name || 'Patient'}</div>
                  <div className="text-xs text-slate-500">
                    Reg #{row.reg_no} · <span className="uppercase">{row.branch || 'clinic'}</span>
                  </div>
                </div>
                <span className="text-xs font-semibold text-teal-700">Continue →</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setMatches([])}
              className="w-full rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Back
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleLookupOrLogin(e)} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                {lang === 'ta' ? 'கிளை' : 'Branch'}
              </label>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => setBranch('nagercoil')}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    branch === 'nagercoil'
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  {lang === 'ta' ? 'நாகர்கோவில்' : 'Nagercoil'}
                </button>
                <button
                  type="button"
                  onClick={() => setBranch('tenkasi')}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    branch === 'tenkasi'
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  {lang === 'ta' ? 'தென்காசி' : 'Tenkasi'}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">{t.phone}</label>
              <input
                type="tel"
                inputMode="numeric"
                value={phoneLookup}
                onChange={(e) => setPhoneLookup(e.target.value)}
                placeholder="9894047743"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600"
              />
            </div>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs font-bold tracking-wider text-slate-400">OR</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                {lang === 'ta' ? 'பதிவு எண்' : 'Register Number'}
              </label>
              <input
                value={regNoLookup}
                onChange={(e) => setRegNoLookup(e.target.value)}
                placeholder="101"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-teal-600 py-3 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {loading ? '...' : t.signIn}
            </button>

            <p className="pt-1 text-center text-xs text-slate-500">
              {lang === 'ta'
                ? 'புதிய நோயாளி பதிவு வரவேற்பு / நிர்வாகத்தால் மட்டுமே செய்யப்படும்.'
                : 'New patient registration is done only by clinic staff or admin.'}
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
