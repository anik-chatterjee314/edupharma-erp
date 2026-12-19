import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useApp } from '../../contexts/AppContext';
import { api } from '../../services/api';
import { 
  Printer, Download, Filter, RefreshCw, Search, 
  TrendingUp, TrendingDown, IndianRupee, Loader2, AlertCircle,
  Users, CalendarCheck, Receipt, GraduationCap, DollarSign, RotateCcw
} from 'lucide-react';
import { formatCurrency, formatDate, formatPercentage, getAttendanceColor, getAttendanceBg } from '../../utils/helpers';
import toast from 'react-hot-toast';

export default function Reports() {
  const { COURSES = [], BATCHES = [] } = useApp();
  const [activeTab, setActiveTab] = useState('Student');
  
  // Tab data states
  const [reportData, setReportData] = useState([]);
  const [financeData, setFinanceData] = useState({
    totalIncome: 0,
    totalExpenses: 0,
    netProfit: 0,
    recentIncome: [],
    recentExpenses: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBatch, setSelectedBatch] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedDate, setSelectedDate] = useState('');

  const tabs = ['Student', 'Attendance', 'Fee', 'Test', 'Finance'];

  // Normalize course and batch lists
  const courseOptions = useMemo(() => {
    return (COURSES || []).map(c => typeof c === 'string' ? c : c?.name).filter(Boolean);
  }, [COURSES]);

  const batchOptions = useMemo(() => {
    return (BATCHES || []).map(b => typeof b === 'string' ? b : b?.name).filter(Boolean);
  }, [BATCHES]);

  // Load report data based on active tab
  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (activeTab === 'Student') {
        const res = await api.get('/reports/students');
        setReportData(Array.isArray(res) ? res : res?.data || []);
      } else if (activeTab === 'Attendance') {
        const res = await api.get('/reports/attendance');
        setReportData(Array.isArray(res) ? res : res?.data || []);
      } else if (activeTab === 'Fee') {
        const res = await api.get('/reports/fees');
        setReportData(Array.isArray(res) ? res : res?.data || []);
      } else if (activeTab === 'Test') {
        const res = await api.get('/reports/tests');
        setReportData(Array.isArray(res) ? res : res?.data || []);
      } else if (activeTab === 'Finance') {
        const res = await api.get('/reports/finance');
        setFinanceData({
          totalIncome: res?.totalIncome ?? 0,
          totalExpenses: res?.totalExpenses ?? 0,
          netProfit: res?.netProfit ?? 0,
          recentIncome: Array.isArray(res?.recentIncome) ? res.recentIncome : [],
          recentExpenses: Array.isArray(res?.recentExpenses) ? res.recentExpenses : [],
        });
      }
    } catch (err) {
      console.error(`Failed to load ${activeTab} report:`, err);
      setError(err.message || 'Failed to fetch report data. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Reset filters when switching tabs
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchTerm('');
    setSelectedBatch('');
    setSelectedCourse('');
    setSelectedDate('');
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setSelectedBatch('');
    setSelectedCourse('');
    setSelectedDate('');
  };

  // Filtered data for table tabs
  const filteredData = useMemo(() => {
    if (activeTab === 'Finance') return [];
    if (!Array.isArray(reportData)) return [];

    return reportData.filter(item => {
      // Course filter
      if (selectedCourse) {
        const itemCourse = item.course || item.student?.course || item.courseName;
        if (itemCourse && itemCourse.toLowerCase() !== selectedCourse.toLowerCase()) {
          return false;
        }
      }

      // Batch filter
      if (selectedBatch) {
        const itemBatch = item.batch || item.student?.batch || item.batchName;
        if (itemBatch && itemBatch.toLowerCase() !== selectedBatch.toLowerCase()) {
          return false;
        }
      }

      // Date filter
      if (selectedDate) {
        const itemDate = item.date || item.createdAt || item.testDate || item.dueDate;
        if (itemDate && !String(itemDate).startsWith(selectedDate)) {
          return false;
        }
      }

      // Search term filter
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        const searchableValues = [
          item.name,
          item.studentName,
          item.enrollmentNo,
          item.email,
          item.phone,
          item.course,
          item.batch,
          item.testTitle,
          item.title,
          item.subject,
          item.status,
        ].filter(Boolean).map(v => String(v).toLowerCase());

        const matches = searchableValues.some(val => val.includes(term));
        if (!matches) return false;
      }

      return true;
    });
  }, [activeTab, reportData, selectedCourse, selectedBatch, selectedDate, searchTerm]);

  // Filtered finance items
  const filteredIncome = useMemo(() => {
    let items = financeData.recentIncome || [];
    if (selectedDate) {
      items = items.filter(i => String(i.date || i.createdAt || '').startsWith(selectedDate));
    }
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      items = items.filter(i => 
        (i.title && i.title.toLowerCase().includes(term)) ||
        (i.category && i.category.toLowerCase().includes(term)) ||
        (i.payer && i.payer.toLowerCase().includes(term)) ||
        (i.notes && i.notes.toLowerCase().includes(term))
      );
    }
    return items;
  }, [financeData.recentIncome, selectedDate, searchTerm]);

  const filteredExpenses = useMemo(() => {
    let items = financeData.recentExpenses || [];
    if (selectedDate) {
      items = items.filter(e => String(e.date || e.createdAt || '').startsWith(selectedDate));
    }
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      items = items.filter(e => 
        (e.title && e.title.toLowerCase().includes(term)) ||
        (e.category && e.category.toLowerCase().includes(term)) ||
        (e.paidTo && e.paidTo.toLowerCase().includes(term)) ||
        (e.notes && e.notes.toLowerCase().includes(term))
      );
    }
    return items;
  }, [financeData.recentExpenses, selectedDate, searchTerm]);

  // Print handler
  const handlePrint = () => {
    window.print();
  };

  // CSV Export handler
  const handleExport = () => {
    try {
      let headers = [];
      let rows = [];

      if (activeTab === 'Student') {
        headers = ['Name', 'Enrollment No', 'Email', 'Phone', 'Course', 'Batch', 'Total Fees', 'Paid Fees', 'Balance', 'Status'];
        rows = filteredData.map(s => [
          s.name || '',
          s.enrollmentNo || '',
          s.email || '',
          s.phone || '',
          s.course || '',
          s.batch || '',
          s.totalFees ?? 0,
          s.paidFees ?? 0,
          s.balance ?? 0,
          s.status || 'ACTIVE'
        ]);
      } else if (activeTab === 'Attendance') {
        headers = ['Student Name', 'Enrollment No', 'Course', 'Batch', 'Total Classes', 'Present', 'Absent', 'Attendance %'];
        rows = filteredData.map(a => [
          a.name || a.studentName || '—',
          a.enrollmentNo || '—',
          a.course || '—',
          a.batch || '—',
          a.totalClasses ?? a.total ?? 0,
          a.presentClasses ?? a.present ?? 0,
          a.absentClasses ?? a.absent ?? 0,
          a.percentage ?? a.attendancePercentage ?? 0
        ]);
      } else if (activeTab === 'Fee') {
        headers = ['Student Name', 'Enrollment No', 'Total Fees', 'Total Paid', 'Balance', 'Status'];
        rows = filteredData.map(f => [
          f.name || f.studentName || '',
          f.enrollmentNo || '',
          f.totalFees ?? 0,
          f.totalPaid ?? f.paidFees ?? 0,
          f.balance ?? ((f.totalFees || 0) - (f.totalPaid || f.paidFees || 0)),
          f.status || ((f.balance ?? 0) <= 0 ? 'PAID' : 'PENDING')
        ]);
      } else if (activeTab === 'Test') {
        headers = ['Test Title', 'Subject', 'Total Marks', 'Passing Marks', 'Total Students', 'Average Marks', 'Pass Rate %'];
        rows = filteredData.map(t => [
          t.testTitle || t.title || '',
          t.subject || '',
          t.totalMarks ?? 0,
          t.passingMarks ?? 0,
          Array.isArray(t.students) ? t.students.length : (t.totalStudents ?? 0),
          t.averageMarks !== undefined ? Number(t.averageMarks).toFixed(1) : 0,
          t.passRate ?? 0
        ]);
      } else if (activeTab === 'Finance') {
        headers = ['Type', 'Title / Description', 'Category', 'Date', 'Amount', 'Payment Mode'];
        const incomeRows = filteredIncome.map(i => [
          'INCOME',
          i.title || i.description || 'Income',
          i.category || 'General',
          i.date || '',
          i.amount ?? 0,
          i.paymentMethod || i.mode || 'Cash'
        ]);
        const expenseRows = filteredExpenses.map(e => [
          'EXPENSE',
          e.title || e.description || 'Expense',
          e.category || 'General',
          e.date || '',
          e.amount ?? 0,
          e.paymentMethod || e.mode || 'Cash'
        ]);
        rows = [...incomeRows, ...expenseRows];
      }

      if (rows.length === 0) {
        toast.error('No data available to export');
        return;
      }

      const csvEscape = (value) => {
        if (value === null || value === undefined) return '""';
        const str = String(value).replace(/"/g, '""');
        return `"${str}"`;
      };

      const csvContent = [
        headers.map(csvEscape).join(','),
        ...rows.map(row => row.map(csvEscape).join(','))
      ].join('\r\n');

      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const filename = `${activeTab.toLowerCase()}_report_${new Date().toISOString().split('T')[0]}.csv`;
      link.setAttribute('href', url);
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success(`${activeTab} report exported to CSV`);
    } catch (e) {
      console.error('Export error:', e);
      toast.error('Failed to export CSV');
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
          <p className="text-sm text-gray-500 mt-0.5">Comprehensive analytics, student performance, and academy reports</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            disabled={loading}
            className="p-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
            title="Refresh Report Data"
          >
            <RefreshCw size={18} className={loading ? 'animate-spin text-primary-600' : ''} />
          </button>
          <button
            onClick={handleExport}
            disabled={loading}
            className="px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg flex items-center gap-2 hover:bg-gray-50 transition-colors disabled:opacity-50 text-sm font-medium"
          >
            <Download size={18} /> Export CSV
          </button>
          <button
            onClick={handlePrint}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg flex items-center gap-2 hover:bg-primary-700 transition-colors text-sm font-medium shadow-sm"
          >
            <Printer size={18} /> Print
          </button>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-4 sm:gap-8 overflow-x-auto">
          {tabs.map(tab => (
            <button 
              key={tab}
              onClick={() => handleTabChange(tab)}
              className={`py-3 px-1 border-b-2 text-sm font-medium whitespace-nowrap transition-colors ${
                activeTab === tab 
                  ? 'border-primary-600 text-primary-600 font-semibold' 
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {tab} Report
            </button>
          ))}
        </nav>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center flex-1">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[200px]">
              <Search size={18} className="absolute left-3 top-2.5 text-gray-400" />
              <input
                type="text"
                placeholder={activeTab === 'Finance' ? "Search transactions..." : `Search ${activeTab.toLowerCase()} reports...`}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-3 py-2 w-full border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>

            {/* Batch Filter (for tabs other than Finance) */}
            {activeTab !== 'Finance' && (
              <div className="w-full sm:w-44">
                <select
                  value={selectedBatch}
                  onChange={(e) => setSelectedBatch(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg py-2 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                >
                  <option value="">All Batches</option>
                  {batchOptions.map(b => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Course Filter (for tabs other than Finance) */}
            {activeTab !== 'Finance' && (
              <div className="w-full sm:w-44">
                <select
                  value={selectedCourse}
                  onChange={(e) => setSelectedCourse(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg py-2 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                >
                  <option value="">All Courses</option>
                  {courseOptions.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Date Filter */}
            <div className="w-full sm:w-40">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full border border-gray-300 rounded-lg py-2 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 text-gray-700"
              />
            </div>
          </div>

          {/* Reset Filters */}
          {(searchTerm || selectedBatch || selectedCourse || selectedDate) && (
            <button
              onClick={handleResetFilters}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
            >
              <RotateCcw size={14} /> Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-16 flex flex-col items-center justify-center text-gray-500 min-h-[380px]">
          <Loader2 size={36} className="animate-spin text-primary-600 mb-3" />
          <p className="text-base font-medium text-gray-700">Loading {activeTab} Report...</p>
          <p className="text-xs text-gray-400 mt-1">Please wait while data is being prepared</p>
        </div>
      ) : error ? (
        <div className="bg-white rounded-xl shadow-sm border border-red-200 p-12 text-center">
          <AlertCircle size={40} className="text-red-500 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-gray-900">Failed to Load Report</h3>
          <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">{error}</p>
          <button
            onClick={loadData}
            className="mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors"
          >
            Retry
          </button>
        </div>
      ) : activeTab === 'Finance' ? (
        /* ═══════════════════════════════════════════════
           FINANCE REPORT TAB
        ═══════════════════════════════════════════════ */
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-gray-500">Total Income</span>
                <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <TrendingUp size={20} />
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(financeData.totalIncome)}</p>
              <p className="text-xs text-emerald-600 font-medium mt-1">Academy fee collections & receipts</p>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-gray-500">Total Expenses</span>
                <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
                  <TrendingDown size={20} />
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(financeData.totalExpenses)}</p>
              <p className="text-xs text-red-600 font-medium mt-1">Operational & academic costs</p>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-gray-500">Net Profit</span>
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${financeData.netProfit >= 0 ? 'bg-blue-50 text-blue-600' : 'bg-red-50 text-red-600'}`}>
                  <IndianRupee size={20} />
                </div>
              </div>
              <p className={`text-2xl font-bold ${financeData.netProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                {formatCurrency(financeData.netProfit)}
              </p>
              <p className="text-xs text-gray-500 font-medium mt-1">
                {financeData.netProfit >= 0 ? 'Surplus / net positive balance' : 'Deficit / net loss'}
              </p>
            </div>
          </div>

          {/* Dual Tables for Recent Income and Recent Expenses */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Income */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                <div className="flex items-center gap-2">
                  <TrendingUp size={18} className="text-emerald-600" />
                  <h3 className="font-semibold text-gray-900">Recent Income</h3>
                </div>
                <span className="text-xs font-medium text-gray-500 bg-white border border-gray-200 px-2.5 py-0.5 rounded-full">
                  {filteredIncome.length} records
                </span>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-gray-600 text-xs uppercase tracking-wider">
                    <tr>
                      <th className="px-5 py-3">Description</th>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Category</th>
                      <th className="px-5 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredIncome.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-5 py-8 text-center text-gray-400 text-sm">
                          No income records found
                        </td>
                      </tr>
                    ) : (
                      filteredIncome.map((item, idx) => (
                        <tr key={item.id || idx} className="hover:bg-gray-50 transition-colors">
                          <td className="px-5 py-3.5">
                            <p className="font-medium text-gray-900">{item.title || item.description || 'Income'}</p>
                            {item.payer && <p className="text-xs text-gray-500">From: {item.payer}</p>}
                          </td>
                          <td className="px-5 py-3.5 text-gray-600 whitespace-nowrap text-xs">
                            {formatDate(item.date || item.createdAt)}
                          </td>
                          <td className="px-5 py-3.5">
                            <span className="inline-block px-2 py-0.5 text-xs rounded bg-gray-100 text-gray-700 font-medium">
                              {item.category || 'General'}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right font-semibold text-emerald-600 whitespace-nowrap">
                            +{formatCurrency(item.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Recent Expenses */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                <div className="flex items-center gap-2">
                  <TrendingDown size={18} className="text-red-600" />
                  <h3 className="font-semibold text-gray-900">Recent Expenses</h3>
                </div>
                <span className="text-xs font-medium text-gray-500 bg-white border border-gray-200 px-2.5 py-0.5 rounded-full">
                  {filteredExpenses.length} records
                </span>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-gray-600 text-xs uppercase tracking-wider">
                    <tr>
                      <th className="px-5 py-3">Description</th>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Category</th>
                      <th className="px-5 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredExpenses.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-5 py-8 text-center text-gray-400 text-sm">
                          No expense records found
                        </td>
                      </tr>
                    ) : (
                      filteredExpenses.map((item, idx) => (
                        <tr key={item.id || idx} className="hover:bg-gray-50 transition-colors">
                          <td className="px-5 py-3.5">
                            <p className="font-medium text-gray-900">{item.title || item.description || 'Expense'}</p>
                            {item.paidTo && <p className="text-xs text-gray-500">Paid to: {item.paidTo}</p>}
                          </td>
                          <td className="px-5 py-3.5 text-gray-600 whitespace-nowrap text-xs">
                            {formatDate(item.date || item.createdAt)}
                          </td>
                          <td className="px-5 py-3.5">
                            <span className="inline-block px-2 py-0.5 text-xs rounded bg-gray-100 text-gray-700 font-medium">
                              {item.category || 'General'}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right font-semibold text-red-600 whitespace-nowrap">
                            -{formatCurrency(item.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ═══════════════════════════════════════════════
           TABLE-BASED TABS (STUDENT, ATTENDANCE, FEE, TEST)
        ═══════════════════════════════════════════════ */
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            {activeTab === 'Student' && (
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-600 text-xs uppercase tracking-wider border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3.5">Student</th>
                    <th className="px-6 py-3.5">Contact</th>
                    <th className="px-6 py-3.5">Course & Batch</th>
                    <th className="px-6 py-3.5 text-right">Total Fees</th>
                    <th className="px-6 py-3.5 text-right">Paid</th>
                    <th className="px-6 py-3.5 text-right">Balance</th>
                    <th className="px-6 py-3.5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredData.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-gray-400">
                        No student records found matching your filters.
                      </td>
                    </tr>
                  ) : (
                    filteredData.map((s, idx) => (
                      <tr key={s.id || idx} className="hover:bg-gray-50/80 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-sm shrink-0">
                              {s.name?.charAt(0) || 'S'}
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900">{s.name}</p>
                              <p className="text-xs text-gray-500 font-mono">{s.enrollmentNo || 'No ID'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-gray-900 text-xs">{s.email || '—'}</p>
                          <p className="text-gray-500 text-xs mt-0.5">{s.phone || '—'}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-medium text-gray-900">{s.course || '—'}</p>
                          <p className="text-xs text-gray-500">{s.batch || '—'}</p>
                        </td>
                        <td className="px-6 py-4 text-right font-medium text-gray-900 whitespace-nowrap">
                          {formatCurrency(s.totalFees)}
                        </td>
                        <td className="px-6 py-4 text-right font-medium text-emerald-600 whitespace-nowrap">
                          {formatCurrency(s.paidFees)}
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <span className={`font-semibold ${(s.balance || 0) > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                            {formatCurrency(s.balance)}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold ${
                            s.status === 'ACTIVE' || s.status === 'Active'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-gray-100 text-gray-600'
                          }`}>
                            {s.status || 'ACTIVE'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {activeTab === 'Attendance' && (
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-600 text-xs uppercase tracking-wider border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3.5">Student / Entity</th>
                    <th className="px-6 py-3.5">Course & Batch</th>
                    <th className="px-6 py-3.5 text-center">Total Sessions</th>
                    <th className="px-6 py-3.5 text-center">Present</th>
                    <th className="px-6 py-3.5 text-center">Absent</th>
                    <th className="px-6 py-3.5">Attendance Rate</th>
                    <th className="px-6 py-3.5 text-center">Eligibility</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredData.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-gray-400">
                        No attendance summary records found.
                      </td>
                    </tr>
                  ) : (
                    filteredData.map((att, idx) => {
                      const total = att.totalClasses ?? att.total ?? att.totalDays ?? 0;
                      const present = att.presentClasses ?? att.present ?? att.presentDays ?? 0;
                      const absent = att.absentClasses ?? att.absent ?? att.absentDays ?? (total > present ? total - present : 0);
                      const rate = att.percentage ?? att.attendancePercentage ?? (total > 0 ? Math.round((present / total) * 100) : 0);
                      const isEligible = rate >= 75;

                      return (
                        <tr key={att.id || att.studentId || idx} className="hover:bg-gray-50/80 transition-colors">
                          <td className="px-6 py-4">
                            <p className="font-semibold text-gray-900">{att.name || att.studentName || 'Student'}</p>
                            {att.enrollmentNo && <p className="text-xs text-gray-500 font-mono">{att.enrollmentNo}</p>}
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-gray-900 font-medium">{att.course || '—'}</p>
                            <p className="text-xs text-gray-500">{att.batch || '—'}</p>
                          </td>
                          <td className="px-6 py-4 text-center font-medium text-gray-900">{total}</td>
                          <td className="px-6 py-4 text-center font-semibold text-emerald-600">{present}</td>
                          <td className="px-6 py-4 text-center font-semibold text-red-500">{absent}</td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-24 bg-gray-200 rounded-full h-2 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${rate >= 75 ? 'bg-emerald-500' : rate >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                                  style={{ width: `${Math.min(rate, 100)}%` }}
                                />
                              </div>
                              <span className={`text-xs font-bold ${getAttendanceColor(rate)}`}>
                                {rate}%
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold ${
                              isEligible ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                            }`}>
                              {isEligible ? 'ELIGIBLE' : 'SHORTAGE'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}

            {activeTab === 'Fee' && (
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-600 text-xs uppercase tracking-wider border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3.5">Student</th>
                    <th className="px-6 py-3.5">Course / Batch</th>
                    <th className="px-6 py-3.5 text-right">Total Fees</th>
                    <th className="px-6 py-3.5 text-right">Total Paid</th>
                    <th className="px-6 py-3.5 text-right">Balance Due</th>
                    <th className="px-6 py-3.5">Payment Status</th>
                    <th className="px-6 py-3.5 text-center">Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredData.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-gray-400">
                        No fee report data found matching filters.
                      </td>
                    </tr>
                  ) : (
                    filteredData.map((fee, idx) => {
                      const total = fee.totalFees || 0;
                      const paid = fee.totalPaid ?? fee.paidFees ?? 0;
                      const balance = fee.balance ?? Math.max(total - paid, 0);
                      const percent = total > 0 ? Math.min(Math.round((paid / total) * 100), 100) : 0;
                      const status = fee.status || (balance <= 0 ? 'PAID' : paid > 0 ? 'PARTIAL' : 'PENDING');

                      return (
                        <tr key={fee.studentId || fee.id || idx} className="hover:bg-gray-50/80 transition-colors">
                          <td className="px-6 py-4">
                            <p className="font-semibold text-gray-900">{fee.name || fee.studentName || 'Student'}</p>
                            <p className="text-xs text-gray-500 font-mono">{fee.enrollmentNo || '—'}</p>
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-gray-900 font-medium">{fee.course || '—'}</p>
                            <p className="text-xs text-gray-500">{fee.batch || '—'}</p>
                          </td>
                          <td className="px-6 py-4 text-right font-medium text-gray-900 whitespace-nowrap">
                            {formatCurrency(total)}
                          </td>
                          <td className="px-6 py-4 text-right font-medium text-emerald-600 whitespace-nowrap">
                            {formatCurrency(paid)}
                          </td>
                          <td className="px-6 py-4 text-right whitespace-nowrap">
                            <span className={`font-semibold ${balance > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                              {formatCurrency(balance)}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold ${
                              status === 'PAID'
                                ? 'bg-emerald-100 text-emerald-700'
                                : status === 'PARTIAL'
                                  ? 'bg-amber-100 text-amber-700'
                                  : 'bg-red-100 text-red-700'
                            }`}>
                              {status}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <div className="w-16 bg-gray-200 rounded-full h-2 overflow-hidden">
                                <div
                                  className="h-full bg-emerald-500 rounded-full"
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                              <span className="text-xs font-semibold text-gray-600">{percent}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}

            {activeTab === 'Test' && (
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-600 text-xs uppercase tracking-wider border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3.5">Test Title</th>
                    <th className="px-6 py-3.5">Subject</th>
                    <th className="px-6 py-3.5 text-center">Total Marks</th>
                    <th className="px-6 py-3.5 text-center">Passing Marks</th>
                    <th className="px-6 py-3.5 text-center">Students Appeared</th>
                    <th className="px-6 py-3.5 text-center">Average Marks</th>
                    <th className="px-6 py-3.5 text-center">Pass Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredData.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-gray-400">
                        No test performance records found.
                      </td>
                    </tr>
                  ) : (
                    filteredData.map((test, idx) => {
                      const studentsCount = Array.isArray(test.students) ? test.students.length : (test.totalStudents ?? '—');
                      const passRate = test.passRate !== undefined ? test.passRate : 0;
                      const avgMarks = test.averageMarks !== undefined ? Number(test.averageMarks).toFixed(1) : '—';

                      return (
                        <tr key={test.testId || test.id || idx} className="hover:bg-gray-50/80 transition-colors">
                          <td className="px-6 py-4">
                            <p className="font-semibold text-gray-900">{test.testTitle || test.title || test.name || 'Test'}</p>
                            {test.batch && <p className="text-xs text-gray-500">{test.batch}</p>}
                          </td>
                          <td className="px-6 py-4 font-medium text-gray-700">
                            {test.subject || '—'}
                          </td>
                          <td className="px-6 py-4 text-center font-medium text-gray-900">
                            {test.totalMarks ?? '—'}
                          </td>
                          <td className="px-6 py-4 text-center text-gray-600">
                            {test.passingMarks ?? '—'}
                          </td>
                          <td className="px-6 py-4 text-center font-medium text-gray-900">
                            {studentsCount}
                          </td>
                          <td className="px-6 py-4 text-center font-semibold text-primary-700">
                            {avgMarks}
                          </td>
                          <td className="px-6 py-4 text-center">
                            <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${
                              passRate >= 70
                                ? 'bg-emerald-100 text-emerald-700'
                                : passRate >= 50
                                  ? 'bg-amber-100 text-amber-700'
                                  : 'bg-red-100 text-red-700'
                            }`}>
                              {formatPercentage(passRate)}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}
          </div>

          {/* Footer count summary */}
          <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-200 text-xs text-gray-500 flex justify-between items-center">
            <span>Showing {filteredData.length} records</span>
            <span>EduPharma Reports Engine</span>
          </div>
        </div>
      )}
    </div>
  );
}
