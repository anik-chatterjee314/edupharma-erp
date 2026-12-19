import React, { useState, useMemo } from 'react';
import { useApp } from '../../contexts/AppContext';
import toast from 'react-hot-toast';
import { Check, X, Save, Calendar, History, RefreshCw, UserCheck, UserX, Users } from 'lucide-react';
import { api } from '../../services/api';

export default function AttendanceManagement() {
  const { students = [], BATCHES = [], SUBJECTS = [] } = useApp();
  const [selectedBatch, setSelectedBatch] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendanceData, setAttendanceData] = useState({});
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL, ACTIVE, PASSOUT

  // Filter students by selected batch ID and optional status filter
  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      const matchBatch = s.batchId === selectedBatch || s.batch?.id === selectedBatch;
      if (!matchBatch) return false;
      if (statusFilter === 'ALL') return true;
      if (statusFilter === 'ACTIVE') return s.status === 'ACTIVE' || !s.status;
      if (statusFilter === 'PASSOUT') return s.status === 'PASSOUT' || s.status === 'ALUMNI';
      return true;
    });
  }, [students, selectedBatch, statusFilter]);

  const setDatePreset = (daysAgo) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    setSelectedDate(d.toISOString().split('T')[0]);
    setIsLoaded(false);
  };

  const handleLoad = async () => {
    if (!selectedBatch) { toast.error('Please select a batch'); return; }
    if (!selectedSubject) { toast.error('Please select a subject'); return; }
    if (!selectedDate) { toast.error('Please choose a date'); return; }

    setLoadingExisting(true);
    try {
      // Check if attendance already exists for this batch, subject, and date
      const existing = await api.get(`/attendance/batch/${selectedBatch}?subjectId=${selectedSubject}&date=${selectedDate}`).catch(() => []);
      
      const data = {};
      const existingMap = {};
      if (Array.isArray(existing)) {
        existing.forEach(rec => {
          existingMap[rec.studentId] = rec.status;
        });
      }

      filteredStudents.forEach(s => {
        data[s.id] = existingMap[s.id] || 'PRESENT';
      });

      setAttendanceData(data);
      setIsLoaded(true);

      if (Array.isArray(existing) && existing.length > 0) {
        toast.success(`Loaded saved attendance for ${selectedDate} (${existing.length} records)`);
      } else {
        toast.success(`Loaded ${filteredStudents.length} students for ${selectedDate}`);
      }
    } catch (e) {
      console.error(e);
      const data = {};
      filteredStudents.forEach(s => { data[s.id] = 'PRESENT'; });
      setAttendanceData(data);
      setIsLoaded(true);
    } finally {
      setLoadingExisting(false);
    }
  };

  const toggleStatus = (id, status) => {
    setAttendanceData(prev => ({ ...prev, [id]: status }));
  };

  const markAll = (status) => {
    const data = {};
    filteredStudents.forEach(s => { data[s.id] = status; });
    setAttendanceData(data);
  };

  const presentCount = Object.values(attendanceData).filter(st => st === 'PRESENT').length;
  const absentCount = Object.values(attendanceData).filter(st => st === 'ABSENT').length;

  const handleSave = async () => {
    if (!selectedSubject) { toast.error('Please select a subject'); return; }
    if (!selectedDate) { toast.error('Please choose a date'); return; }
    setSaving(true);
    try {
      const records = Object.entries(attendanceData).map(([studentId, status]) => ({
        studentId,
        subjectId: selectedSubject,
        date: selectedDate,
        status,
      }));
      await api.post('/attendance/mark', { records });
      toast.success(`Attendance for ${selectedDate} saved successfully!`);
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Failed to save attendance');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Attendance Management</h1>
        <p className="text-sm text-gray-500 mt-1">
          Record, edit, and backfill attendance for today, past dates, or historical pass-out batches.
        </p>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        {/* Quick Date Presets */}
        <div className="flex flex-wrap items-center gap-2 mb-4 pb-4 border-b border-gray-100">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-1 mr-1">
            <History size={14} /> Quick Date:
          </span>
          <button
            type="button"
            onClick={() => setDatePreset(0)}
            className={`px-3 py-1 text-xs font-medium rounded-lg border transition-colors ${
              selectedDate === new Date().toISOString().split('T')[0]
                ? 'bg-primary-50 text-primary-700 border-primary-300'
                : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
            }`}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setDatePreset(1)}
            className="px-3 py-1 text-xs font-medium rounded-lg border bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100 transition-colors"
          >
            Yesterday
          </button>
          <button
            type="button"
            onClick={() => setDatePreset(2)}
            className="px-3 py-1 text-xs font-medium rounded-lg border bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100 transition-colors"
          >
            2 Days Ago
          </button>
          <button
            type="button"
            onClick={() => setDatePreset(7)}
            className="px-3 py-1 text-xs font-medium rounded-lg border bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100 transition-colors"
          >
            1 Week Ago
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1.5">
              <Calendar size={16} className="text-primary-600" />
              Attendance Date
            </label>
            <input
              type="date"
              className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 outline-none"
              value={selectedDate}
              onChange={e => {
                setSelectedDate(e.target.value);
                setIsLoaded(false);
              }}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Batch</label>
            <select
              className="w-full border border-gray-300 rounded-lg p-2.5 text-sm bg-white focus:ring-2 focus:ring-primary-500 outline-none"
              value={selectedBatch}
              onChange={e => { setSelectedBatch(e.target.value); setIsLoaded(false); }}
            >
              <option value="">Select Batch</option>
              {BATCHES.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
            <select
              className="w-full border border-gray-300 rounded-lg p-2.5 text-sm bg-white focus:ring-2 focus:ring-primary-500 outline-none"
              value={selectedSubject}
              onChange={e => { setSelectedSubject(e.target.value); setIsLoaded(false); }}
            >
              <option value="">Select Subject</option>
              {SUBJECTS.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={handleLoad}
              disabled={loadingExisting}
              className="px-4 py-2.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 w-full flex items-center justify-center gap-2 text-sm font-medium disabled:opacity-60 transition-colors shadow-sm"
            >
              {loadingExisting ? (
                <>
                  <RefreshCw size={16} className="animate-spin" /> Loading...
                </>
              ) : (
                'Load Students'
              )}
            </button>
          </div>
        </div>

        {isLoaded && filteredStudents.length > 0 && (
          <div className="mt-6 border-t border-gray-100 pt-6">
            {/* Summary Counters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="text-gray-500" size={18} />
                  <span className="text-xs font-semibold text-gray-600">Total Enrolled</span>
                </div>
                <span className="text-lg font-bold text-gray-900">{filteredStudents.length}</span>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserCheck className="text-emerald-600" size={18} />
                  <span className="text-xs font-semibold text-emerald-800">Present</span>
                </div>
                <span className="text-lg font-bold text-emerald-700">{presentCount}</span>
              </div>
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserX className="text-red-600" size={18} />
                  <span className="text-xs font-semibold text-red-800">Absent</span>
                </div>
                <span className="text-lg font-bold text-red-700">{absentCount}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                  <span>Marking Date:</span>
                  <span className="bg-primary-50 text-primary-700 px-2.5 py-1 rounded-md text-sm font-mono font-bold">{selectedDate}</span>
                </h3>
                {/* Status Filter */}
                <select
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value)}
                  className="text-xs border border-gray-300 rounded-lg px-2 py-1 bg-white text-gray-700 outline-none"
                >
                  <option value="ALL">All Students</option>
                  <option value="ACTIVE">Active Only</option>
                  <option value="PASSOUT">Pass Out / Alumni</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button onClick={() => markAll('PRESENT')} className="text-xs px-3.5 py-1.5 bg-emerald-100 text-emerald-700 hover:bg-emerald-200 font-medium rounded-lg transition-colors">
                  All Present
                </button>
                <button onClick={() => markAll('ABSENT')} className="text-xs px-3.5 py-1.5 bg-red-100 text-red-700 hover:bg-red-200 font-medium rounded-lg transition-colors">
                  All Absent
                </button>
              </div>
            </div>

            <div className="border border-gray-200 rounded-xl overflow-hidden shadow-xs">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Enrollment No</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Attendance Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {filteredStudents.map(student => (
                    <tr key={student.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-4 py-3 font-medium text-gray-900">{student.name}</td>
                      <td className="px-4 py-3 text-gray-500 font-mono text-xs">{student.enrollmentNo}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          student.status === 'PASSOUT' 
                            ? 'bg-purple-100 text-purple-700' 
                            : student.status === 'INACTIVE' 
                            ? 'bg-gray-100 text-gray-600' 
                            : 'bg-emerald-100 text-emerald-700'
                        }`}>
                          {student.status || 'ACTIVE'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => toggleStatus(student.id, 'PRESENT')}
                            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${
                              attendanceData[student.id] === 'PRESENT'
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                : 'bg-white text-gray-600 border-gray-300 hover:border-emerald-400'
                            }`}
                          >
                            <Check size={14} /> Present
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleStatus(student.id, 'ABSENT')}
                            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${
                              attendanceData[student.id] === 'ABSENT'
                                ? 'bg-red-600 text-white border-red-600 shadow-xs'
                                : 'bg-white text-gray-600 border-gray-300 hover:border-red-400'
                            }`}
                          >
                            <X size={14} /> Absent
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-6 py-2.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 flex items-center gap-2 text-sm font-medium shadow-sm disabled:opacity-60 transition-colors"
              >
                <Save size={18} />
                {saving ? 'Saving...' : `Save Attendance (${selectedDate})`}
              </button>
            </div>
          </div>
        )}

        {isLoaded && filteredStudents.length === 0 && (
          <div className="py-8 text-center text-gray-500">
            No students found for this batch and status filter.
          </div>
        )}
      </div>
    </div>
  );
}
