'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

const STATUS_OPTIONS = ['Waiting', 'In Consultation', 'At Pharmacy/Billing', 'Completed', 'Cancelled'];

export default function ClinicHome() {
  const [patients, setPatients] = useState<any[]>([]);
  const [queue, setQueue] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [newPatient, setNewPatient] = useState({
    reg_no: '',
    patient_name: '',
    age_gender: '',
    phone: '',
    address: '',
    notes: '',
  });

  useEffect(() => {
    fetchQueue();
    fetchPatients();
  }, []);

  async function fetchQueue() {
    const today = new Date().toISOString().split('T')[0];
    const { data, error } = await supabase
      .from('queue_tokens')
      .select('*, patients(patient_name, phone, age_gender)')
      .eq('queue_date', today)
      .order('token_no', { ascending: true });
    if (error) setStatusError(`Queue error: ${error.message}`);
    if (data) setQueue(data);
  }

  async function fetchPatients(query = '') {
    setStatusError(null);
    let req = supabase.from('patients').select('*').order('reg_no', { ascending: true }).limit(30);
    if (query.trim()) {
      req = supabase
        .from('patients')
        .select('*')
        .or(`reg_no.ilike.%${query.trim()}%,patient_name.ilike.%${query.trim()}%,phone.ilike.%${query.trim()}%`)
        .limit(30);
    }
    const { data, error } = await req;
    if (error) setStatusError(`Patients error: ${error.message}`);
    else setPatients(data || []);
  }

  async function registerPatient(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from('patients').insert([
      { ...newPatient, reg_date: new Date().toISOString().split('T')[0] },
    ]);
    if (error) alert('Error: ' + error.message);
    else {
      setNewPatient({ reg_no: '', patient_name: '', age_gender: '', phone: '', address: '', notes: '' });
      fetchPatients(search);
    }
  }

  async function deletePatient(patient: any) {
    const confirmed = window.confirm(
      `Delete patient #${patient.reg_no} (${patient.patient_name})? This action cannot be undone.`
    );
    if (!confirmed) return;

    const { error } = await supabase.from('patients').delete().eq('reg_no', patient.reg_no);
    if (error) {
      alert('Error deleting patient: ' + error.message);
    } else {
      fetchPatients(search);
      fetchQueue();
    }
  }

  async function addToQueue(reg_no: string, visit_type = 'Walk-in') {
    const today = new Date().toISOString().split('T')[0];
    const nextToken = queue.length > 0 ? Math.max(...queue.map((q) => Number(q.token_no) || 0)) + 1 : 1;
    const { error } = await supabase.from('queue_tokens').insert([
      { queue_date: today, token_no: nextToken, reg_no, visit_type, status: 'Waiting' },
    ]);
    if (error) alert(error.message);
    else fetchQueue();
  }

  async function updateQueueStatus(id: string, status: string) {
    const { error } = await supabase.from('queue_tokens').update({ status }).eq('id', id);
    if (error) alert(error.message);
    else fetchQueue();
  }

  return (
    <main className="mx-auto max-w-7xl p-6">
      {statusError && (
        <div className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          {statusError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-emerald-950">New Walk-In / Register</h2>
          <form onSubmit={registerPatient} className="space-y-3">
            <input
              required
              placeholder="REG.NO (e.g., 1420)"
              className="w-full rounded border p-2 text-sm"
              value={newPatient.reg_no}
              onChange={(e) => setNewPatient({ ...newPatient, reg_no: e.target.value })}
            />
            <input
              required
              placeholder="Patient Name"
              className="w-full rounded border p-2 text-sm"
              value={newPatient.patient_name}
              onChange={(e) => setNewPatient({ ...newPatient, patient_name: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder="Age / Gender (e.g. 48/F)"
                className="rounded border p-2 text-sm"
                value={newPatient.age_gender}
                onChange={(e) => setNewPatient({ ...newPatient, age_gender: e.target.value })}
              />
              <input
                placeholder="Phone"
                className="rounded border p-2 text-sm"
                value={newPatient.phone}
                onChange={(e) => setNewPatient({ ...newPatient, phone: e.target.value })}
              />
            </div>
            <input
              placeholder="Address"
              className="w-full rounded border p-2 text-sm"
              value={newPatient.address}
              onChange={(e) => setNewPatient({ ...newPatient, address: e.target.value })}
            />
            <input
              placeholder="Notes (optional)"
              className="w-full rounded border p-2 text-sm"
              value={newPatient.notes}
              onChange={(e) => setNewPatient({ ...newPatient, notes: e.target.value })}
            />
            <button type="submit" className="w-full rounded bg-emerald-700 py-2 text-sm font-medium text-white hover:bg-emerald-800">
              Save Patient
            </button>
          </form>
        </section>

        <section className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-emerald-950">Existing Patient Search</h2>
          <input
            placeholder="Search by REG.NO, Name, or Phone..."
            className="mb-4 w-full rounded border p-2 text-sm"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              fetchPatients(e.target.value);
            }}
          />
          <div className="max-h-96 divide-y overflow-y-auto">
            {patients.length === 0 && <p className="text-sm text-slate-400">No matching patients found.</p>}
            {patients.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <Link
                    href={`/patients/${encodeURIComponent(p.reg_no)}`}
                    className="block truncate font-medium text-emerald-900 hover:underline"
                  >
                    <span className="font-bold text-emerald-700">#{p.reg_no}</span> — {p.patient_name}
                  </Link>
                  <p className="truncate text-xs text-slate-500">
                    {p.age_gender || 'N/A'} • {p.phone || 'No phone'} • {p.address || ''}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Link
                    href={`/patients/${encodeURIComponent(p.reg_no)}`}
                    className="rounded border px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Profile
                  </Link>
                  <button
                    type="button"
                    onClick={() => addToQueue(p.reg_no)}
                    className="rounded bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                  >
                    + Queue
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePatient(p)}
                    className="rounded border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-emerald-950">Today&apos;s Live Queue ({queue.length})</h2>
          <div className="max-h-96 space-y-2.5 overflow-y-auto">
            {queue.length === 0 && <p className="text-sm text-slate-400">No tokens issued today.</p>}
            {queue.map((q) => (
              <div key={q.id} className="rounded-lg border bg-slate-50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="mr-2 rounded bg-emerald-700 px-2 py-0.5 text-xs font-bold text-white">
                      #{q.token_no}
                    </span>
                    <Link
                      href={`/patients/${encodeURIComponent(q.reg_no)}`}
                      className="font-semibold text-slate-900 hover:underline"
                    >
                      {q.patients?.patient_name}
                    </Link>
                    <span className="ml-1.5 text-xs text-slate-500">(Reg: {q.reg_no})</span>
                  </div>
                  <Link
                    href={`/consultations?reg_no=${encodeURIComponent(q.reg_no)}&token=${q.token_no}`}
                    className="rounded bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-800"
                  >
                    Consult
                  </Link>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-slate-500">{q.patients?.age_gender || ''}</span>
                  <select
                    value={q.status}
                    onChange={(e) => updateQueueStatus(q.id, e.target.value)}
                    className="rounded border bg-white px-2 py-1 font-medium text-slate-700"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
