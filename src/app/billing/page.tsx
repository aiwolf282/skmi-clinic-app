'use client';

import { useEffect, useState, Suspense, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

function BillingWorkspace() {
  const searchParams = useSearchParams();
  const qVisit = searchParams.get('visit_id') || '';
  const qReg = searchParams.get('reg_no') || '';
  const branchParam = searchParams.get('branch')?.toLowerCase();
  const branch: 'nagercoil' | 'tenkasi' =
    branchParam === 'tenkasi' ? 'tenkasi' : 'nagercoil';

  const [bills, setBills] = useState<any[]>([]);
  const [billForm, setBillForm] = useState({
    bill_id: `BILL-${Date.now().toString().slice(-6)}`,
    branch,
    visit_id: qVisit,
    reg_no: qReg,
    bill_date: new Date().toISOString().split('T')[0],
    consultation_fee: 0,
    acupuncture_fee: 0,
    other_fee: 0,
    medicine_charge: 0,
    discount: 0,
    received: 0,
    payment_mode: 'Cash',
  });

  const loadBills = useCallback(async () => {
    const { data } = await supabase
      .from('bills')
      .select('*')
      .eq('branch', branch)
      .order('created_at', { ascending: false })
      .limit(30);

    if (!data) return;

    const { data: branchPatients } = await supabase
      .from('patients')
      .select('reg_no, patient_name')
      .eq('branch', branch);

    const nameMap = new Map<string, string>();
    (branchPatients || []).forEach((p: any) => {
      nameMap.set(String(p.reg_no), p.patient_name || '');
    });

    setBills(
      data.map((b: any) => ({
        ...b,
        patients: { patient_name: nameMap.get(String(b.reg_no)) || null },
      }))
    );
  }, [branch]);

  const pullMedicineCharge = useCallback(
    async (visitId: string) => {
      if (!visitId) return;
      const { data } = await supabase
        .from('prescription_items')
        .select('charge')
        .eq('visit_id', visitId)
        .eq('branch', branch)
        .eq('confirmed', 'Yes');
      const total = (data || []).reduce((acc, r) => acc + Number(r.charge || 0), 0);
      setBillForm((prev) => ({ ...prev, medicine_charge: total }));
    },
    [branch]
  );

  useEffect(() => {
    setBillForm((prev) => ({
      ...prev,
      branch,
      visit_id: qVisit || prev.visit_id,
      reg_no: qReg || prev.reg_no,
    }));
    loadBills();
    if (qVisit) pullMedicineCharge(qVisit);
  }, [branch, qVisit, qReg, loadBills, pullMedicineCharge]);

  async function saveBill(e: React.FormEvent) {
    e.preventDefault();
    const activeBranch = billForm.branch || branch;
    const { error } = await supabase.from('bills').upsert([
      {
        ...billForm,
        branch: activeBranch,
        reg_no: billForm.reg_no.trim(),
        visit_id: billForm.visit_id.trim() || null,
        consultation_fee: Number(billForm.consultation_fee),
        acupuncture_fee: Number(billForm.acupuncture_fee),
        other_fee: Number(billForm.other_fee),
        medicine_charge: Number(billForm.medicine_charge),
        discount: Number(billForm.discount),
        received: Number(billForm.received),
      },
    ]);
    if (error) alert(error.message);
    else {
      loadBills();
      alert(`Bill ${billForm.bill_id} (${activeBranch.toUpperCase()}) saved!`);
    }
  }

  async function recordLaterPayment(bill: any) {
    const amtStr = prompt(`Enter additional payment amount for ${bill.bill_id} (Outstanding: ₹${bill.outstanding}):`);
    if (!amtStr) return;
    const amt = Number(amtStr);
    if (isNaN(amt) || amt <= 0) return alert('Invalid amount');

    const activeBranch = bill.branch || branch;
    const { error: payErr } = await supabase.from('bill_payments').insert([
      {
        branch: activeBranch,
        bill_id: bill.bill_id,
        amount: amt,
        payment_mode: 'Cash',
        notes: 'Follow-up receipt',
      },
    ]);
    if (payErr) return alert(payErr.message);

    await supabase
      .from('bills')
      .update({ received: Number(bill.received) + amt })
      .eq('bill_id', bill.bill_id)
      .eq('branch', activeBranch);

    loadBills();
  }

  const netBill =
    Number(billForm.consultation_fee) +
    Number(billForm.acupuncture_fee) +
    Number(billForm.other_fee) +
    Number(billForm.medicine_charge) -
    Number(billForm.discount);

  const outstanding = netBill - Number(billForm.received);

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
        <section className="rounded-xl border bg-white p-5 shadow-sm lg:col-span-5">
          <h2 className="mb-4 text-lg font-bold text-emerald-950">Generate Visit Bill</h2>
          <form onSubmit={saveBill} className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-slate-500">Bill ID</label>
                <input required className="w-full rounded border p-2 font-semibold"
                  value={billForm.bill_id} onChange={(e) => setBillForm({ ...billForm, bill_id: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-slate-500">REG.NO *</label>
                <input required className="w-full rounded border p-2 font-semibold"
                  value={billForm.reg_no} onChange={(e) => setBillForm({ ...billForm, reg_no: e.target.value })} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-slate-500">Visit ID (Optional)</label>
                <div className="flex gap-1">
                  <input className="w-full rounded border p-2"
                    value={billForm.visit_id} onChange={(e) => setBillForm({ ...billForm, visit_id: e.target.value })} />
                  <button type="button" onClick={() => pullMedicineCharge(billForm.visit_id)}
                    className="rounded border px-2 text-xs hover:bg-slate-100" title="Pull confirmed Rx charges">
                    Sync Rx
                  </button>
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-500">Bill Date</label>
                <input type="date" className="w-full rounded border p-2"
                  value={billForm.bill_date} onChange={(e) => setBillForm({ ...billForm, bill_date: e.target.value })} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-slate-500">Consultation Fee (₹)</label>
                <input type="number" className="w-full rounded border p-2"
                  value={billForm.consultation_fee} onChange={(e) => setBillForm({ ...billForm, consultation_fee: Number(e.target.value) })} />
              </div>
              <div>
                <label className="text-xs text-slate-500">Acupuncture Fee (₹)</label>
                <input type="number" className="w-full rounded border p-2"
                  value={billForm.acupuncture_fee} onChange={(e) => setBillForm({ ...billForm, acupuncture_fee: Number(e.target.value) })} />
              </div>
              <div>
                <label className="text-xs text-slate-500">Other Fee (₹)</label>
                <input type="number" className="w-full rounded border p-2"
                  value={billForm.other_fee} onChange={(e) => setBillForm({ ...billForm, other_fee: Number(e.target.value) })} />
              </div>
              <div>
                <label className="text-xs text-slate-500">Medicine Charge (₹)</label>
                <input type="number" step="0.01" className="w-full rounded border bg-emerald-50 p-2 font-semibold"
                  value={billForm.medicine_charge} onChange={(e) => setBillForm({ ...billForm, medicine_charge: Number(e.target.value) })} />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-xs text-slate-500">Discount (₹)</label>
                <input type="number" className="w-full rounded border p-2"
                  value={billForm.discount} onChange={(e) => setBillForm({ ...billForm, discount: Number(e.target.value) })} />
              </div>
              <div>
                <label className="text-xs text-slate-500">Received Now (₹)</label>
                <input type="number" step="0.01" className="w-full rounded border p-2 font-bold"
                  value={billForm.received} onChange={(e) => setBillForm({ ...billForm, received: Number(e.target.value) })} />
              </div>
              <div>
                <label className="text-xs text-slate-500">Mode</label>
                <select className="w-full rounded border bg-white p-2"
                  value={billForm.payment_mode} onChange={(e) => setBillForm({ ...billForm, payment_mode: e.target.value })}>
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Card">Card</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>
            </div>

            <div className="flex justify-between rounded-lg bg-slate-100 p-3 font-semibold">
              <span>Net Bill: ₹{netBill.toFixed(2)}</span>
              <span className={outstanding > 0 ? 'text-red-600' : 'text-emerald-700'}>
                Balance: ₹{outstanding.toFixed(2)}
              </span>
            </div>

            <button type="submit" className="w-full rounded-lg bg-emerald-700 py-2.5 font-semibold text-white hover:bg-emerald-800">
              Save Bill
            </button>
          </form>
        </section>

        <section className="rounded-xl border bg-white p-5 shadow-sm lg:col-span-7">
          <h2 className="mb-4 text-lg font-bold text-emerald-950">
            Recent Bills — {branch.toUpperCase()}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2">Bill ID</th>
                  <th>Patient</th>
                  <th>Date</th>
                  <th>Net</th>
                  <th>Paid</th>
                  <th>Due</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {bills.map((b) => (
                  <tr key={b.bill_id}>
                    <td className="py-2.5 font-semibold">{b.bill_id}</td>
                    <td>#{b.reg_no} {b.patients?.patient_name}</td>
                    <td>{b.bill_date}</td>
                    <td>₹{b.net_bill}</td>
                    <td className="text-emerald-700">₹{b.received}</td>
                    <td className={Number(b.outstanding) > 0 ? 'font-bold text-red-600' : ''}>₹{b.outstanding}</td>
                    <td className="space-x-2">
                      <Link
                        href={`/print/bill/${encodeURIComponent(b.bill_id)}?branch=${encodeURIComponent(b.branch || branch)}`}
                        className="text-emerald-700 underline"
                      >
                        Print
                      </Link>
                      {Number(b.outstanding) > 0 && (
                        <button onClick={() => recordLaterPayment(b)} className="text-xs font-semibold text-amber-700 underline">
                          + Pay
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<div className="p-6">Loading Billing...</div>}>
      <BillingWorkspace />
    </Suspense>
  );
}
