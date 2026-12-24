'use client';

import { useEffect, useState, use, Suspense, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';

function PatientProfileContent({ params }: { params: Promise<{ reg_no: string }> }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resolvedParams = use(params);
  const regNo = decodeURIComponent(resolvedParams?.reg_no || '').trim();

  const branchParam = searchParams.get('branch')?.toLowerCase();
  const branch: 'nagercoil' | 'tenkasi' | null =
    branchParam === 'tenkasi'
      ? 'tenkasi'
      : branchParam === 'nagercoil'
      ? 'nagercoil'
      : null;

  const [patient, setPatient] = useState<any>(null);
  const [histories, setHistories] = useState<any[]>([]);
  const [consultations, setConsultations] = useState<any[]>([]);
  const [labs, setLabs] = useState<any[]>([]);
  const [bills, setBills] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<'history' | 'consultations' | 'labs' | 'bills'>('history');
  const [deleting, setDeleting] = useState(false);

  const [historyForm, setHistoryForm] = useState({
    complaints: '',
    past_history: '',
    surgery: '',
    family_history: '',
    allergies: '',
    chronic_diseases: '',
    existing_medicines: '',
    habits: '',
    notes: '',
  });

  const [labForm, setLabForm] = useState({
    report_date: '',
    test_name: '',
    result_value: '',
    unit: '',
    reference_range: '',
    findings: '',
    private_report_url: '',
  });

  const loadAll = useCallback(async () => {
    if (!regNo) {
      setErrorMsg('Missing patient registration number in URL.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const { data: allMatching, error: pErr } = await supabase
        .from('patients')
        .select('*')
        .eq('reg_no', regNo);

      if (pErr) {
        setErrorMsg(`Patient query failed: ${pErr.message}`);
        setPatient(null);
        setLoading(false);
        return;
      }

      const rows = Array.isArray(allMatching) ? allMatching : [];
      const matchedPatient =
        (branch
          ? rows.find((r: any) => String(r.branch || '').toLowerCase() === branch)
          : null) || rows[0] || null;

      if (!matchedPatient) {
        setPatient(null);
        setErrorMsg(
          branch
            ? `No patient found for REG.NO #${regNo} (branch: ${branch}).`
            : `No patient found for REG.NO #${regNo}.`
        );
        setLoading(false);
        return;
      }

      setPatient(matchedPatient);
      setLoading(false);

      const targetBranch = matchedPatient.branch || branch;

      const fetchChildSafe = async (table: string, orderCol: string) => {
        try {
          if (targetBranch) {
            const { data: branchedData, error: branchedErr } = await supabase
              .from(table)
              .select('*')
              .eq('reg_no', regNo)
              .eq('branch', targetBranch);
            if (!branchedErr && Array.isArray(branchedData) && branchedData.length > 0) {
              return [...branchedData].sort((a: any, b: any) =>
                String(b?.[orderCol] || b?.created_at || '').localeCompare(
                  String(a?.[orderCol] || a?.created_at || '')
                )
              );
            }
          }
          const { data: fallbackData, error: fallbackErr } = await supabase
            .from(table)
            .select('*')
            .eq('reg_no', regNo);
          if (fallbackErr || !Array.isArray(fallbackData)) return [];
          return [...fallbackData].sort((a: any, b: any) =>
            String(b?.[orderCol] || b?.created_at || '').localeCompare(
              String(a?.[orderCol] || a?.created_at || '')
            )
          );
        } catch {
          return [];
        }
      };

      const [hData, cData, lData, bData] = await Promise.all([
        fetchChildSafe('patient_histories', 'date_recorded'),
        fetchChildSafe('consultations', 'visit_date'),
        fetchChildSafe('lab_reports', 'report_date'),
        fetchChildSafe('bills', 'bill_date'),
      ]);

      setHistories(hData);
      setConsultations(cData);
      setLabs(lData);
      setBills(bData);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unexpected error while loading patient profile.');
      setPatient(null);
      setLoading(false);
    }
  }, [regNo, branch]);

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    setLabForm((prev) => ({ ...prev, report_date: prev.report_date || today }));
    loadAll();
  }, [loadAll]);

  async function updatePatient(e: React.FormEvent) {
    e.preventDefault();
    if (!patient) return;

    const activeBranch = patient.branch || branch;
    let query = supabase
      .from('patients')
      .update({
        patient_name: patient.patient_name,
        age_gender: patient.age_gender,
        phone: patient.phone,
        address: patient.address,
        notes: patient.notes,
        updated_at: new Date().toISOString(),
      })
      .eq('reg_no', regNo);

    if (patient.id) {
      query = query.eq('id', patient.id);
    } else if (activeBranch) {
      query = query.eq('branch', activeBranch);
    }

    const { error } = await query;
    if (error) alert(error.message);
    else alert('Patient details updated.');
  }

  async function deletePatient() {
    if (!patient) return;
    const activeBranch = patient.branch || branch;
    const confirmed = window.confirm(
      `Delete patient #${patient.reg_no} (${patient.patient_name})? This action cannot be undone.`
    );
    if (!confirmed) return;

    setDeleting(true);
    let query = supabase.from('patients').delete().eq('reg_no', regNo);
    if (patient.id) {
      query = query.eq('id', patient.id);
    } else if (activeBranch) {
      query = query.eq('branch', activeBranch);
    }

    const { error } = await query;
    setDeleting(false);

    if (error) {
      alert('Could not delete patient: ' + error.message);
    } else {
      router.push(activeBranch ? `/reception?branch=${activeBranch}` : '/');
    }
  }

  async function addHistory(e: React.FormEvent) {
    e.preventDefault();
    const activeBranch = patient?.branch || branch;
    const payload: Record<string, any> = { reg_no: regNo, ...historyForm };
    if (activeBranch) payload.branch = activeBranch;

    const { error } = await supabase.from('patient_histories').insert([payload]);
    if (error) alert(error.message);
    else {
      setHistoryForm({
        complaints: '', past_history: '', surgery: '', family_history: '',
        allergies: '', chronic_diseases: '', existing_medicines: '', habits: '', notes: '',
      });
      loadAll();
    }
  }

  async function addLabReport(e: React.FormEvent) {
    e.preventDefault();
    const today = new Date().toISOString().split('T')[0];
    const activeBranch = patient?.branch || branch;
    const payload: Record<string, any> = {
      reg_no: regNo,
      ...labForm,
      report_date: labForm.report_date || today,
    };
    if (activeBranch) payload.branch = activeBranch;

    const { error } = await supabase.from('lab_reports').insert([payload]);
    if (error) alert(error.message);
    else {
      setLabForm({
        report_date: today,
        test_name: '', result_value: '', unit: '', reference_range: '', findings: '', private_report_url: '',
      });
      loadAll();
    }
  }

  if (loading) {
    return <div className="p-8 text-slate-500">Loading patient #{regNo}...</div>;
  }

  if (!patient) {
    return (
      <main className="mx-auto max-w-3xl space-y-4 p-8">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          <p className="font-semibold">Unable to display patient #{regNo}</p>
          <p className="mt-1">{errorMsg || 'Patient record not found.'}</p>
        </div>
        <div className="flex gap-3">
          <Link
            href={branch ? `/reception?branch=${branch}` : '/'}
            className="rounded-lg border bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            &larr; Back to Reception & Queue
          </Link>
          <button
            type="button"
            onClick={loadAll}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
          >
            Retry
          </button>
        </div>
      </main>
    );
  }

  const effectiveBranch = patient.branch || branch || 'nagercoil';

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-6">
      <section className="rounded-xl border bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b pb-3">
          <div>
            <span className="rounded bg-emerald-100 px-2.5 py-1 text-sm font-bold text-emerald-900">
              REG.NO #{patient.reg_no}
            </span>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">{patient.patient_name}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/consultations?reg_no=${encodeURIComponent(patient.reg_no)}&branch=${encodeURIComponent(effectiveBranch)}`}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              + Start New Consultation
            </Link>
            <button
              type="button"
              onClick={deletePatient}
              disabled={deleting}
              className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              {deleting ? 'Deleting...' : 'Delete Patient'}
            </button>
          </div>
        </div>

        <form onSubmit={updatePatient} className="grid grid-cols-1 gap-3 md:grid-cols-5 md:items-end">
          <div>
            <label htmlFor="patient-name" className="mb-1 block text-xs font-semibold text-slate-600">
              Patient Name
            </label>
            <input
              id="patient-name"
              required
              value={patient.patient_name || ''}
              onChange={(e) => setPatient({ ...patient, patient_name: e.target.value })}
              placeholder="Patient Name"
              className="w-full rounded border p-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="patient-age-gender" className="mb-1 block text-xs font-semibold text-slate-600">
              Age / Gender
            </label>
            <input
              id="patient-age-gender"
              value={patient.age_gender || ''}
              onChange={(e) => setPatient({ ...patient, age_gender: e.target.value })}
              placeholder="Age / Gender (e.g. 5/F)"
              className="w-full rounded border p-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="patient-phone" className="mb-1 block text-xs font-semibold text-slate-600">
              Phone
            </label>
            <input
              id="patient-phone"
              value={patient.phone || ''}
              onChange={(e) => setPatient({ ...patient, phone: e.target.value })}
              placeholder="Phone"
              className="w-full rounded border p-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="patient-address" className="mb-1 block text-xs font-semibold text-slate-600">
              Address
            </label>
            <input
              id="patient-address"
              value={patient.address || ''}
              onChange={(e) => setPatient({ ...patient, address: e.target.value })}
              placeholder="Address"
              className="w-full rounded border p-2 text-sm"
            />
          </div>
          <button type="submit" className="h-[38px] rounded bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900">
            Update Demographics
          </button>
        </form>
      </section>

      <div className="flex gap-2 border-b pb-2">
        {[
          { id: 'history', label: `Medical History (${histories.length})` },
          { id: 'consultations', label: `Consultations (${consultations.length})` },
          { id: 'labs', label: `Lab Reports (${labs.length})` },
          { id: 'bills', label: `Billing History (${bills.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === t.id ? 'bg-emerald-700 text-white' : 'bg-white text-slate-700 border hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'history' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form onSubmit={addHistory} className="space-y-2.5 rounded-xl border bg-white p-5 shadow-sm">
            <h3 className="font-semibold text-emerald-950">Add Medical History</h3>
            <textarea placeholder="Chief Complaints" className="w-full rounded border p-2 text-sm" rows={2}
              value={historyForm.complaints} onChange={(e) => setHistoryForm({ ...historyForm, complaints: e.target.value })} />
            <input placeholder="Past History" className="w-full rounded border p-2 text-sm"
              value={historyForm.past_history} onChange={(e) => setHistoryForm({ ...historyForm, past_history: e.target.value })} />
            <input placeholder="Previous Surgery" className="w-full rounded border p-2 text-sm"
              value={historyForm.surgery} onChange={(e) => setHistoryForm({ ...historyForm, surgery: e.target.value })} />
            <input placeholder="Family History" className="w-full rounded border p-2 text-sm"
              value={historyForm.family_history} onChange={(e) => setHistoryForm({ ...historyForm, family_history: e.target.value })} />
            <input placeholder="Allergies" className="w-full rounded border p-2 text-sm"
              value={historyForm.allergies} onChange={(e) => setHistoryForm({ ...historyForm, allergies: e.target.value })} />
            <input placeholder="Chronic Diseases (DM, HTN, Asthma...)" className="w-full rounded border p-2 text-sm"
              value={historyForm.chronic_diseases} onChange={(e) => setHistoryForm({ ...historyForm, chronic_diseases: e.target.value })} />
            <input placeholder="Existing Medicines" className="w-full rounded border p-2 text-sm"
              value={historyForm.existing_medicines} onChange={(e) => setHistoryForm({ ...historyForm, existing_medicines: e.target.value })} />
            <input placeholder="Habits & Diet" className="w-full rounded border p-2 text-sm"
              value={historyForm.habits} onChange={(e) => setHistoryForm({ ...historyForm, habits: e.target.value })} />
            <button type="submit" className="w-full rounded bg-emerald-700 py-2 text-sm font-medium text-white hover:bg-emerald-800">
              Save History Entry
            </button>
          </form>

          <div className="space-y-3 lg:col-span-2">
            {histories.length === 0 && <p className="rounded-xl border bg-white p-5 text-sm text-slate-400">No history recorded yet.</p>}
            {histories.map((h) => (
              <div key={h.id} className="rounded-xl border bg-white p-5 shadow-sm text-sm space-y-1.5">
                <div className="font-semibold text-emerald-800">Recorded: {h.date_recorded}</div>
                {h.complaints && <p><strong>Complaints:</strong> {h.complaints}</p>}
                {h.past_history && <p><strong>Past History:</strong> {h.past_history}</p>}
                {h.chronic_diseases && <p><strong>Chronic Diseases:</strong> {h.chronic_diseases}</p>}
                {h.allergies && <p className="text-red-700"><strong>Allergies:</strong> {h.allergies}</p>}
                {h.existing_medicines && <p><strong>Existing Medicines:</strong> {h.existing_medicines}</p>}
                {h.surgery && <p><strong>Surgery:</strong> {h.surgery}</p>}
                {h.family_history && <p><strong>Family History:</strong> {h.family_history}</p>}
                {h.habits && <p><strong>Habits:</strong> {h.habits}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'consultations' && (
        <div className="space-y-3">
          {consultations.length === 0 && <p className="rounded-xl border bg-white p-5 text-sm text-slate-400">No consultations yet.</p>}
          {consultations.map((c) => (
            <div key={c.visit_id} className="rounded-xl border bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                <div>
                  <span className="font-bold text-emerald-800">{c.visit_id}</span>
                  <span className="ml-3 text-sm text-slate-600">Date: {c.visit_date} ({c.visit_type})</span>
                </div>
                <div className="flex gap-2">
                  <Link href={`/print/prescription/${encodeURIComponent(c.visit_id)}`}
                    className="rounded border px-3 py-1 text-xs font-medium hover:bg-slate-100">
                    Print Rx
                  </Link>
                  <Link href={`/billing?visit_id=${encodeURIComponent(c.visit_id)}&reg_no=${encodeURIComponent(regNo)}&branch=${encodeURIComponent(effectiveBranch)}`}
                    className="rounded bg-emerald-700 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-800">
                    Bill Visit
                  </Link>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600 md:grid-cols-5">
                <div><strong>BP:</strong> {c.bp || '-'}</div>
                <div><strong>Wt / Ht:</strong> {c.weight_kg || '-'} kg / {c.height_cm || '-'} cm</div>
                <div><strong>BMI:</strong> {c.bmi || '-'}</div>
                <div><strong>Pulse:</strong> {c.pulse || '-'}</div>
                <div><strong>SpO2:</strong> {c.spo2 || '-'}%</div>
              </div>
              <div className="mt-3 space-y-1 text-sm">
                {c.diagnosis && <p><strong>Diagnosis:</strong> {c.diagnosis}</p>}
                {c.naadi_siddha && <p><strong>Naadi / Siddha:</strong> {c.naadi_siddha}</p>}
                {c.acupuncture && <p><strong>Acupuncture:</strong> {c.acupuncture}</p>}
                {c.diet_pathiyam && <p><strong>Diet / Pathiyam:</strong> {c.diet_pathiyam}</p>}
                {c.treatment_plan && <p><strong>Treatment Plan:</strong> {c.treatment_plan}</p>}
                {c.review_date && <p className="text-emerald-800"><strong>Next Review:</strong> {c.review_date}</p>}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'labs' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form onSubmit={addLabReport} className="space-y-3 rounded-xl border bg-white p-5 shadow-sm">
            <h3 className="font-semibold text-emerald-950">Add Lab Report</h3>
            <input type="date" className="w-full rounded border p-2 text-sm"
              value={labForm.report_date} onChange={(e) => setLabForm({ ...labForm, report_date: e.target.value })} />
            <input required placeholder="Test Name (e.g., HbA1c, CBC)" className="w-full rounded border p-2 text-sm"
              value={labForm.test_name} onChange={(e) => setLabForm({ ...labForm, test_name: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Result Value" className="rounded border p-2 text-sm"
                value={labForm.result_value} onChange={(e) => setLabForm({ ...labForm, result_value: e.target.value })} />
              <input placeholder="Unit (mg/dL, %)" className="rounded border p-2 text-sm"
                value={labForm.unit} onChange={(e) => setLabForm({ ...labForm, unit: e.target.value })} />
            </div>
            <input placeholder="Reference Range" className="w-full rounded border p-2 text-sm"
              value={labForm.reference_range} onChange={(e) => setLabForm({ ...labForm, reference_range: e.target.value })} />
            <input placeholder="Findings / Notes" className="w-full rounded border p-2 text-sm"
              value={labForm.findings} onChange={(e) => setLabForm({ ...labForm, findings: e.target.value })} />
            <input placeholder="Private Report URL (OneDrive / Drive)" className="w-full rounded border p-2 text-sm"
              value={labForm.private_report_url} onChange={(e) => setLabForm({ ...labForm, private_report_url: e.target.value })} />
            <button type="submit" className="w-full rounded bg-emerald-700 py-2 text-sm font-medium text-white hover:bg-emerald-800">
              Save Lab Report
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border bg-white p-5 shadow-sm lg:col-span-2">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2">Date</th>
                  <th>Test</th>
                  <th>Result</th>
                  <th>Ref Range</th>
                  <th>Findings</th>
                  <th>Link</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {labs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2">{l.report_date}</td>
                    <td className="font-medium">{l.test_name}</td>
                    <td>{l.result_value} {l.unit}</td>
                    <td className="text-slate-500">{l.reference_range}</td>
                    <td>{l.findings}</td>
                    <td>
                      {l.private_report_url ? (
                        <a href={l.private_report_url} target="_blank" rel="noreferrer" className="text-emerald-700 underline">
                          Open
                        </a>
                      ) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'bills' && (
        <div className="overflow-x-auto rounded-xl border bg-white p-5 shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2">Bill ID</th>
                <th>Date</th>
                <th>Net Bill</th>
                <th>Received</th>
                <th>Outstanding</th>
                <th>Print</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {bills.map((b) => (
                <tr key={b.bill_id}>
                  <td className="py-2 font-semibold">{b.bill_id}</td>
                  <td>{b.bill_date}</td>
                  <td>₹{b.net_bill}</td>
                  <td className="text-emerald-700">₹{b.received}</td>
                  <td className={Number(b.outstanding) > 0 ? 'font-bold text-red-600' : ''}>₹{b.outstanding}</td>
                  <td>
                    <Link href={`/print/bill/${encodeURIComponent(b.bill_id)}`} className="text-emerald-700 underline">
                      Print Bill
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

export default function PatientProfilePage({ params }: { params: Promise<{ reg_no: string }> }) {
  return (
    <Suspense fallback={<div className="p-8 text-slate-500">Loading patient profile...</div>}>
      <PatientProfileContent params={params} />
    </Suspense>
  );
}
