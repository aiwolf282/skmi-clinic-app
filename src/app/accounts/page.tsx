'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';

interface LedgerRow {
  id: string;
  branch?: string | null;
  income_date?: string | null;
  expense_date?: string | null;
  payment_date?: string | null;
  category?: string | null;
  reference?: string | null;
  description?: string | null;
  notes?: string | null;
  payment_mode?: string | null;
  amount?: number | string | null;
  created_at?: string | null;
}

const BRANCH_LABELS: Record<string, string> = {
  nagercoil: 'SREEKUMAR MARUTHUVA ILLAM — NAGERCOIL',
  tenkasi: 'SREEKUMAR MARUTHUVA ILLAM — TENKASI',
};

function normalizeBranch(raw: string | null): string {
  const value = (raw || 'nagercoil').trim().toLowerCase();
  return value || 'nagercoil';
}

function getTodayIsoDate(): string {
  return new Date().toISOString().split('T')[0];
}

function AccountsContent({ branch }: { branch: string }) {
  const branchLabel =
    BRANCH_LABELS[branch] || `SREEKUMAR MARUTHUVA ILLAM — ${branch.toUpperCase()}`;
  const otherBranch = branch === 'nagercoil' ? 'tenkasi' : 'nagercoil';

  const [incomes, setIncomes] = useState<LedgerRow[]>([]);
  const [expenses, setExpenses] = useState<LedgerRow[]>([]);
  const [payments, setPayments] = useState<LedgerRow[]>([]);
  const [loading, setLoading] = useState(false);

  const [incomeForm, setIncomeForm] = useState(() => ({
    income_date: getTodayIsoDate(),
    category: 'Consultation',
    reference: '',
    amount: '',
    payment_mode: 'Cash',
  }));

  const [expenseForm, setExpenseForm] = useState(() => ({
    expense_date: getTodayIsoDate(),
    category: 'Supplies',
    description: '',
    amount: '',
    payment_mode: 'Cash',
  }));

  async function loadLedger(activeBranch: string, isCancelled?: () => boolean) {
    setLoading(true);
    try {
      const [incRes, expRes, payRes] = await Promise.all([
        supabase
          .from('daily_income')
          .select('*')
          .eq('branch', activeBranch)
          .order('income_date', { ascending: false }),
        supabase
          .from('daily_expenses')
          .select('*')
          .eq('branch', activeBranch)
          .order('expense_date', { ascending: false }),
        supabase
          .from('bill_payments')
          .select('*')
          .eq('branch', activeBranch)
          .order('created_at', { ascending: false }),
      ]);

      if (incRes.error) throw incRes.error;
      if (expRes.error) throw expRes.error;
      if (payRes.error) throw payRes.error;

      if (isCancelled?.()) return;
      setIncomes((incRes.data as LedgerRow[] | null) ?? []);
      setExpenses((expRes.data as LedgerRow[] | null) ?? []);
      setPayments((payRes.data as LedgerRow[] | null) ?? []);
    } catch (err: unknown) {
      if (isCancelled?.()) return;
      const message = err instanceof Error ? err.message : 'Failed to load accounts data';
      alert(message);
    } finally {
      if (!isCancelled?.()) setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    void loadLedger(branch, () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [branch]);

  async function handleAddIncome(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const { error } = await supabase.from('daily_income').insert([
      {
        branch,
        income_date: incomeForm.income_date,
        category: incomeForm.category.trim(),
        reference: incomeForm.reference.trim(),
        amount: Number(incomeForm.amount || 0),
        payment_mode: incomeForm.payment_mode,
      },
    ]);

    if (error) {
      alert(error.message);
      return;
    }

    setIncomeForm({
      income_date: getTodayIsoDate(),
      category: 'Consultation',
      reference: '',
      amount: '',
      payment_mode: 'Cash',
    });
    await loadLedger(branch);
  }

  async function handleAddExpense(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const { error } = await supabase.from('daily_expenses').insert([
      {
        branch,
        expense_date: expenseForm.expense_date,
        category: expenseForm.category.trim(),
        description: expenseForm.description.trim(),
        amount: Number(expenseForm.amount || 0),
        payment_mode: expenseForm.payment_mode,
      },
    ]);

    if (error) {
      alert(error.message);
      return;
    }

    setExpenseForm({
      expense_date: getTodayIsoDate(),
      category: 'Supplies',
      description: '',
      amount: '',
      payment_mode: 'Cash',
    });
    await loadLedger(branch);
  }

  const totals = useMemo(() => {
    const manualIncome = incomes.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const billPaymentsTotal = payments.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const expenseTotal = expenses.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const totalInflow = manualIncome + billPaymentsTotal;
    return {
      manualIncome,
      billPaymentsTotal,
      totalInflow,
      expenseTotal,
      netCashflow: totalInflow - expenseTotal,
    };
  }, [incomes, payments, expenses]);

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
          href={`/accounts?branch=${otherBranch}`}
          className="rounded-lg border border-emerald-700 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-700 hover:text-white"
        >
          ← Switch to {otherBranch.charAt(0).toUpperCase() + otherBranch.slice(1)}
        </Link>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Manual Income</p>
          <p className="mt-1 text-xl font-bold text-emerald-800">
            ₹{totals.manualIncome.toFixed(2)}
          </p>
        </div>
        <div className="rounded-xl border bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Bill Payments</p>
          <p className="mt-1 text-xl font-bold text-emerald-700">
            ₹{totals.billPaymentsTotal.toFixed(2)}
          </p>
        </div>
        <div className="rounded-xl border bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Expenses</p>
          <p className="mt-1 text-xl font-bold text-red-700">
            ₹{totals.expenseTotal.toFixed(2)}
          </p>
        </div>
        <div className="rounded-xl border bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Net Cashflow</p>
          <p
            className={`mt-1 text-xl font-bold ${
              totals.netCashflow >= 0 ? 'text-emerald-950' : 'text-red-800'
            }`}
          >
            ₹{totals.netCashflow.toFixed(2)}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleAddIncome}
          className="space-y-3 rounded-xl border bg-white p-5 text-sm shadow-sm"
        >
          <h2 className="text-base font-bold text-emerald-950">Add Daily Income</h2>
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              type="date"
              className="rounded border p-2"
              value={incomeForm.income_date}
              onChange={(e) => setIncomeForm({ ...incomeForm, income_date: e.target.value })}
            />
            <input
              required
              placeholder="Category"
              className="rounded border p-2"
              value={incomeForm.category}
              onChange={(e) => setIncomeForm({ ...incomeForm, category: e.target.value })}
            />
          </div>
          <input
            placeholder="Reference"
            className="w-full rounded border p-2"
            value={incomeForm.reference}
            onChange={(e) => setIncomeForm({ ...incomeForm, reference: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              type="number"
              step="0.01"
              placeholder="Amount (₹)"
              className="rounded border p-2"
              value={incomeForm.amount}
              onChange={(e) => setIncomeForm({ ...incomeForm, amount: e.target.value })}
            />
            <select
              className="rounded border bg-white p-2"
              value={incomeForm.payment_mode}
              onChange={(e) => setIncomeForm({ ...incomeForm, payment_mode: e.target.value })}
            >
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Card">Card</option>
              <option value="Bank">Bank</option>
            </select>
          </div>
          <button
            type="submit"
            className="w-full rounded bg-emerald-700 py-2 font-medium text-white hover:bg-emerald-800"
          >
            Save Income
          </button>
        </form>

        <form
          onSubmit={handleAddExpense}
          className="space-y-3 rounded-xl border bg-white p-5 text-sm shadow-sm"
        >
          <h2 className="text-base font-bold text-emerald-950">Add Daily Expense</h2>
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              type="date"
              className="rounded border p-2"
              value={expenseForm.expense_date}
              onChange={(e) => setExpenseForm({ ...expenseForm, expense_date: e.target.value })}
            />
            <input
              required
              placeholder="Category"
              className="rounded border p-2"
              value={expenseForm.category}
              onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
            />
          </div>
          <input
            placeholder="Description"
            className="w-full rounded border p-2"
            value={expenseForm.description}
            onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              type="number"
              step="0.01"
              placeholder="Amount (₹)"
              className="rounded border p-2"
              value={expenseForm.amount}
              onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
            />
            <select
              className="rounded border bg-white p-2"
              value={expenseForm.payment_mode}
              onChange={(e) => setExpenseForm({ ...expenseForm, payment_mode: e.target.value })}
            >
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Card">Card</option>
              <option value="Bank">Bank</option>
            </select>
          </div>
          <button
            type="submit"
            className="w-full rounded bg-red-700 py-2 font-medium text-white hover:bg-red-800"
          >
            Save Expense
          </button>
        </form>
      </div>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-base font-bold text-emerald-950">
            Income Entries ({incomes.length})
          </h3>
          {loading ? (
            <p className="text-sm text-slate-500">Loading...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2">Date</th>
                    <th>Category</th>
                    <th>Mode</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {incomes.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2">{row.income_date}</td>
                      <td>{row.category}</td>
                      <td>{row.payment_mode}</td>
                      <td className="text-right font-semibold text-emerald-800">
                        ₹{Number(row.amount || 0).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-base font-bold text-emerald-950">
            Expense Entries ({expenses.length})
          </h3>
          {loading ? (
            <p className="text-sm text-slate-500">Loading...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2">Date</th>
                    <th>Category</th>
                    <th>Mode</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {expenses.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2">{row.expense_date}</td>
                      <td>{row.category}</td>
                      <td>{row.payment_mode}</td>
                      <td className="text-right font-semibold text-red-700">
                        ₹{Number(row.amount || 0).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

function AccountsBranchWrapper() {
  const searchParams = useSearchParams();
  const branch = normalizeBranch(searchParams.get('branch'));
  return <AccountsContent key={branch} branch={branch} />;
}

export default function AccountsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-7xl p-6 text-sm text-slate-500">
          Loading accounts...
        </main>
      }
    >
      <AccountsBranchWrapper />
    </Suspense>
  );
}