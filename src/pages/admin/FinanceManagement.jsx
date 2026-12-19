import React, { useState, useMemo } from 'react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency, formatDate } from '../../utils/helpers';
import { Plus, Download, Trash2, Search, Receipt, CreditCard, Clock, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';

export default function FinanceManagement() {
  const { payments = [], students = [], addPayment, deletePayment, refreshPayments } = useApp();
  const [showModal, setShowModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  
  const [formData, setFormData] = useState({ 
    studentId: '', 
    amount: '', 
    paymentMode: 'Cash', 
    remarks: '',
    date: new Date().toISOString().split('T')[0] 
  });

  // Real calculations (zero fake numbers)
  const totalCollected = useMemo(() => {
    return payments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
  }, [payments]);

  const totalFeeObligation = useMemo(() => {
    return students.reduce((acc, s) => acc + (Number(s.totalFees) || 0), 0);
  }, [students]);

  const pendingFees = Math.max(0, totalFeeObligation - totalCollected);

  const todayStr = new Date().toISOString().split('T')[0];
  const todayCollection = useMemo(() => {
    return payments
      .filter(p => p.date === todayStr)
      .reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
  }, [payments, todayStr]);

  const studentsWithPending = useMemo(() => {
    return students.filter(s => {
      const paid = payments.filter(p => p.studentId === s.id).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
      return (s.totalFees || 0) > paid;
    }).length;
  }, [students, payments]);

  const filteredPayments = useMemo(() => {
    if (!searchTerm.trim()) return payments;
    const term = searchTerm.toLowerCase().trim();
    return payments.filter(p => {
      const student = students.find(s => s.id === p.studentId);
      const studentName = (student?.name || p.student?.name || '').toLowerCase();
      const enrollmentNo = (student?.enrollmentNo || p.student?.enrollmentNo || '').toLowerCase();
      const receiptNo = (p.receiptNo || '').toLowerCase();
      const mode = (p.paymentMode || p.mode || '').toLowerCase();
      return studentName.includes(term) || enrollmentNo.includes(term) || receiptNo.includes(term) || mode.includes(term);
    });
  }, [payments, students, searchTerm]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.studentId) {
      toast.error('Please select a student');
      return;
    }
    if (!formData.amount || Number(formData.amount) <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }

    setLoading(true);
    try {
      await addPayment({
        studentId: formData.studentId,
        amount: Number(formData.amount),
        paymentMode: formData.paymentMode || 'Cash',
        remarks: formData.remarks || '',
        date: formData.date
      });
      toast.success('Payment recorded successfully');
      setShowModal(false);
      setFormData({ 
        studentId: '', 
        amount: '', 
        paymentMode: 'Cash', 
        remarks: '',
        date: new Date().toISOString().split('T')[0] 
      });
      if (refreshPayments) refreshPayments();
    } catch (err) {
      toast.error(err.message || 'Failed to record payment');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this payment record?')) return;
    try {
      await deletePayment(id);
      toast.success('Payment deleted');
      if (refreshPayments) refreshPayments();
    } catch (err) {
      toast.error(err.message || 'Failed to delete payment');
    }
  };

  const handlePrintReceipt = (payment) => {
    const student = students.find(s => s.id === payment.studentId) || payment.student || {};
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Pop-up blocked. Please allow pop-ups to print receipt.');
      return;
    }
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Receipt - ${payment.receiptNo}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 40px; color: #1e293b; max-width: 650px; margin: auto; }
          .header { text-align: center; border-bottom: 2px solid #0284c7; padding-bottom: 16px; margin-bottom: 24px; }
          .header h1 { margin: 0; color: #0284c7; font-size: 24px; }
          .header p { margin: 4px 0 0; color: #64748b; font-size: 13px; }
          .details { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
          .details td { padding: 8px 12px; font-size: 14px; }
          .details td:first-child { font-weight: bold; width: 40%; color: #475569; }
          .amount-box { background: #f0fdf4; border: 1px solid #bbf7d0; padding: 16px; border-radius: 8px; text-align: center; margin-bottom: 30px; }
          .amount-box h2 { margin: 0; color: #166534; font-size: 28px; }
          .footer { text-align: right; margin-top: 50px; font-size: 14px; }
          .sign-line { display: inline-block; width: 180px; border-top: 1px solid #94a3b8; text-align: center; padding-top: 6px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>EDUPHARMA GROUP PHARMACY ACADEMY</h1>
          <p>Official Fee Receipt</p>
        </div>
        <table class="details">
          <tr><td>Receipt Number</td><td><strong>${payment.receiptNo}</strong></td></tr>
          <tr><td>Payment Date</td><td>${payment.date || '—'}</td></tr>
          <tr><td>Student Name</td><td>${student.name || '—'}</td></tr>
          <tr><td>Enrollment Number</td><td>${student.enrollmentNo || '—'}</td></tr>
          <tr><td>Payment Mode</td><td>${payment.paymentMode || payment.mode || 'Cash'}</td></tr>
          <tr><td>Remarks</td><td>${payment.remarks || 'Tuition / Academy Fees'}</td></tr>
        </table>
        <div class="amount-box">
          <p style="margin: 0 0 6px; font-size: 13px; color: #15803d;">AMOUNT RECEIVED</p>
          <h2>₹${Number(payment.amount || 0).toLocaleString('en-IN')}</h2>
        </div>
        <div class="footer">
          <div class="sign-line">Authorized Signatory</div>
        </div>
        <script>
          window.onload = function() { window.print(); }
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Fee Management</h1>
          <p className="text-sm text-gray-500 mt-1">Record payments, generate receipts, and monitor academy fee collections</p>
        </div>
        <button 
          onClick={() => setShowModal(true)} 
          className="bg-primary-600 hover:bg-primary-700 text-white rounded-lg px-4 py-2.5 flex items-center gap-2 text-sm font-medium shadow-sm transition-colors"
        >
          <Plus size={18} /> Add Payment
        </button>
      </div>

      {/* Dynamic KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Total Collected</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{formatCurrency(totalCollected)}</p>
          <p className="text-xs text-gray-400 mt-1">{payments.length} total payments</p>
        </div>
        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Pending Balance</p>
          <p className="text-2xl font-bold text-amber-500 mt-1">{formatCurrency(pendingFees)}</p>
          <p className="text-xs text-gray-400 mt-1">Across all registered students</p>
        </div>
        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Today's Collection</p>
          <p className="text-2xl font-bold text-primary-600 mt-1">{formatCurrency(todayCollection)}</p>
          <p className="text-xs text-gray-400 mt-1">{todayStr}</p>
        </div>
        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Students with Due</p>
          <p className="text-2xl font-bold text-red-600 mt-1">{studentsWithPending}</p>
          <p className="text-xs text-gray-400 mt-1">Students awaiting full payment</p>
        </div>
      </div>

      {/* Search Input */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
        <div className="relative">
          <Search size={18} className="absolute left-3 top-2.5 text-gray-400" />
          <input
            type="text"
            placeholder="Search by student name, enrollment no, receipt no, or payment mode..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 pr-4 py-2 w-full border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
      </div>

      {/* Payments Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600 border-b border-gray-200 font-medium">
            <tr>
              <th className="px-6 py-3.5">Receipt No</th>
              <th className="px-6 py-3.5">Student</th>
              <th className="px-6 py-3.5">Date</th>
              <th className="px-6 py-3.5">Mode</th>
              <th className="px-6 py-3.5">Amount</th>
              <th className="px-6 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredPayments.map(payment => {
              const student = students.find(s => s.id === payment.studentId) || payment.student || { name: 'Student' };
              return (
                <tr key={payment.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 font-mono font-medium text-primary-700">
                    {payment.receiptNo}
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-medium text-gray-900">{student.name}</p>
                    {student.enrollmentNo && (
                      <p className="text-xs text-gray-400 font-mono mt-0.5">{student.enrollmentNo}</p>
                    )}
                  </td>
                  <td className="px-6 py-4 text-gray-500 text-xs">
                    {formatDate(payment.date)}
                  </td>
                  <td className="px-6 py-4">
                    <span className="bg-gray-100 text-gray-700 px-2.5 py-1 rounded-full text-xs font-medium">
                      {payment.paymentMode || payment.mode || 'Cash'}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-bold text-emerald-600">
                    {formatCurrency(payment.amount)}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button 
                        onClick={() => handlePrintReceipt(payment)}
                        className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                        title="Print / View Receipt"
                      >
                        <Receipt size={17} />
                      </button>
                      <button 
                        onClick={() => handleDelete(payment.id)} 
                        className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete Payment"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredPayments.length === 0 && (
              <tr>
                <td colSpan="6" className="px-6 py-12 text-center text-gray-500">
                  <CreditCard className="mx-auto text-gray-300 mb-2" size={36} />
                  <p className="font-medium text-gray-700">No payment records found</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {searchTerm ? 'Try searching with a different term' : 'Recorded student fees and receipts will appear here'}
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add Payment Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 border border-gray-100 animate-in fade-in duration-200">
            <h2 className="text-xl font-bold text-gray-900 mb-1">Record Fee Payment</h2>
            <p className="text-xs text-gray-500 mb-5">Generates an official receipt and updates student fee balance</p>
            
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Select Student <span className="text-red-500">*</span>
                </label>
                <select 
                  className="w-full border border-gray-300 rounded-lg p-2.5 text-sm bg-white focus:ring-2 focus:ring-primary-500 outline-none" 
                  value={formData.studentId} 
                  onChange={e => setFormData({...formData, studentId: e.target.value})}
                  required
                >
                  <option value="">-- Choose Student --</option>
                  {students.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} {s.enrollmentNo ? `(${s.enrollmentNo})` : ''} - Total: {formatCurrency(s.totalFees || 0)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Amount Received (₹) <span className="text-red-500">*</span>
                  </label>
                  <input 
                    type="number" 
                    placeholder="e.g. 15000"
                    min="1"
                    className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 outline-none" 
                    value={formData.amount} 
                    onChange={e => setFormData({...formData, amount: e.target.value})} 
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Payment Mode
                  </label>
                  <select 
                    className="w-full border border-gray-300 rounded-lg p-2.5 text-sm bg-white focus:ring-2 focus:ring-primary-500 outline-none" 
                    value={formData.paymentMode} 
                    onChange={e => setFormData({...formData, paymentMode: e.target.value})}
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI / GPay / PhonePe</option>
                    <option value="Bank Transfer">Bank Transfer / NEFT / IMPS</option>
                    <option value="Cheque">Cheque / Demand Draft</option>
                    <option value="Online">Online Gateway</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Payment Date
                </label>
                <input 
                  type="date" 
                  className="w-full border border-gray-300 rounded-lg p-2.5 text-sm bg-white focus:ring-2 focus:ring-primary-500 outline-none text-gray-700" 
                  value={formData.date} 
                  onChange={e => setFormData({...formData, date: e.target.value})} 
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Remarks / Notes
                </label>
                <input 
                  type="text" 
                  placeholder="e.g. 1st installment, Sessional fee"
                  className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 outline-none" 
                  value={formData.remarks} 
                  onChange={e => setFormData({...formData, remarks: e.target.value})} 
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-100">
                <button 
                  type="button" 
                  onClick={() => setShowModal(false)} 
                  disabled={loading}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm font-medium"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={loading}
                  className="px-5 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {loading ? 'Saving...' : 'Record Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
