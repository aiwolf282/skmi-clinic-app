'use client';

import { useEffect, useState, Suspense, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

function ConsultationWorkspace() {
  const searchParams = useSearchParams();
  const initialReg = searchParams.get('reg_no') || '';
  const initialToken = searchParams.get('token') || '';
  const branchParam = searchParams.get('branch')?.toLowerCase();
  const branch: 'nagercoil' | 'tenkasi' =
    branchParam === 'tenkasi' ? 'tenkasi' : 'nagercoil';

  const [medicines, setMedicines] = useState<any[]>([]);
  const [recentVisits, setRecentVisits] = useState<any[]>([]);
  const [activeVisitId, setActiveVisitId] = useState<string>('');
  const [rxItems, setRxItems] = useState<any[]>([]);

  const [visitForm, setVisitForm] = useState({
    visit_id: `VIS-${Date.now().toString().slice(-6)}`,
    branch,
    reg_no: initialReg,
    visit_date: new Date().toISOString().split('T')[0],
    queue_token: initialToken,
    visit_type: 'Walk-in',
    bp: '',
    weight_kg: '',
    height_cm: '',
    pulse: '',
    spo2: '',
    complaints: '',
    examination: '',
    naadi_siddha: '',
    diagnosis: '',
    investigations: '',
    acupuncture: '',
    diet_pathiyam: '',
    treatment_plan: '',
    review_date: '',
  });

  const [rxForm, setRxForm] = useState({
    medicine_code: '',
    dosage: '1-0-1',
    bf_af: 'AF',
    days: 5,
    prescribed_qty: 10,
    dispensed_qty: 10,
    confirmed: 'Yes',
  });

  const loadMedicines = useCallback(async () => {
    const { data } = await supabase.from('medicines').select('*').order('medicine_name');
    if (data) setMedicines(data);
  }, []);

  const loadRecentVisits = useCallback(async () => {
    const { data } = await supabase
      .from('consultations')
      .select('*')
      .eq('branch', branch)
      .order('created_at', { ascending: false })
      .limit(15);

    if (!data) return;

    const { data: branchPatients } = await supabase
      .from('patients')
      .select('reg_no, patient_name')
      .eq('branch', branch);

    const nameMap = new Map<string, string>();
    (branchPatients || []).forEach((p: any) => {
      nameMap.set(String(p.reg_no), p.patient_name || '');
    });

    setRecentVisits(
      data.map((v: any) => ({
        ...v,
        patients: { patient_name: nameMap.get(String(v.reg_no)) || null },
      }))
    );
  }, [branch]);

  const loadRxItems = useCallback(
    async (visitId: string) => {
      const { data } = await supabase
        .from('prescription_items')
        .select('*')
        .eq('visit_id', visitId)
        .eq('branch', branch)
        .order('created_at', { ascending: true });
      if (data) setRxItems(data);
    },
    [branch]
  );

  useEffect(() => {
    setVisitForm((prev) => ({
      ...prev,
      branch,
      reg_no: initialReg || prev.reg_no,
      queue_token: initialToken || prev.queue_token,
    }));
    loadMedicines();
    loadRecentVisits();
  }, [branch, initialReg, initialToken, loadMedicines, loadRecentVisits]);

  useEffect(() => {
    if (activeVisitId) loadRxItems(activeVisitId);
  }, [activeVisitId, loadRxItems]);

  async function saveConsultation(e: React.FormEvent) {
    e.preventDefault();
    const activeBranch = visitForm.branch || branch;
    const payload: any = {
      ...visitForm,
      branch: activeBranch,
      reg_no: visitForm.reg_no.trim(),
      weight_kg: visitForm.weight_kg ? Number(visitForm.weight_kg) : null,
      height_cm: visitForm.height_cm ? Number(visitForm.height_cm) : null,
      pulse: visitForm.pulse ? Number(visitForm.pulse) : null,
      spo2: visitForm.spo2 ? Number(visitForm.spo2) : null,
      review_date: visitForm.review_date || null,
    };
    const { error } = await supabase.from('consultations').upsert([payload]);
    if (error) {
      alert('Error saving consultation: ' + error.message);
    } else {
      setActiveVisitId(visitForm.visit_id);
      loadRecentVisits();
      alert(`Consultation ${visitForm.visit_id} (${activeBranch.toUpperCase()}) saved! You can now add medicines on the right.`);
    }
  }

  async function addPrescriptionItem(e: React.FormEvent) {
    e.preventDefault();
    if (!activeVisitId) return alert('Save the consultation first.');
    const med = medicines.find((m) => m.code === rxForm.medicine_code);
    if (!med) return alert('Select a medicine.');

    const activeBranch = visitForm.branch || branch;
    const { error } = await supabase.from('prescription_items').insert([
      {
        branch: activeBranch,
        visit_id: activeVisitId,
        reg_no: visitForm.reg_no.trim(),
        rx_date: visitForm.visit_date,
        medicine_code: med.code,
        medicine_name_snapshot: med.medicine_name,
        dosage: rxForm.dosage,
        bf_af: rxForm.bf_af,
        days: Number(rxForm.days),
        prescribed_qty: Number(rxForm.prescribed_qty),
        dispensed_qty: Number(rxForm.dispensed_qty),
        confirmed: rxForm.confirmed,
        unit_price_snapshot: Number(med.selling_price),
      },
    ]);
    if (error) alert(error.message);
    else {
      loadRxItems(activeVisitId);
      loadMedicines();
    }
  }

  async function toggleConfirm(item: any) {
    const nextStatus = item.confirmed === 'Yes' ? 'No' : 'Yes';
    const { error } = await supabase
      .from('prescription_items')
      .update({ confirmed: nextStatus })
      .eq('id', item.id);
    if (error) alert(error.message);
    else {
      loadRxItems(activeVisitId);
      loadMedicines();
    }
  }

  async function deleteRxItem(id: string) {
    const { error } = await supabase.from('prescription_items').delete().eq('id', id);
    if (!error) {
      loadRxItems(activeVisitId);
      loadMedicines();
    }
  }

  const computedBmi =
    visitForm.weight_kg && visitForm.height_cm && Number(visitForm.height_cm) > 0
      ? (Number(visitForm.weight_kg) / Math.pow(Number(visitForm.height_cm) / 100, 2)).toFixed(2)
      : '-';

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white px-5 py-3 shadow-sm">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Active Branch
          </span>
          <h1 className="text-base font-bold text-emerald-950">
            SREEKUMAR MARUTHUVA ILLAM {branch.toUpperCase()}
          </h1>
        </div>
        <Link
          href={`/reception?branch=${branch}`}
          className="rounded border px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          &larr; Back to Reception & Queue
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border bg-white p-5 shadow-sm lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-emerald-950">Doctor Consultation</h2>
            <button
              type="button"
              onClick={() => {
                const newId = `VIS-${Date.now().toString().slice(-6)}`;
                setActiveVisitId('');
                setRxItems([]);
                setVisitForm({ ...visitForm, branch, visit_id: newId });
              }}
              className="rounded border px-2.5 py-1 text-xs font-medium hover:bg-slate-100"
            >
              + New Visit ID
            </button>
          </div>

          <form onSubmit={saveConsultation} className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              <div>
                <label className="text-xs text-slate-500">Visit ID</label>
                <input required className="w-full rounded border p-2 font-semibold"
                  value={visitForm.visit_id} onChange={(e) => setVisitForm({ ...visitForm, visit_id: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-slate-500">REG.NO *</label>
                <input required placeholder="e.g. 101" className="w-full rounded border p-2 font-semibold"
                  value={visitForm.reg_no} onChange={(e) => setVisitForm({ ...visitForm, reg_no: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-slate-500">Date</label>
                <input type="date" className="w-full rounded border p-2"
                  value={visitForm.visit_date} onChange={(e) => setVisitForm({ ...visitForm, visit_date: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-slate-500">Token / Type</label>
                <input placeholder="Token #" className="w-full rounded border p-2"
                  value={visitForm.queue_token} onChange={(e) => setVisitForm({ ...visitForm, queue_token: e.target.value })} />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 md:grid-cols-6">
              <div>
                <label className="text-xs text-slate-500">BP</label>
                <input placeholder="120/80" className="w-full rounded border bg-white p-1.5"
                  value={visitForm.bp} onChange={(e) => setVisitForm({ ...visitForm, bp: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-slate-500">Weight (kg)</label>
                <input type="number" step="0.1" className="w-full rounded border bg-white p-1.5"
                  value={visitForm.weight_kg} onChange={(e) => setVisitForm({ ...visitForm, weight_kg: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-slate-500">Height (cm)</label>
                <input type="number" step="0.1" className="w-full rounded border bg-white p-1.5"
                  value={visitForm.height_cm} onChange={(e) => setVisitForm({ ...visitForm, height_cm: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-slate-500">Auto BMI</label>
                <div className="rounded border bg-emerald-50 p-1.5 font-bold text-emerald-900">{computedBmi}</div>
              </div>
              <div>
                <label className="text-xs text-slate-500">Pulse</label>
                <input type="number" className="w-full rounded border bg-white p-1.5"
                  value={visitForm.pulse} onChange={(e) => setVisitForm({ ...visitForm, pulse: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-slate-500">SpO2 %</label>
                <input type="number" className="w-full rounded border bg-white p-1.5"
                  value={visitForm.spo2} onChange={(e) => setVisitForm({ ...visitForm, spo2: e.target.value })} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <textarea rows={2} placeholder="Complaints" className="rounded border p-2"
                value={visitForm.complaints} onChange={(e) => setVisitForm({ ...visitForm, complaints: e.target.value })} />
              <textarea rows={2} placeholder="Clinical Examination" className="rounded border p-2"
                value={visitForm.examination} onChange={(e) => setVisitForm({ ...visitForm, examination: e.target.value })} />
            </div>

            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <input placeholder="Naadi / Siddha Assessment" className="rounded border p-2"
                value={visitForm.naadi_siddha} onChange={(e) => setVisitForm({ ...visitForm, naadi_siddha: e.target.value })} />
              <input placeholder="Diagnosis" className="rounded border p-2 font-medium"
                value={visitForm.diagnosis} onChange={(e) => setVisitForm({ ...visitForm, diagnosis: e.target.value })} />
            </div>

            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <input placeholder="Acupuncture Points / Notes" className="rounded border p-2"
                value={visitForm.acupuncture} onChange={(e) => setVisitForm({ ...visitForm, acupuncture: e.target.value })} />
              <input placeholder="Diet / Pathiyam Advice" className="rounded border p-2"
                value={visitForm.diet_pathiyam} onChange={(e) => setVisitForm({ ...visitForm, diet_pathiyam: e.target.value })} />
            </div>

            <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
              <input placeholder="Investigations Advised" className="rounded border p-2"
                value={visitForm.investigations} onChange={(e) => setVisitForm({ ...visitForm, investigations: e.target.value })} />
              <input placeholder="Treatment Plan" className="rounded border p-2"
                value={visitForm.treatment_plan} onChange={(e) => setVisitForm({ ...visitForm, treatment_plan: e.target.value })} />
              <div>
                <input type="date" title="Review Date" className="w-full rounded border p-2"
                  value={visitForm.review_date} onChange={(e) => setVisitForm({ ...visitForm, review_date: e.target.value })} />
              </div>
            </div>

            <button type="submit" className="w-full rounded-lg bg-emerald-700 py-2.5 font-semibold text-white hover:bg-emerald-800">
              Save Consultation &amp; Unlock Prescription
            </button>
          </form>
        </section>

        <section className="rounded-xl border bg-white p-5 shadow-sm lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold text-emerald-950">Prescription ({activeVisitId || 'Unsaved'})</h2>
            {activeVisitId && (
              <div className="flex gap-2">
                <Link href={`/print/prescription/${encodeURIComponent(activeVisitId)}?branch=${encodeURIComponent(branch)}`}
                  className="rounded border px-3 py-1 text-xs font-semibold hover:bg-slate-100">
                  Print Rx
                </Link>
                <Link href={`/billing?visit_id=${encodeURIComponent(activeVisitId)}&reg_no=${encodeURIComponent(visitForm.reg_no)}&branch=${encodeURIComponent(branch)}`}
                  className="rounded bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-700">
                  Go to Billing &rarr;
                </Link>
              </div>
            )}
          </div>

          <form onSubmit={addPrescriptionItem} className="space-y-2.5 rounded-lg bg-slate-50 p-3 text-sm">
            <select
              required
              className="w-full rounded border bg-white p-2"
              value={rxForm.medicine_code}
              onChange={(e) => setRxForm({ ...rxForm, medicine_code: e.target.value })}
            >
              <option value="">-- Select Medicine from Master --</option>
              {medicines.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.medicine_name} ({m.code}) — ₹{m.selling_price} [Stock: {m.balance}]
                </option>
              ))}
            </select>

            <div className="grid grid-cols-3 gap-2">
              <input placeholder="Dosage (1-0-1)" className="rounded border bg-white p-2"
                value={rxForm.dosage} onChange={(e) => setRxForm({ ...rxForm, dosage: e.target.value })} />
              <select className="rounded border bg-white p-2"
                value={rxForm.bf_af} onChange={(e) => setRxForm({ ...rxForm, bf_af: e.target.value })}>
                <option value="BF">BF (Before Food)</option>
                <option value="AF">AF (After Food)</option>
                <option value="With Food">With Food</option>
                <option value="Anytime">Anytime</option>
              </select>
              <input type="number" placeholder="Days" className="rounded border bg-white p-2"
                value={rxForm.days} onChange={(e) => setRxForm({ ...rxForm, days: Number(e.target.value) })} />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] text-slate-500">Prescribed Qty</label>
                <input type="number" step="0.5" className="w-full rounded border bg-white p-1.5"
                  value={rxForm.prescribed_qty} onChange={(e) => setRxForm({ ...rxForm, prescribed_qty: Number(e.target.value) })} />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Dispensed Qty</label>
                <input type="number" step="0.5" className="w-full rounded border bg-white p-1.5"
                  value={rxForm.dispensed_qty} onChange={(e) => setRxForm({ ...rxForm, dispensed_qty: Number(e.target.value) })} />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Confirmed</label>
                <select className="w-full rounded border bg-white p-1.5"
                  value={rxForm.confirmed} onChange={(e) => setRxForm({ ...rxForm, confirmed: e.target.value })}>
                  <option value="Yes">Yes (Deduct Stock)</option>
                  <option value="No">No (Hold)</option>
                </select>
              </div>
            </div>

            <button type="submit" className="w-full rounded bg-emerald-700 py-2 font-medium text-white hover:bg-emerald-800">
              + Add Medicine to Rx
            </button>
          </form>

          <div className="mt-4 divide-y text-sm">
            {rxItems.length === 0 && <p className="text-xs text-slate-400">No medicines added for this visit yet.</p>}
            {rxItems.map((item) => (
              <div key={item.id} className="flex items-center justify-between py-2">
                <div>
                  <p className="font-semibold">{item.medicine_name_snapshot}</p>
                  <p className="text-xs text-slate-500">
                    {item.dosage} ({item.bf_af}) • {item.days}d • Qty: {item.dispensed_qty} &times; ₹{item.unit_price_snapshot} = <strong>₹{item.charge}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => toggleConfirm(item)}
                    className={`rounded px-2 py-0.5 text-xs font-bold ${
                      item.confirmed === 'Yes' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {item.confirmed}
                  </button>
                  <button onClick={() => deleteRxItem(item.id)} className="text-xs text-red-600 hover:underline">
                    &times;
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-xl border bg-white p-5 shadow-sm">
        <h3 className="mb-3 font-semibold text-slate-800">
          Recent Consultations — {branch.toUpperCase()} (Click to Load Rx)
        </h3>
        <div className="flex flex-wrap gap-2">
          {recentVisits.map((v) => (
            <button
              key={v.visit_id}
              onClick={() => {
                setVisitForm({
                  ...v,
                  branch: v.branch || branch,
                  bp: v.bp || '', weight_kg: v.weight_kg || '', height_cm: v.height_cm || '',
                  pulse: v.pulse || '', spo2: v.spo2 || '', complaints: v.complaints || '',
                  examination: v.examination || '', naadi_siddha: v.naadi_siddha || '',
                  diagnosis: v.diagnosis || '', investigations: v.investigations || '',
                  acupuncture: v.acupuncture || '', diet_pathiyam: v.diet_pathiyam || '',
                  treatment_plan: v.treatment_plan || '', review_date: v.review_date || '',
                });
                setActiveVisitId(v.visit_id);
              }}
              className={`rounded-lg border px-3 py-1.5 text-left text-xs ${
                activeVisitId === v.visit_id ? 'border-emerald-700 bg-emerald-50 font-semibold' : 'hover:bg-slate-50'
              }`}
            >
              <div>{v.visit_id} — #{v.reg_no} {v.patients?.patient_name}</div>
              <div className="text-slate-500">{v.visit_date} • {v.diagnosis || 'No diagnosis'}</div>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}

export default function ConsultationsPage() {
  return (
    <Suspense fallback={<div className="p-6">Loading Consultation Workspace...</div>}>
      <ConsultationWorkspace />
    </Suspense>
  );
}
