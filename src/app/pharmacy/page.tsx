'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';

const BRANCH_LABELS: Record<string, string> = {
  nagercoil: 'SREEKUMAR MARUTHUVA ILLAM — NAGERCOIL',
  tenkasi: 'SREEKUMAR MARUTHUVA ILLAM — TENKASI',
};

function normalizeBranch(raw: string | null): string {
  const value = (raw || 'nagercoil').trim().toLowerCase();
  return value || 'nagercoil';
}

function PharmacyContent() {
  const searchParams = useSearchParams();
  const branch = normalizeBranch(searchParams.get('branch'));
  const branchLabel =
    BRANCH_LABELS[branch] || `SREEKUMAR MARUTHUVA ILLAM — ${branch.toUpperCase()}`;
  const otherBranch = branch === 'nagercoil' ? 'tenkasi' : 'nagercoil';

  const [medicines, setMedicines] = useState<any[]>([]);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const medFormRef = useRef<HTMLFormElement | null>(null);

  const [medForm, setMedForm] = useState({
    code: '',
    medicine_name: '',
    unit: 'Nos',
    selling_price: '',
    low_stock_threshold: '10',
  });
  const [inwardForm, setInwardForm] = useState({
    inward_date: '',
    medicine_code: '',
    batch_no: '',
    expiry_date: '',
    supplier: '',
    quantity: '',
    unit_cost: '',
  });
  const [adjForm, setAdjForm] = useState({
    adj_date: '',
    medicine_code: '',
    signed_quantity: '',
    reason: '',
    batch_no: '',
  });

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    setInwardForm((prev) => (prev.inward_date ? prev : { ...prev, inward_date: today }));
    setAdjForm((prev) => (prev.adj_date ? prev : { ...prev, adj_date: today }));
  }, []);

  useEffect(() => {
    setEditingCode(null);
    setMedForm({
      code: '',
      medicine_name: '',
      unit: 'Nos',
      selling_price: '',
      low_stock_threshold: '10',
    });
    loadData(branch);
  }, [branch]);

  async function loadData(activeBranch: string) {
    const { data, error } = await supabase
      .from('medicines')
      .select('*')
      .eq('branch', activeBranch)
      .order('medicine_name');

    if (error) {
      alert(error.message);
      return;
    }
    setMedicines(data ?? []);
  }

  function startEditMedicine(med: any) {
    setEditingCode(med.code);
    setMedForm({
      code: med.code ?? '',
      medicine_name: med.medicine_name ?? '',
      unit: med.unit ?? 'Nos',
      selling_price:
        med.selling_price !== undefined && med.selling_price !== null
          ? String(med.selling_price)
          : '',
      low_stock_threshold:
        med.low_stock_threshold !== undefined && med.low_stock_threshold !== null
          ? String(med.low_stock_threshold)
          : '10',
    });
    medFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function cancelEditMedicine() {
    setEditingCode(null);
    setMedForm({
      code: '',
      medicine_name: '',
      unit: 'Nos',
      selling_price: '',
      low_stock_threshold: '10',
    });
  }

  async function addMedicine(e: React.FormEvent) {
    e.preventDefault();
    const code = (editingCode ?? medForm.code).trim().toUpperCase();

    const { error } = await supabase.from('medicines').upsert(
      [
        {
          branch,
          code,
          medicine_name: medForm.medicine_name.trim(),
          unit: medForm.unit.trim() || 'Nos',
          selling_price: Number(medForm.selling_price || 0),
          low_stock_threshold: Number(medForm.low_stock_threshold || 10),
        },
      ],
      { onConflict: 'branch,code' }
    );

    if (error) alert(error.message);
    else {
      setEditingCode(null);
      setMedForm({
        code: '',
        medicine_name: '',
        unit: 'Nos',
        selling_price: '',
        low_stock_threshold: '10',
      });
      loadData(branch);
    }
  }

  async function addStockInward(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from('stock_inward').insert([
      {
        ...inwardForm,
        branch,
        expiry_date: inwardForm.expiry_date || null,
        quantity: Number(inwardForm.quantity),
        unit_cost: Number(inwardForm.unit_cost || 0),
      },
    ]);

    if (error) alert(error.message);
    else {
      setInwardForm({
        inward_date: new Date().toISOString().split('T')[0],
        medicine_code: '',
        batch_no: '',
        expiry_date: '',
        supplier: '',
        quantity: '',
        unit_cost: '',
      });
      loadData(branch);
    }
  }

  async function addStockAdjustment(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from('stock_adjustments').insert([
      {
        ...adjForm,
        branch,
        signed_quantity: Number(adjForm.signed_quantity),
      },
    ]);

    if (error) alert(error.message);
    else {
      setAdjForm({
        adj_date: new Date().toISOString().split('T')[0],
        medicine_code: '',
        signed_quantity: '',
        reason: '',
        batch_no: '',
      });
      loadData(branch);
    }
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white px-5 py-3 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Active Branch
          </p>
          <p className="text-sm font-bold text-emerald-950">{branchLabel}</p>
        </div>
        <Link
          href={`/pharmacy?branch=${otherBranch}`}
          className="rounded-lg border border-emerald-700 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-700 hover:text-white"
        >
          ← Switch to {otherBranch.charAt(0).toUpperCase() + otherBranch.slice(1)}
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          ref={medFormRef}
          onSubmit={addMedicine}
          className="space-y-3 rounded-xl border bg-white p-5 text-sm shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-emerald-950">
              {editingCode ? `1. Edit Medicine (${editingCode})` : '1. Add / Update Medicine Master'}
            </h2>
            {editingCode && (
              <button
                type="button"
                onClick={cancelEditMedicine}
                className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              disabled={Boolean(editingCode)}
              placeholder="Code (e.g. MED01)"
              className="rounded border p-2 disabled:bg-slate-100 disabled:text-slate-500"
              value={medForm.code}
              onChange={(e) => setMedForm({ ...medForm, code: e.target.value })}
            />
            <input
              required
              placeholder="Unit (Tab, Bottle, gm)"
              className="rounded border p-2"
              value={medForm.unit}
              onChange={(e) => setMedForm({ ...medForm, unit: e.target.value })}
            />
          </div>
          <input
            required
            placeholder="Medicine Name"
            className="w-full rounded border p-2"
            value={medForm.medicine_name}
            onChange={(e) => setMedForm({ ...medForm, medicine_name: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              type="number"
              step="0.01"
              placeholder="Selling Price (₹)"
              className="rounded border p-2"
              value={medForm.selling_price}
              onChange={(e) => setMedForm({ ...medForm, selling_price: e.target.value })}
            />
            <input
              type="number"
              placeholder="Low Stock Alert"
              className="rounded border p-2"
              value={medForm.low_stock_threshold}
              onChange={(e) => setMedForm({ ...medForm, low_stock_threshold: e.target.value })}
            />
          </div>
          <button
            type="submit"
            className="w-full rounded bg-emerald-700 py-2 font-medium text-white hover:bg-emerald-800"
          >
            {editingCode ? 'Update Medicine' : 'Save Medicine'}
          </button>
        </form>

        <form onSubmit={addStockInward} className="space-y-3 rounded-xl border bg-white p-5 text-sm shadow-sm">
          <h2 className="text-base font-bold text-emerald-950">2. Stock Inward (Purchase)</h2>
          <select
            required
            className="w-full rounded border bg-white p-2"
            value={inwardForm.medicine_code}
            onChange={(e) => setInwardForm({ ...inwardForm, medicine_code: e.target.value })}
          >
            <option value="">-- Select Medicine --</option>
            {medicines.map((m) => (
              <option key={m.code} value={m.code}>
                {m.medicine_name} ({m.code})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="Batch No"
              className="rounded border p-2"
              value={inwardForm.batch_no}
              onChange={(e) => setInwardForm({ ...inwardForm, batch_no: e.target.value })}
            />
            <input
              type="date"
              title="Expiry Date"
              className="rounded border p-2"
              value={inwardForm.expiry_date}
              onChange={(e) => setInwardForm({ ...inwardForm, expiry_date: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              required
              type="number"
              step="0.01"
              placeholder="Qty +"
              className="rounded border p-2"
              value={inwardForm.quantity}
              onChange={(e) => setInwardForm({ ...inwardForm, quantity: e.target.value })}
            />
            <input
              type="number"
              step="0.01"
              placeholder="Unit Cost"
              className="rounded border p-2"
              value={inwardForm.unit_cost}
              onChange={(e) => setInwardForm({ ...inwardForm, unit_cost: e.target.value })}
            />
            <input
              placeholder="Supplier"
              className="rounded border p-2"
              value={inwardForm.supplier}
              onChange={(e) => setInwardForm({ ...inwardForm, supplier: e.target.value })}
            />
          </div>
          <button type="submit" className="w-full rounded bg-slate-800 py-2 font-medium text-white hover:bg-slate-900">
            Add Stock Inward
          </button>
        </form>

        <form onSubmit={addStockAdjustment} className="space-y-3 rounded-xl border bg-white p-5 text-sm shadow-sm">
          <h2 className="text-base font-bold text-emerald-950">3. Stock Adjustment (+/-)</h2>
          <select
            required
            className="w-full rounded border bg-white p-2"
            value={adjForm.medicine_code}
            onChange={(e) => setAdjForm({ ...adjForm, medicine_code: e.target.value })}
          >
            <option value="">-- Select Medicine --</option>
            {medicines.map((m) => (
              <option key={m.code} value={m.code}>
                {m.medicine_name} ({m.code})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              type="number"
              step="0.01"
              placeholder="Signed Qty (-5 or +10)"
              className="rounded border p-2"
              value={adjForm.signed_quantity}
              onChange={(e) => setAdjForm({ ...adjForm, signed_quantity: e.target.value })}
            />
            <input
              placeholder="Batch No"
              className="rounded border p-2"
              value={adjForm.batch_no}
              onChange={(e) => setAdjForm({ ...adjForm, batch_no: e.target.value })}
            />
          </div>
          <input
            required
            placeholder="Reason (Expired, Damaged, Opening Stock...)"
            className="w-full rounded border p-2"
            value={adjForm.reason}
            onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}
          />
          <button type="submit" className="w-full rounded bg-amber-700 py-2 font-medium text-white hover:bg-amber-800">
            Record Adjustment
          </button>
        </form>
      </div>

      <section className="rounded-xl border bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-lg font-bold text-emerald-950">
          Live Medicine Inventory ({medicines.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2">Code</th>
                <th>Medicine Name</th>
                <th>Unit</th>
                <th>Selling Price</th>
                <th>Threshold</th>
                <th>Live Balance</th>
                <th>Alert</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {medicines.map((m) => (
                <tr key={`${m.branch}-${m.code}`} className={editingCode === m.code ? 'bg-emerald-50/60' : undefined}>
                  <td className="py-2 font-mono font-semibold">{m.code}</td>
                  <td className="font-medium">{m.medicine_name}</td>
                  <td>{m.unit}</td>
                  <td>₹{m.selling_price}</td>
                  <td>{m.low_stock_threshold}</td>
                  <td className="font-bold">{m.balance}</td>
                  <td>
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-bold ${
                        m.alert_status === 'OK'
                          ? 'bg-emerald-100 text-emerald-800'
                          : m.alert_status === 'LOW'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {m.alert_status}
                    </span>
                  </td>
                  <td className="text-right">
                    <button
                      type="button"
                      onClick={() => startEditMedicine(m)}
                      className="rounded border border-emerald-700 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-700 hover:text-white"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

export default function PharmacyPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-7xl p-6 text-sm text-slate-500">Loading pharmacy...</main>}>
      <PharmacyContent />
    </Suspense>
  );
}
