'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function AccountsPage() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [summary, setSummary] = useState({ bill_receipts: 0, other_income: 0, expenses: 0, net_cash_flow: 0 });
  const [incomes, setIncomes] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);

  const [incForm, setIncForm] = useState({ income_date: '', category: '', reference: '', payment_mode: 'Cash', amount: '' });
  const [expForm, setExpForm] = useState({ expense_date: '', category: '', description: '', payment_mode: 'Cash', amount: '' });

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    const firstOfMonth = today.slice(0, 8) + '01';
    setStartDate(firstOfMonth);
    setEndDate(today);
    setIncForm((prev) => ({ ...prev, income_date: today }));
    setExpForm((prev) => ({ ...prev, expense_date: today }));
  }, []);

  useEffect(() => {
    if (startDate && endDate) loadAccounts();
  }, [startDate, endDate]);

  async function loadAccounts() {
    const [sumRes, incRes, expRes] = await Promise.all([
      supabase.rpc('get_accounts_summary', { p_start: startDate, p_end: endDate }),
      supabase.from('daily_income').select('*').gte('income_date', startDate).lte('income_date', endDate).order('income_date', { ascending: false }),
      supabase.from('daily_expenses').select('*').gte('expense_date', startDate).lte('expense_date', endDate).order('expense_date', { ascending: false }),
    ]);
    if (sumRes.data && sumRes.data[0]) setSummary(sumRes.data[0]);
    if (incRes.data) setIncomes(incRes.data);
    if (expRes.data) setExpenses(expRes.data);
  }

  async function addIncome(e: React.FormEvent) {
    e.preventDefault();
    const today = new Date().toISOString().split('T')[0];
    const { error } = await supabase.from('daily_income').insert([
      { ...incForm, income_date: incForm.income_date || today, amount: Number(incForm.amount) },
    ]);
    if (error) alert(error.message);
    else {
      setIncForm({ income_date: today, category: '', reference: '', payment_mode: 'Cash', amount: '' });
      loadAccounts();
    }
  }

  async function addExpense(e: React.FormEvent) {
    e.preventDefault();
    const today = new Date().toISOString().split('T')[0];
    const { error } = await supabase.from('daily_expenses').insert([
      { ...expForm, expense_date: expForm.expense_date || today, amount: Number(expForm.amount) },
    ]);
    if (error) alert(error.message);
    else {
      setExpForm({ expense_date: today, category: '', description: '', payment_mode: 'Cash', amount: '' });
      loadAccounts();
    }
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-6">
      <section className="rounded-xl border bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-xl font-bold text-emerald-950">Accounts &amp; Cash Flow Summary</h1>
          <div className="flex items-center gap-2 text-sm">
            <input type="date" className="rounded border p-1.5" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <span>to</span>
            <input type="date" className="rounded border p-1.5" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="rounded-lg border bg-emerald-50 p-4">
            <div className="text-xs font-medium text-emerald-800">Bill Receipts</div>
            <div className="mt-1 text-2xl font-bold text-emerald-950">₹{Number(summary.bill_receipts).toFixed(2)}</div>
          </div>
          <div className="rounded-lg border bg-sky-50 p-4">
            <div className="text-xs font-medium text-sky-800">Other Income (Non-Bill)</div>
            <div className="mt-1 text-2xl font-bold text-sky-950">₹{Number(summary.other_income).toFixed(2)}</div>
          </div>
          <div className="rounded-lg border bg-rose-50 p-4">
            <div className="text-xs font-medium text-rose-800">Daily Expenses</div>
            <div className="mt-1 text-2xl font-bold text-rose-950">₹{Number(summary.expenses).toFixed(2)}</div>
          </div>
          <div className="rounded-lg border bg-slate-900 p-4 text-white">
            <div className="text-xs font-medium text-slate-300">Net Cash Flow</div>
            <div className="mt-1 text-2xl font-bold">₹{Number(summary.net_cash_flow).toFixed(2)}</div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-white p-5 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-emerald-950">Daily Income (Non-Bill Only)</h2>
          <form onSubmit={addIncome} className="grid grid-cols-2 gap-2 text-sm">
            <input type="date" className="rounded border p-2" value={incForm.income_date} onChange={(e) => setIncForm({ ...incForm, income_date: e.target.value })} />
            <input required placeholder="Category (e.g. Herb Sale)" className="rounded border p-2" value={incForm.category} onChange={(e) => setIncForm({ ...incForm, category: e.target.value })} />
            <input placeholder="Reference" className="rounded border p-2" value={incForm.reference} onChange={(e) => setIncForm({ ...incForm, reference: e.target.value })} />
            <input required type="number" step="0.01" placeholder="Amount (₹)" className="rounded border p-2" value={incForm.amount} onChange={(e) => setIncForm({ ...incForm, amount: e.target.value })} />
            <button type="submit" className="col-span-2 rounded bg-emerald-700 py-2 font-medium text-white hover:bg-emerald-800">
              + Add Income
            </button>
          </form>
          <div className="divide-y text-sm">
            {incomes.map((i) => (
              <div key={i.id} className="flex justify-between py-2">
                <div>
                  <span className="font-medium">{i.category}</span>
                  <span className="ml-2 text-xs text-slate-500">{i.income_date} • {i.reference}</span>
                </div>
                <span className="font-semibold text-emerald-700">+₹{i.amount}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border bg-white p-5 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-emerald-950">Daily Expenses</h2>
          <form onSubmit={addExpense} className="grid grid-cols-2 gap-2 text-sm">
            <input type="date" className="rounded border p-2" value={expForm.expense_date} onChange={(e) => setExpForm({ ...expForm, expense_date: e.target.value })} />
            <input required placeholder="Category (e.g. Salary, EB, Rent)" className="rounded border p-2" value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} />
            <input placeholder="Description" className="rounded border p-2" value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} />
            <input required type="number" step="0.01" placeholder="Amount (₹)" className="rounded border p-2" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} />
            <button type="submit" className="col-span-2 rounded bg-rose-700 py-2 font-medium text-white hover:bg-rose-800">
              + Add Expense
            </button>
          </form>
          <div className="divide-y text-sm">
            {expenses.map((ex) => (
              <div key={ex.id} className="flex justify-between py-2">
                <div>
                  <span className="font-medium">{ex.category}</span>
                  <span className="ml-2 text-xs text-slate-500">{ex.expense_date} • {ex.description}</span>
                </div>
                <span className="font-semibold text-rose-700">-₹{ex.amount}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
