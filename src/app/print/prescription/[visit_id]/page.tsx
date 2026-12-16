'use client';

import { useEffect, useState, use, Suspense } from 'react';
import { supabase } from '@/lib/supabase';

function PrintPrescriptionContent({ params }: { params: Promise<{ visit_id: string }> }) {
  const { visit_id } = use(params);
  const visitId = decodeURIComponent(visit_id);
  const [visit, setVisit] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    async function load() {
      const [vRes, iRes] = await Promise.all([
        supabase.from('consultations').select('*, patients(*)').eq('visit_id', visitId).single(),
        supabase.from('prescription_items').select('*').eq('visit_id', visitId),
      ]);
      if (vRes.data) setVisit(vRes.data);
      if (iRes.data) setItems(iRes.data);
    }
    load();
  }, [visitId]);

  if (!visit) return <div className="p-8">Loading prescription...</div>;

  return (
    <div className="mx-auto max-w-3xl bg-white p-8 text-slate-900">
      <div className="mb-4 flex justify-end print:hidden">
        <button onClick={() => window.print()} className="rounded bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">
          Print Prescription
        </button>
      </div>

      <header className="border-b-2 border-emerald-900 pb-4 text-center">
        <h1 className="text-2xl font-bold text-emerald-950">SREEKUMAR MARUTHUVA ILLAM</h1>
        <p className="text-sm font-medium text-slate-600">NAGERCOIL • Siddha &amp; Acupuncture Clinic</p>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-2 border-b pb-4 text-sm">
        <div><strong>REG.NO:</strong> {visit.reg_no}</div>
        <div className="text-right"><strong>Date:</strong> {visit.visit_date}</div>
        <div><strong>Patient Name:</strong> {visit.patients?.patient_name}</div>
        <div className="text-right"><strong>Age/Gender:</strong> {visit.patients?.age_gender || '-'}</div>
        <div><strong>Diagnosis:</strong> {visit.diagnosis || '-'}</div>
        <div className="text-right"><strong>Visit ID:</strong> {visit.visit_id}</div>
      </div>

      <div className="mt-6">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-emerald-900">Rx — Medicines</h2>
        <table className="w-full border-collapse border text-sm">
          <thead>
            <tr className="bg-slate-100">
              <th className="border p-2 text-left">#</th>
              <th className="border p-2 text-left">Medicine</th>
              <th className="border p-2 text-left">Dosage</th>
              <th className="border p-2 text-left">Food</th>
              <th className="border p-2 text-left">Days</th>
              <th className="border p-2 text-left">Qty</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr key={item.id}>
                <td className="border p-2">{idx + 1}</td>
                <td className="border p-2 font-medium">{item.medicine_name_snapshot}</td>
                <td className="border p-2">{item.dosage}</td>
                <td className="border p-2">{item.bf_af}</td>
                <td className="border p-2">{item.days}</td>
                <td className="border p-2">{item.dispensed_qty || item.prescribed_qty}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 space-y-2 text-sm">
        {visit.acupuncture && <p><strong>Acupuncture:</strong> {visit.acupuncture}</p>}
        {visit.diet_pathiyam && <p><strong>Diet / Pathiyam Advice:</strong> {visit.diet_pathiyam}</p>}
        {visit.treatment_plan && <p><strong>Advice:</strong> {visit.treatment_plan}</p>}
        {visit.review_date && <p className="pt-2 font-semibold">Next Review Date: {visit.review_date}</p>}
      </div>

      <footer className="mt-16 flex justify-between border-t pt-4 text-sm">
        <span>Get Well Soon</span>
        <span className="font-semibold">Doctor Signature</span>
      </footer>
    </div>
  );
}

export default function PrintPrescriptionPage({ params }: { params: Promise<{ visit_id: string }> }) {
  return (
    <Suspense fallback={<div className="p-8">Loading prescription...</div>}>
      <PrintPrescriptionContent params={params} />
    </Suspense>
  );
}
