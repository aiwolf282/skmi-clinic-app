'use client';

import { useEffect, useState, use, Suspense } from 'react';
import { supabase } from '@/lib/supabase';

function PrintBillContent({ params }: { params: Promise<{ bill_id: string }> }) {
  const { bill_id } = use(params);
  const billId = decodeURIComponent(bill_id);
  const [bill, setBill] = useState<any>(null);

  useEffect(() => {
    async function load() {
      const { data } = await supabase.from('bills').select('*, patients(*)').eq('bill_id', billId).single();
      if (data) setBill(data);
    }
    load();
  }, [billId]);

  if (!bill) return <div className="p-8">Loading bill...</div>;

  return (
    <div className="mx-auto max-w-2xl bg-white p-8 text-slate-900">
      <div className="mb-4 flex justify-end print:hidden">
        <button onClick={() => window.print()} className="rounded bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">
          Print Receipt
        </button>
      </div>

      <header className="border-b-2 border-emerald-900 pb-4 text-center">
        <h1 className="text-2xl font-bold text-emerald-950">SREEKUMAR MARUTHUVA ILLAM</h1>
        <p className="text-sm text-slate-600">NAGERCOIL • Cash / Payment Receipt</p>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-2 border-b pb-4 text-sm">
        <div><strong>Bill ID:</strong> {bill.bill_id}</div>
        <div className="text-right"><strong>Date:</strong> {bill.bill_date}</div>
        <div><strong>REG.NO:</strong> {bill.reg_no}</div>
        <div className="text-right"><strong>Mode:</strong> {bill.payment_mode}</div>
        <div className="col-span-2"><strong>Patient Name:</strong> {bill.patients?.patient_name}</div>
      </div>

      <table className="mt-6 w-full border-collapse border text-sm">
        <thead>
          <tr className="bg-slate-100">
            <th className="border p-2 text-left">Description</th>
            <th className="border p-2 text-right">Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border p-2">Consultation Fee</td>
            <td className="border p-2 text-right">{Number(bill.consultation_fee).toFixed(2)}</td>
          </tr>
          <tr>
            <td className="border p-2">Acupuncture Fee</td>
            <td className="border p-2 text-right">{Number(bill.acupuncture_fee).toFixed(2)}</td>
          </tr>
          <tr>
            <td className="border p-2">Other Fee</td>
            <td className="border p-2 text-right">{Number(bill.other_fee).toFixed(2)}</td>
          </tr>
          <tr>
            <td className="border p-2">Medicine Charges</td>
            <td className="border p-2 text-right">{Number(bill.medicine_charge).toFixed(2)}</td>
          </tr>
          <tr>
            <td className="border p-2">Discount</td>
            <td className="border p-2 text-right">-{Number(bill.discount).toFixed(2)}</td>
          </tr>
          <tr className="bg-slate-50 font-bold">
            <td className="border p-2">Net Bill Amount</td>
            <td className="border p-2 text-right">₹{Number(bill.net_bill).toFixed(2)}</td>
          </tr>
          <tr>
            <td className="border p-2 text-emerald-800">Amount Paid</td>
            <td className="border p-2 text-right font-semibold text-emerald-800">₹{Number(bill.received).toFixed(2)}</td>
          </tr>
          <tr>
            <td className="border p-2">Balance Outstanding</td>
            <td className="border p-2 text-right font-bold">₹{Number(bill.outstanding).toFixed(2)}</td>
          </tr>
        </tbody>
      </table>

      <footer className="mt-16 flex justify-between border-t pt-4 text-sm">
        <span>Thank You</span>
        <span className="font-semibold">Authorized Signatory</span>
      </footer>
    </div>
  );
}

export default function PrintBillPage({ params }: { params: Promise<{ bill_id: string }> }) {
  return (
    <Suspense fallback={<div className="p-8">Loading bill...</div>}>
      <PrintBillContent params={params} />
    </Suspense>
  );
}
