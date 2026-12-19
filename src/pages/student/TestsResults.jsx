import React, { useMemo, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useApp } from '../../contexts/AppContext';
import { formatDate, formatPercentage } from '../../utils/helpers';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import toast from 'react-hot-toast';
import { Award, Printer, TrendingUp, CheckCircle, XCircle, FileText } from 'lucide-react';

const TestsResults = () => {
  const { user } = useAuth();
  const { tests } = useApp();
  const [showFullReport, setShowFullReport] = useState(false);

  // Get published tests and find this student's marks in each
  const studentTests = useMemo(() => {
    if (!user) return [];
    const sId = user.studentId || user.student?.id || user.id;
    return (tests || [])
      .filter(t => t.published)
      .map(test => {
        const markEntry = (test.marks || []).find(m => m.studentId === sId);
        const obtained = markEntry?.marks ?? 0;
        const absent = markEntry?.status === 'ABSENT' || !markEntry;
        const percentage = test.maxMarks > 0 && !absent ? (obtained / test.maxMarks) * 100 : 0;
        const passed = !absent && percentage >= (test.passingMarks ? (test.passingMarks / test.maxMarks) * 100 : 40);
        return {
          id: test.id,
          name: test.name,
          subject: test.subject?.name || '—',
          date: test.date,
          maxMarks: test.maxMarks,
          passingMarks: test.passingMarks,
          obtained: absent ? null : obtained,
          percentage: absent ? 0 : percentage,
          absent,
          result: absent ? 'ABSENT' : passed ? 'PASS' : 'FAIL',
          rank: markEntry?.rank || null,
        };
      })
      .sort((a, b) => (b.date > a.date ? 1 : -1));
  }, [tests, user]);

  const testSummary = useMemo(() => {
    const taken = studentTests.filter(t => !t.absent);
    const total = studentTests.length;
    const avgPercentage = taken.length > 0 ? taken.reduce((s, t) => s + t.percentage, 0) / taken.length : 0;
    const best = taken.length > 0 ? Math.max(...taken.map(t => t.percentage)) : 0;
    const lowest = taken.length > 0 ? Math.min(...taken.map(t => t.percentage)) : 0;
    const passed = taken.filter(t => t.result === 'PASS').length;
    return { total, taken: taken.length, avgPercentage, best, lowest, passed };
  }, [studentTests]);

  const chartData = useMemo(() =>
    [...studentTests].reverse()
      .filter(t => !t.absent)
      .map(t => ({ name: t.name.length > 10 ? t.name.substring(0, 10) + '…' : t.name, percentage: parseFloat(t.percentage.toFixed(1)) })),
    [studentTests]
  );

  const getStatusBadge = (result) => {
    if (result === 'PASS') return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800"><CheckCircle size={12} /> Pass</span>;
    if (result === 'FAIL') return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800"><XCircle size={12} /> Fail</span>;
    return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">Absent</span>;
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tests & Results</h1>
          <p className="text-gray-600">Track your academic performance and test scores.</p>
        </div>
        <button
          onClick={() => setShowFullReport(!showFullReport)}
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
        >
          <FileText size={18} />
          <span>{showFullReport ? 'Hide Report Card' : 'View Report Card'}</span>
        </button>
      </div>

      {!showFullReport ? (
        <div className="space-y-6 print:hidden">
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 text-center">
              <p className="text-sm text-gray-500 mb-1">Average Score</p>
              <p className="text-2xl font-bold text-gray-900">{formatPercentage(testSummary.avgPercentage)}</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 text-center">
              <p className="text-sm text-gray-500 mb-1">Best Score</p>
              <p className="text-2xl font-bold text-emerald-600">{formatPercentage(testSummary.best)}</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 text-center">
              <p className="text-sm text-gray-500 mb-1">Tests Taken</p>
              <p className="text-2xl font-bold text-gray-900">{testSummary.taken} / {testSummary.total}</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 text-center">
              <p className="text-sm text-gray-500 mb-1">Tests Passed</p>
              <p className="text-2xl font-bold text-primary-600">{testSummary.passed}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="p-6 border-b border-gray-200">
                  <h3 className="text-lg font-semibold text-gray-900">Test Results</h3>
                </div>
                {studentTests.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-50 border-b border-gray-200 text-sm font-medium text-gray-600">
                          <th className="py-3 px-4">Test Name</th>
                          <th className="py-3 px-4">Subject</th>
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4 text-center">Marks</th>
                          <th className="py-3 px-4 text-center">Score %</th>
                          <th className="py-3 px-4 text-right">Result</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 text-sm">
                        {studentTests.map((test) => (
                          <tr key={test.id} className="hover:bg-gray-50 transition-colors">
                            <td className="py-3 px-4 font-medium text-gray-900">{test.name}</td>
                            <td className="py-3 px-4 text-gray-500">{test.subject}</td>
                            <td className="py-3 px-4 text-gray-600">{formatDate(test.date)}</td>
                            <td className="py-3 px-4 text-center">
                              {test.absent ? '—' : <span className="font-medium">{test.obtained} <span className="text-gray-400 font-normal">/ {test.maxMarks}</span></span>}
                            </td>
                            <td className="py-3 px-4 text-center">
                              {test.absent ? '—' : <span className="font-bold text-gray-900">{formatPercentage(test.percentage)}</span>}
                            </td>
                            <td className="py-3 px-4 text-right">{getStatusBadge(test.result)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Award className="mx-auto text-gray-300 mb-3" size={48} />
                    <p className="text-gray-500">No published tests yet. Check back later.</p>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 h-fit">
              <h3 className="text-lg font-semibold text-gray-900 mb-6 flex items-center gap-2">
                <TrendingUp size={20} className="text-primary-600" />
                Performance Trend
              </h3>
              {chartData.length > 1 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 5, right: 10, bottom: 20, left: -20 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#6b7280', fontSize: 10 }} angle={-45} textAnchor="end" height={60} />
                      <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: '#6b7280', fontSize: 12 }} />
                      <Tooltip contentStyle={{ borderRadius: '0.5rem', border: '1px solid #e5e7eb' }} formatter={(v) => [`${v}%`, 'Score']} />
                      <Line type="monotone" dataKey="percentage" stroke="#0891b2" strokeWidth={3} dot={{ r: 4, fill: '#fff', stroke: '#0891b2', strokeWidth: 2 }} activeDot={{ r: 6, fill: '#0891b2', stroke: '#fff', strokeWidth: 2 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex flex-col items-center justify-center text-gray-500 text-sm text-center">
                  <TrendingUp size={32} className="text-gray-300 mb-2" />
                  <p>Not enough data to show trend.</p>
                  <p>Take more tests to see your progress.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Printable Report Card */
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
          <div className="flex justify-end gap-3 mb-6 print:hidden">
            <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700">
              <Printer size={18} /> Print Report
            </button>
          </div>

          <div className="text-center border-b-2 border-gray-900 pb-6 mb-6">
            <div className="w-16 h-16 bg-primary-600 text-white rounded-full flex items-center justify-center mx-auto mb-3 text-2xl font-bold">EP</div>
            <h1 className="text-2xl font-bold text-gray-900 uppercase tracking-wider">EduPharma Group Pharmacy Academy</h1>
            <p className="text-gray-600 mt-1">Nagpur, Maharashtra, India</p>
            <div className="mt-4 inline-block bg-gray-100 px-6 py-2 rounded-full border border-gray-300">
              <h2 className="text-lg font-bold text-gray-900 uppercase">Academic Report Card</h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 mb-8 border border-gray-300 rounded-lg p-6">
            <div className="space-y-3 text-sm">
              <div className="flex"><span className="w-36 font-bold text-gray-700">Student Name:</span> <span className="font-medium">{user.name}</span></div>
              <div className="flex"><span className="w-36 font-bold text-gray-700">Enrollment No:</span> <span className="font-medium">{user.enrollmentNo}</span></div>
              <div className="flex"><span className="w-36 font-bold text-gray-700">Academic Year:</span> <span className="font-medium">{user.academicYear}</span></div>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex"><span className="w-36 font-bold text-gray-700">Email:</span> <span className="font-medium">{user.email}</span></div>
              <div className="flex"><span className="w-36 font-bold text-gray-700">Average Score:</span> <span className="font-bold text-primary-700">{formatPercentage(testSummary.avgPercentage)}</span></div>
              <div className="flex"><span className="w-36 font-bold text-gray-700">Overall Result:</span> <span className={`font-bold ${testSummary.avgPercentage >= 40 ? 'text-emerald-600' : 'text-red-600'}`}>{testSummary.avgPercentage >= 40 ? 'PASS' : 'FAIL'}</span></div>
            </div>
          </div>

          <table className="w-full text-left border-collapse border border-gray-300 text-sm mb-8">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-gray-300 py-3 px-4 text-center w-10">Sr.</th>
                <th className="border border-gray-300 py-3 px-4">Test Name</th>
                <th className="border border-gray-300 py-3 px-4">Subject</th>
                <th className="border border-gray-300 py-3 px-4 text-center">Date</th>
                <th className="border border-gray-300 py-3 px-4 text-center">Max</th>
                <th className="border border-gray-300 py-3 px-4 text-center">Obtained</th>
                <th className="border border-gray-300 py-3 px-4 text-center">Result</th>
              </tr>
            </thead>
            <tbody>
              {studentTests.map((test, idx) => (
                <tr key={test.id} className="hover:bg-gray-50">
                  <td className="border border-gray-300 py-2 px-4 text-center">{idx + 1}</td>
                  <td className="border border-gray-300 py-2 px-4 font-medium">{test.name}</td>
                  <td className="border border-gray-300 py-2 px-4">{test.subject}</td>
                  <td className="border border-gray-300 py-2 px-4 text-center">{formatDate(test.date)}</td>
                  <td className="border border-gray-300 py-2 px-4 text-center">{test.maxMarks}</td>
                  <td className="border border-gray-300 py-2 px-4 text-center font-bold">{test.absent ? 'AB' : test.obtained}</td>
                  <td className={`border border-gray-300 py-2 px-4 text-center font-bold ${test.result === 'PASS' ? 'text-emerald-600' : test.result === 'FAIL' ? 'text-red-600' : 'text-gray-500'}`}>{test.result}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-between items-end pt-16 border-t border-gray-200">
            <div className="text-center"><div className="border-b border-gray-400 w-48 mb-2"></div><p className="text-sm font-bold text-gray-900">Class Teacher</p></div>
            <div className="text-center"><div className="border-b border-gray-400 w-48 mb-2"></div><p className="text-sm font-bold text-gray-900">Principal</p></div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TestsResults;
