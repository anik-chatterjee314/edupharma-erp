import React, { useState, useMemo } from 'react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../utils/helpers';
import { 
  Users, UserCheck, IndianRupee, Clock, TrendingDown, 
  TrendingUp, CalendarCheck, FileText 
} from 'lucide-react';
import { 
  BarChart, Bar, LineChart, Line, PieChart, Pie, AreaChart, Area, 
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell
} from 'recharts';

export default function Dashboard() {
  const { students = [], payments = [], expenses = [], attendance = [], tests = [], income = [] } = useApp();
  const [dateFilter, setDateFilter] = useState('This Month');

  // Real calculations
  const totalStudents = students.length;
  const activeStudents = students.filter(s => s.status === 'ACTIVE').length;
  const feesCollected = payments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
  
  const totalObligation = students.reduce((acc, s) => acc + (Number(s.totalFees) || 0), 0);
  const pendingFees = Math.max(0, totalObligation - feesCollected);
  
  const totalExpenses = expenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  const otherIncome = income.reduce((acc, i) => acc + (Number(i.amount) || 0), 0);
  const totalIncome = otherIncome + feesCollected;
  const netBalance = totalIncome - totalExpenses;
  const testsConducted = tests.length;

  const avgAttendance = useMemo(() => {
    if (!attendance || attendance.length === 0) return '—';
    const present = attendance.filter(a => a.status === 'PRESENT').length;
    return Math.round((present / attendance.length) * 100) + '%';
  }, [attendance]);

  const barData = useMemo(() => {
    const monthMap = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toLocaleString('default', { month: 'short' });
      monthMap[key] = { name: key, amount: 0 };
    }
    payments.forEach(p => {
      if (p.date) {
        const m = new Date(p.date).toLocaleString('default', { month: 'short' });
        if (monthMap[m]) monthMap[m].amount += (Number(p.amount) || 0);
      }
    });
    return Object.values(monthMap);
  }, [payments]);

  const lineData = useMemo(() => {
    const dateMap = {};
    attendance.forEach(a => {
      if (a.date) {
        if (!dateMap[a.date]) dateMap[a.date] = { total: 0, present: 0 };
        dateMap[a.date].total += 1;
        if (a.status === 'PRESENT') dateMap[a.date].present += 1;
      }
    });
    const sortedDates = Object.keys(dateMap).sort().slice(-7);
    if (sortedDates.length === 0) {
      return [{ name: 'No data', percent: 0 }];
    }
    return sortedDates.map(d => ({
      name: d.slice(5),
      percent: Math.round((dateMap[d].present / dateMap[d].total) * 100)
    }));
  }, [attendance]);

  const pieData = useMemo(() => {
    if (!students || students.length === 0) {
      return [
        { name: 'No Data', value: 1, color: '#e2e8f0' }
      ];
    }
    const paid = students.filter(s => {
      const pTotal = payments.filter(p => p.studentId === s.id).reduce((sum, p) => sum + (p.amount || 0), 0);
      return (s.totalFees || 0) > 0 && pTotal >= (s.totalFees || 0);
    }).length;
    const partial = students.filter(s => {
      const pTotal = payments.filter(p => p.studentId === s.id).reduce((sum, p) => sum + (p.amount || 0), 0);
      return pTotal > 0 && pTotal < (s.totalFees || 0);
    }).length;
    const pending = students.filter(s => {
      const pTotal = payments.filter(p => p.studentId === s.id).reduce((sum, p) => sum + (p.amount || 0), 0);
      return pTotal === 0 && (s.totalFees || 0) > 0;
    }).length;

    const total = paid + partial + pending;
    if (total === 0) {
      return [{ name: 'No Fees Assigned', value: 1, color: '#cbd5e1' }];
    }

    return [
      { name: 'Paid', value: paid, color: '#10b981' },
      { name: 'Partial', value: partial, color: '#f59e0b' },
      { name: 'Pending', value: pending, color: '#ef4444' }
    ].filter(item => item.value > 0);
  }, [students, payments]);

  const areaData = useMemo(() => {
    const monthMap = {};
    const now = new Date();
    for (let i = 3; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toLocaleString('default', { month: 'short' });
      monthMap[key] = { name: key, income: 0, expense: 0 };
    }

    payments.forEach(p => {
      if (p.date) {
        const m = new Date(p.date).toLocaleString('default', { month: 'short' });
        if (monthMap[m]) monthMap[m].income += (Number(p.amount) || 0);
      }
    });

    income.forEach(i => {
      if (i.date) {
        const m = new Date(i.date).toLocaleString('default', { month: 'short' });
        if (monthMap[m]) monthMap[m].income += (Number(i.amount) || 0);
      }
    });

    expenses.forEach(e => {
      if (e.date) {
        const m = new Date(e.date).toLocaleString('default', { month: 'short' });
        if (monthMap[m]) monthMap[m].expense += (Number(e.amount) || 0);
      }
    });

    return Object.values(monthMap);
  }, [payments, income, expenses]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">Real-time overview of EduPharma Academy</p>
        </div>
        <div className="flex gap-2">
          {['This Month', 'Last Month', 'This Quarter', 'This Year'].map(f => (
            <button 
              key={f}
              onClick={() => setDateFilter(f)}
              className={`px-3 py-1 text-xs font-medium rounded-lg border transition-colors ${
                dateFilter === f ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<Users className="text-blue-500" />} title="Total Students" value={totalStudents} />
        <StatCard icon={<UserCheck className="text-emerald-500" />} title="Active Students" value={activeStudents} />
        <StatCard icon={<IndianRupee className="text-emerald-600" />} title="Fees Collected" value={formatCurrency(feesCollected)} />
        <StatCard icon={<Clock className="text-amber-500" />} title="Pending Fees" value={formatCurrency(pendingFees)} />
        <StatCard icon={<TrendingDown className="text-red-500" />} title="Total Expenses" value={formatCurrency(totalExpenses)} />
        <StatCard icon={<TrendingUp className="text-emerald-500" />} title="Net Balance" value={formatCurrency(netBalance)} />
        <StatCard icon={<CalendarCheck className="text-purple-500" />} title="Avg Attendance" value={avgAttendance} />
        <StatCard icon={<FileText className="text-indigo-500" />} title="Tests Conducted" value={testsConducted} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Fee Collection */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Monthly Fee Collection</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" textAnchor="end" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Collection']} />
                <Bar dataKey="amount" fill="#0891b2" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Attendance Trend */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Recent Attendance Trend (%)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lineData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => [`${value}%`, 'Present Rate']} />
                <Line type="monotone" dataKey="percent" stroke="#8b5cf6" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Fee Status Breakdown */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Fee Status Breakdown</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie 
                  data={pieData} 
                  cx="50%" 
                  cy="50%" 
                  innerRadius={55} 
                  outerRadius={80} 
                  paddingAngle={pieData.length > 1 ? 5 : 0} 
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value, name) => [`${value} students`, name]} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cash Flow */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Cash Flow: Income vs Expenses</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={areaData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => [`₹${Number(value).toLocaleString('en-IN')}`]} />
                <Area type="monotone" dataKey="income" name="Income" stroke="#10b981" fill="#10b981" fillOpacity={0.25} />
                <Area type="monotone" dataKey="expense" name="Expenses" stroke="#ef4444" fill="#ef4444" fillOpacity={0.25} />
                <Legend />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, title, value }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 flex items-center gap-4">
      <div className="p-3 bg-gray-50 rounded-xl">{icon}</div>
      <div>
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{title}</p>
        <p className="text-xl font-bold text-gray-900 mt-0.5">{value}</p>
      </div>
    </div>
  );
}
