'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';

interface Patient {
  id?: string;
  branch?: string;
  reg_no: string | number;
  reg_date?: string | null;
  patient_name: string;
  age_gender?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
}

interface QueueToken {
  id: string | number;
  branch?: string;
  reg_no: string | number;
  token_no?: number | string | null;
  status?: string | null;
  patients?: {
    patient_name?: string | null;
  } | null;
}

function getNumericRegNo(regNo: unknown): number {
  if (typeof regNo === 'number') {
    return Number.isFinite(regNo) ? regNo : Number.POSITIVE_INFINITY;
  }
  const digits = String(regNo ?? '').replace(/\D/g, '');
  return digits ? Number(digits) : Number.POSITIVE_INFINITY;
}

function sortPatientsByRegNo(list: Patient[]): Patient[] {
  return [...list].sort((a, b) => getNumericRegNo(a.reg_no) - getNumericRegNo(b.reg_no));
}

async function fetchAllBranchPatients(branch: string): Promise<Patient[]> {
  const pageSize = 1000;
  let from = 0;
  const allRows: Patient[] = [];

  while (true) {
    const { data, error } = await supabase
      .from('patients')
      .select('*')
      .eq('branch', branch)
      .range(from, from + pageSize - 1);

    if (error || !data || data.length === 0) {
      break;
    }

    allRows.push(...data);

    if (data.length < pageSize) {
      break;
    }

    from += pageSize;
  }

  return sortPatientsByRegNo(allRows);
}

