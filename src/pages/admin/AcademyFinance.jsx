import React, { useState, useMemo } from 'react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../utils/helpers';
import { Lock, TrendingUp, TrendingDown, DollarSign, Plus, Trash2, X } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import toast from 'react-hot-toast';

const INCOME_CATEGORIES = ['Fee Collection', 'Donation', 'Grant', 'Other'];
const EXPENSE_CATEGORIES = ['Salaries', 'Rent', 'Utilities', 'Books & Materials', 'Maintenance', 'Events', 'Other'];
const PAYMENT_METHODS = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'DD'];

export default function AcademyFinance() {
  const { income, expenses, addIncome, addExpense, deleteIncome, deleteExpense } = useApp();
  const [activeTab, setActiveTab] = useState('income');
  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [incomeForm, setIncomeForm] = useState({
    date: new Date().toISOString().split('T')[0],
    category: 'Fee Collection', amount: '', paymentMethod: 'Cash',
    source: '', description: '', referenceNo: '', remarks: '',
  });
  const [expenseForm, setExpenseForm] = useState({
    date: new Date().toISOString().split('T')[0],
    category: 'Salaries', amount: '', paymentMethod: 'Cash',
    vendor: '', description: '', referenceNo: '', remarks: '',
  });

  const totalIncome = useMemo(() => (income || []).reduce((acc, i) => acc + i.amount, 0), [income]);
  const totalExpenses = useMemo(() => (expenses || []).reduce((acc, e) => acc + e.amount, 0), [expenses]);
  const netProfit = totalIncome - totalExpenses;

  const barData = useMemo(() => {
    const months = {};
    const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    [...(income || [])].forEach(item => {
      const d = new Date(item.date);
      const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
      if (!months[key]) months[key] = { name: `${monthNames[d.getMonth()]} ${d.getFullYear()}`, income: 0, expense: 0, _key: key };
      months[key].income += item.amount;
    });
    [...(expenses || [])].forEach(item => {
      const d = new Date(item.date);
      const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
      if (!months[key]) months[key] = { name: `${monthNames[d.getMonth()]} ${d.getFullYear()}`, income: 0, expense: 0, _key: key };
      months[key].expense += item.amount;
    });
    return Object.values(months).sort((a,b) => a._key.localeCompare(b._key)).slice(-6);
  }, [income, expenses]);

  const handleAddIncome = async (e) => {
    e.preventDefault();
    if (!incomeForm.amount || isNaN(incomeForm.amount)) { toast.error('Enter a valid amount'); return; }
    setSubmitting(true);
    try {
      await addIncome({ ...incomeForm, amount: parseFloat(incomeForm.amount) });
      toast.success('Income record added');
      setShowIncomeModal(false);
      setIncomeForm({ date: new Date().toISOString().split('T')[0], category: 'Fee Collection', amount: '', paymentMethod: 'Cash', source: '', description: '', referenceNo: '', remarks: '' });
    } catch (err) { toast.error(err?.response?.data?.message || 'Failed to add income'); }
    finally { setSubmitting(false); }
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    if (!expenseForm.amount || isNaN(expenseForm.amount)) { toast.error('Enter a valid amount'); return; }
    setSubmitting(true);
    try {
      await addExpense({ ...expenseForm, amount: parseFloat(expenseForm.amount) });
      toast.success('Expense record added');
      setShowExpenseModal(false);
      setExpenseForm({ date: new Date().toISOString().split('T')[0], category: 'Salaries', amount: '', paymentMethod: 'Cash', vendor: '', description: '', referenceNo: '', remarks: '' });
    } catch (err) { toast.error(err?.response?.data?.message || 'Failed to add expense'); }
    finally { setSubmitting(false); }
  };

  const handleDeleteIncome = async (id) => {
    if (!window.confirm('Delete this income record?')) return;
    try { await deleteIncome(id); toast.success('Deleted'); } catch { toast.error('Failed'); }
  };
  const handleDeleteExpense = async (id) => {
    if (!window.confirm('Delete this expense record?')) return;
    try { await deleteExpense(id); toast.success('Deleted'); } catch { toast.error('Failed'); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Lock className="text-red-500" size={28} />
        <h1 className="text-2xl font-bold text-gray-900">Academy Finance — Confidential</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center gap-3 mb-2"><TrendingUp className="text-emerald-500" /><p className="text-sm text-gray-500">Total Income</p></div>
          <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalIncome)}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center gap-3 mb-2"><TrendingDown className="text-red-500" /><p className="text-sm text-gray-500">Total Expenses</p></div>
          <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalExpenses)}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center gap-3 mb-2"><DollarSign className="text-blue-500" /><p className="text-sm text-gray-500">Net Profit / Loss</p></div>
          <p className={`text-2xl font-bold ${netProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{formatCurrency(netProfit)}</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <h2 className="text-lg font-semibold mb-4">Income vs Expenses (Monthly)</h2>
        {barData.length > 0 ? (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
                <Tooltip formatter={v => formatCurrency(v)} />
                <Legend />
                <Bar dataKey="income" name="Income" fill="#10b981" />
                <Bar dataKey="expense" name="Expense" fill="#ef4444" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-32 flex items-center justify-center text-gray-400 text-sm">No data yet. Add income and expenses to see the chart.</div>
        )}
      </div>

      <div className="flex gap-3">
        {['income', 'expenses'].map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg font-medium capitalize text-sm transition-colors ${activeTab === tab ? 'bg-primary-600 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
            {tab === 'income' ? '📈 Income' : '📉 Expenses'}
          </button>
        ))}
      </div>

      {activeTab === 'income' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200">
          <div className="p-4 border-b border-gray-100 flex justify-between items-center">
            <h2 className="font-semibold text-gray-800">Income Records</h2>
            <button onClick={() => setShowIncomeModal(true)} className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 text-sm">
              <Plus size={16} /> Add Income
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Source</th><th className="px-4 py-3">Method</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3 text-right">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(income || []).length === 0 ? (
                  <tr><td colSpan={6} className="text-center py-8 text-gray-400">No income records yet. Click "Add Income" to get started.</td></tr>
                ) : (income || []).map(item => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">{item.date}</td>
                    <td className="px-4 py-3">{item.category}</td>
                    <td className="px-4 py-3">{item.source || '—'}</td>
                    <td className="px-4 py-3">{item.paymentMethod}</td>
                    <td className="px-4 py-3 font-medium text-emerald-700">{formatCurrency(item.amount)}</td>
                    <td className="px-4 py-3 text-right"><button onClick={() => handleDeleteIncome(item.id)} className="text-red-500 hover:text-red-700 p-1"><Trash2 size={16} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'expenses' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200">
          <div className="p-4 border-b border-gray-100 flex justify-between items-center">
            <h2 className="font-semibold text-gray-800">Expense Records</h2>
            <button onClick={() => setShowExpenseModal(true)} className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm">
              <Plus size={16} /> Add Expense
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Vendor</th><th className="px-4 py-3">Method</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3 text-right">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(expenses || []).length === 0 ? (
                  <tr><td colSpan={6} className="text-center py-8 text-gray-400">No expense records yet. Click "Add Expense" to get started.</td></tr>
                ) : (expenses || []).map(item => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">{item.date}</td>
                    <td className="px-4 py-3">{item.category}</td>
                    <td className="px-4 py-3">{item.vendor || '—'}</td>
                    <td className="px-4 py-3">{item.paymentMethod}</td>
                    <td className="px-4 py-3 font-medium text-red-700">{formatCurrency(item.amount)}</td>
                    <td className="px-4 py-3 text-right"><button onClick={() => handleDeleteExpense(item.id)} className="text-red-500 hover:text-red-700 p-1"><Trash2 size={16} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showIncomeModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Add Income</h2>
              <button onClick={() => setShowIncomeModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleAddIncome} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
                  <input type="date" required className="w-full border border-gray-300 rounded-md p-2 text-sm" value={incomeForm.date} onChange={e => setIncomeForm(p => ({...p, date: e.target.value}))} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Category *</label>
                  <select required className="w-full border border-gray-300 rounded-md p-2 text-sm" value={incomeForm.category} onChange={e => setIncomeForm(p => ({...p, category: e.target.value}))}>
                    {INCOME_CATEGORIES.map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Amount (₹) *</label>
                  <input type="number" required min="1" step="0.01" placeholder="0.00" className="w-full border border-gray-300 rounded-md p-2 text-sm" value={incomeForm.amount} onChange={e => setIncomeForm(p => ({...p, amount: e.target.value}))} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Payment Method</label>
                  <select className="w-full border border-gray-300 rounded-md p-2 text-sm" value={incomeForm.paymentMethod} onChange={e => setIncomeForm(p => ({...p, paymentMethod: e.target.value}))}>
                    {PAYMENT_METHODS.map(m => <option key={m}>{m}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Source</label>
                <input type="text" placeholder="e.g. Student fees, Government grant" className="w-full border border-gray-300 rounded-md p-2 text-sm" value={incomeForm.source} onChange={e => setIncomeForm(p => ({...p, source: e.target.value}))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reference No</label>
                <input type="text" placeholder="Transaction / receipt number" className="w-full border border-gray-300 rounded-md p-2 text-sm" value={incomeForm.referenceNo} onChange={e => setIncomeForm(p => ({...p, referenceNo: e.target.value}))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Remarks</label>
                <textarea rows={2} className="w-full border border-gray-300 rounded-md p-2 text-sm" value={incomeForm.remarks} onChange={e => setIncomeForm(p => ({...p, remarks: e.target.value}))} />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowIncomeModal(false)} className="px-4 py-2 border rounded-lg text-sm">Cancel</button>
                <button type="submit" disabled={submitting} className="px-6 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 text-sm disabled:opacity-60">{submitting ? 'Saving...' : 'Add Income'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showExpenseModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Add Expense</h2>
              <button onClick={() => setShowExpenseModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleAddExpense} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
                  <input type="date" required className="w-full border border-gray-300 rounded-md p-2 text-sm" value={expenseForm.date} onChange={e => setExpenseForm(p => ({...p, date: e.target.value}))} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Category *</label>
                  <select required className="w-full border border-gray-300 rounded-md p-2 text-sm" value={expenseForm.category} onChange={e => setExpenseForm(p => ({...p, category: e.target.value}))}>
                    {EXPENSE_CATEGORIES.map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Amount (₹) *</label>
                  <input type="number" required min="1" step="0.01" placeholder="0.00" className="w-full border border-gray-300 rounded-md p-2 text-sm" value={expenseForm.amount} onChange={e => setExpenseForm(p => ({...p, amount: e.target.value}))} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Payment Method</label>
                  <select className="w-full border border-gray-300 rounded-md p-2 text-sm" value={expenseForm.paymentMethod} onChange={e => setExpenseForm(p => ({...p, paymentMethod: e.target.value}))}>
                    {PAYMENT_METHODS.map(m => <option key={m}>{m}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Vendor / Paid To</label>
                <input type="text" placeholder="e.g. Supplier name" className="w-full border border-gray-300 rounded-md p-2 text-sm" value={expenseForm.vendor} onChange={e => setExpenseForm(p => ({...p, vendor: e.target.value}))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reference No</label>
                <input type="text" placeholder="Bill / invoice number" className="w-full border border-gray-300 rounded-md p-2 text-sm" value={expenseForm.referenceNo} onChange={e => setExpenseForm(p => ({...p, referenceNo: e.target.value}))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Remarks</label>
                <textarea rows={2} className="w-full border border-gray-300 rounded-md p-2 text-sm" value={expenseForm.remarks} onChange={e => setExpenseForm(p => ({...p, remarks: e.target.value}))} />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowExpenseModal(false)} className="px-4 py-2 border rounded-lg text-sm">Cancel</button>
                <button type="submit" disabled={submitting} className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm disabled:opacity-60">{submitting ? 'Saving...' : 'Add Expense'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