function ReceptionContent() {
  const searchParams = useSearchParams();
  const branch: 'nagercoil' | 'tenkasi' =
    searchParams.get('branch')?.toLowerCase() === 'tenkasi'
      ? 'tenkasi'
      : 'nagercoil';

  const branchLabel =
    branch === 'tenkasi'
      ? 'SREEKUMAR MARUTHUVA ILLAM TENKASI'
      : 'SREEKUMAR MARUTHUVA ILLAM NAGERCOIL';

  const [patients, setPatients] = useState<Patient[]>([]);
  const [searchResults, setSearchResults] = useState<Patient[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [queue, setQueue] = useState<QueueToken[]>([]);
  const [saving, setSaving] = useState(false);
  const [clearingQueue, setClearingQueue] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [form, setForm] = useState({
    reg_no: '',
    patient_name: '',
    age_gender: '',
    phone: '',
    address: '',
    notes: '',
  });

  const loadPatients = useCallback(async () => {
    const rows = await fetchAllBranchPatients(branch);
    setPatients(rows);
  }, [branch]);

  const loadQueue = useCallback(async () => {
    const today = new Date().toISOString().split('T')[0];
    const { data, error } = await supabase
      .from('queue_tokens')
      .select('*, patients(patient_name)')
      .eq('branch', branch)
      .gte('created_at', `${today}T00:00:00`)
      .order('id', { ascending: true });

    if (!error && data) {
      setQueue(data);
    }
  }, [branch]);

  useEffect(() => {
    setSearchQuery('');
    setSearchResults(null);
    setConfirmClear(false);
    loadPatients();
    loadQueue();
  }, [loadPatients, loadQueue]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);

    const timer = setTimeout(async () => {
      const isDigits = /^\d+$/.test(q);
      const numericReg = isDigits ? Number(q) : null;

      let query = supabase
        .from('patients')
        .select('*')
        .eq('branch', branch);

      if (isDigits && numericReg !== null && Number.isSafeInteger(numericReg)) {
        query = query.or(
          `reg_no.eq.${numericReg},reg_no.ilike.%${q}%,patient_name.ilike.%${q}%,phone.ilike.%${q}%`
        );
      } else {
        query = query.or(
          `reg_no.ilike.%${q}%,patient_name.ilike.%${q}%,phone.ilike.%${q}%`
        );
      }

      const { data, error } = await query.limit(100);

      if (cancelled) return;
      setSearching(false);

      if (error) {
        const lower = q.toLowerCase();
        const fallback = patients.filter(
          (p) =>
            String(p.reg_no ?? '').toLowerCase().includes(lower) ||
            String(p.patient_name ?? '').toLowerCase().includes(lower) ||
            String(p.phone ?? '').toLowerCase().includes(lower)
        );
        setSearchResults(sortPatientsByRegNo(fallback));
        return;
      }

      setSearchResults(sortPatientsByRegNo(data || []));
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, branch, patients]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 5000);
    return () => clearTimeout(timer);
  }, [feedback]);

  useEffect(() => {
    if (!confirmClear) return;
    const timer = setTimeout(() => setConfirmClear(false), 4000);
    return () => clearTimeout(timer);
  }, [confirmClear]);

  async function handleSavePatient(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    const cleanRegNo = form.reg_no.trim();
    const cleanName = form.patient_name.trim();
    const today = new Date().toISOString().split('T')[0];

    const { error } = await supabase.from('patients').insert([
      {
        branch,
        reg_no: cleanRegNo,
        reg_date: today,
        patient_name: cleanName,
        age_gender: form.age_gender.trim() || null,
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        notes: form.notes.trim() || null,
      },
    ]);

    setSaving(false);

    if (error) {
      setFeedback({
        type: 'error',
        message: `Could not save patient: ${error.message}`,
      });
      return;
    }

    setForm({
      reg_no: '',
      patient_name: '',
      age_gender: '',
      phone: '',
      address: '',
      notes: '',
    });

    setFeedback({
      type: 'success',
      message: `Walk-in patient #${cleanRegNo} — ${cleanName} added to ${branch.toUpperCase()}.`,
    });

    await loadPatients();
  }

  async function handleAddToQueue(regNo: string) {
    const today = new Date().toISOString().split('T')[0];
    const { data: todayTokens } = await supabase
      .from('queue_tokens')
      .select('token_no')
      .eq('branch', branch)
      .gte('created_at', `${today}T00:00:00`);

    const maxToken = (todayTokens || []).reduce((max, row) => {
      const num = Number(row.token_no);
      return Number.isFinite(num) && num > max ? num : max;
    }, 0);

    const nextTokenNo = Math.max(maxToken + 1, queue.length + 1);

    const { error } = await supabase.from('queue_tokens').insert([
      {
        branch,
        reg_no: regNo,
        token_no: nextTokenNo,
        status: 'Waiting',
      },
    ]);

    if (error) {
      setFeedback({
        type: 'error',
        message: `Could not add to queue: ${error.message}`,
      });
      return;
    }

    setFeedback({
      type: 'success',
      message: `Token #${nextTokenNo} issued for patient #${regNo} (${branch.toUpperCase()}).`,
    });

    await loadQueue();
  }

  async function handleClearQueue() {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }

    setClearingQueue(true);
    setConfirmClear(false);

    const today = new Date().toISOString().split('T')[0];
    const { error } = await supabase
      .from('queue_tokens')
      .delete()
      .eq('branch', branch)
      .gte('created_at', `${today}T00:00:00`);

    setClearingQueue(false);

    if (error) {
      setFeedback({
        type: 'error',
        message: `Could not clear queue: ${error.message}`,
      });
      return;
    }

    setFeedback({
      type: 'success',
      message: `Today's ${branch.toUpperCase()} queue cleared.`,
    });

    await loadQueue();
  }

  const displayedPatients = searchQuery.trim()
    ? searchResults ?? []
    : patients;

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white px-5 py-3.5 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Active Branch
          </p>
          <h1 className="text-base font-bold text-emerald-950">
            {branchLabel}
          </h1>
        </div>
        <Link
          href="/"
          className="rounded border px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          &larr; Switch Branch
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-bold text-emerald-950">
            New Walk-In / Register
          </h2>

          <form onSubmit={handleSavePatient} className="space-y-3 text-sm">
            <input
              required
              placeholder="REG.NO (e.g., 1420)*"
              className="w-full rounded border p-2"
              value={form.reg_no}
              onChange={(e) => setForm({ ...form, reg_no: e.target.value })}
            />
            <input
              required
              placeholder="Patient Name*"
              className="w-full rounded border p-2"
              value={form.patient_name}
              onChange={(e) =>
                setForm({ ...form, patient_name: e.target.value })
              }
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder="Age / Gender (e.g. 48/F)"
                className="rounded border p-2"
                value={form.age_gender}
                onChange={(e) =>
                  setForm({ ...form, age_gender: e.target.value })
                }
              />
              <input
                placeholder="Phone"
                className="rounded border p-2"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <input
              placeholder="Address"
              className="w-full rounded border p-2"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
            <input
              placeholder="Notes (optional)"
              className="w-full rounded border p-2"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded bg-emerald-700 py-2.5 font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Patient'}
            </button>

            {feedback && (
              <div
                role="status"
                aria-live="polite"
                className={`rounded-lg border px-3 py-2.5 text-xs font-medium ${
                  feedback.type === 'success'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-red-300 bg-red-50 text-red-900'
                }`}
              >
                {feedback.message}
              </div>
            )}
          </form>
        </section>

        <section className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-bold text-emerald-950">
            Existing Patient Search
          </h2>

          <input
            placeholder="Search by REG.NO, Name, or Phone..."
            className="mb-4 w-full rounded border p-2 text-sm"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />

          {searching && (
            <p className="mb-2 text-xs text-slate-500">Searching...</p>
          )}

          {!searching && searchQuery.trim() && displayedPatients.length === 0 && (
            <p className="text-xs text-slate-500">
              No matching patients found for &ldquo;{searchQuery.trim()}&rdquo;.
            </p>
          )}

          <div className="max-h-[540px] space-y-3 overflow-y-auto divide-y">
            {displayedPatients.map((p, index) => (
              <div
                key={p.id ?? `${p.branch || branch}-${p.reg_no}-${index}`}
                className="flex items-center justify-between gap-2 pt-3 first:pt-0 text-sm"
              >
                <Link
                  href={`/patients/${p.reg_no}?branch=${branch}`}
                  className="min-w-0 flex-1 group"
                >
                  <p className="truncate font-semibold text-slate-900 group-hover:text-emerald-700 group-hover:underline">
                    #{p.reg_no} — {p.patient_name}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {p.age_gender || 'N/A'} • {p.phone || 'No phone'}
                    {p.address ? ` • ${p.address}` : ''}
                  </p>
                </Link>

                <button
                  type="button"
                  onClick={() => handleAddToQueue(String(p.reg_no))}
                  className="shrink-0 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                >
                  + Queue
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-emerald-950">
              Today&apos;s Live Queue ({queue.length})
            </h2>

            {queue.length > 0 && (
              <button
                type="button"
                disabled={clearingQueue}
                onClick={handleClearQueue}
                className={`rounded border px-2.5 py-1 text-xs font-medium disabled:opacity-60 ${
                  confirmClear
                    ? 'border-red-600 bg-red-600 text-white hover:bg-red-700'
                    : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                }`}
              >
                {clearingQueue
                  ? 'Clearing...'
                  : confirmClear
                  ? 'Confirm Clear'
                  : 'Clear Queue'}
              </button>
            )}
          </div>

          {queue.length === 0 ? (
            <p className="text-sm text-slate-500">No tokens issued today.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {queue.map((item, idx) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between rounded border px-3 py-2"
                >
                  <span>
                    #{item.reg_no} — {item.patients?.patient_name || 'Patient'}
                  </span>
                  <span className="text-xs font-medium text-emerald-700">
                    {item.token_no
                      ? `Token #${item.token_no} (${item.status || 'Waiting'})`
                      : item.status || `Token ${idx + 1}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}

export default function ReceptionPage() {
  return (
    <Suspense fallback={<main className="p-6 text-sm text-slate-500">Loading reception...</main>}>
      <ReceptionContent />
    </Suspense>
  );
}
