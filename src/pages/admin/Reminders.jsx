import React, { useState } from 'react';
import { useApp } from '../../contexts/AppContext';
import { Plus, Bell, Check, Trash2, X, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';

const REMINDER_TYPES = ['Fee Due', 'Exam', 'Assignment', 'Attendance', 'General'];
const PRIORITY_OPTS = ['HIGH', 'MEDIUM', 'LOW'];

export default function Reminders() {
  const { students, reminders, addReminder, updateReminder, deleteReminder } = useApp();
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    studentId: '',
    title: '',
    type: 'General',
    dueDate: new Date().toISOString().split('T')[0],
    priority: 'MEDIUM',
    notes: '',
  });

  const handleComplete = async (id) => {
    try {
      await updateReminder(id, { status: 'COMPLETED' });
      toast.success('Marked as completed');
    } catch {
      toast.error('Failed to update reminder');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this reminder?')) return;
    try {
      await deleteReminder(id);
      toast.success('Reminder deleted');
    } catch {
      toast.error('Failed to delete reminder');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.studentId) { toast.error('Please select a student'); return; }
    if (!form.title.trim()) { toast.error('Please enter a title'); return; }
    setSubmitting(true);
    try {
      await addReminder(form);
      toast.success('Reminder created');
      setShowModal(false);
      setForm({ studentId: '', title: '', type: 'General', dueDate: new Date().toISOString().split('T')[0], priority: 'MEDIUM', notes: '' });
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create reminder');
    } finally {
      setSubmitting(false);
    }
  };

  const pending = (reminders || []).filter(r => r.status !== 'COMPLETED');
  const completed = (reminders || []).filter(r => r.status === 'COMPLETED');

  const priorityColor = (p) => {
    if (p === 'HIGH') return 'border-l-red-500 bg-red-50';
    if (p === 'MEDIUM') return 'border-l-amber-500 bg-amber-50';
    return 'border-l-blue-400 bg-blue-50';
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Reminders</h1>
        <button
          onClick={() => setShowModal(true)}
          className="bg-primary-600 hover:bg-primary-700 text-white rounded-lg px-4 py-2 flex items-center gap-2"
        >
          <Plus size={20} /> Create Reminder
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Pending */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Bell size={20} className="text-amber-500" /> Pending ({pending.length})
          </h2>
          {pending.length === 0 ? (
            <div className="text-gray-400 text-sm py-6 text-center border border-dashed rounded-xl">No pending reminders</div>
          ) : pending.map(rem => (
            <div key={rem.id} className={`bg-white p-4 rounded-xl shadow-sm border border-l-4 ${priorityColor(rem.priority)} flex justify-between items-start`}>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-bold text-gray-900">{rem.title}</h3>
                  {rem.priority === 'HIGH' && <AlertTriangle size={14} className="text-red-500" />}
                </div>
                <p className="text-xs text-gray-500 mb-1">Type: {rem.type} &nbsp;|&nbsp; Priority: {rem.priority}</p>
                <p className="text-sm text-gray-600">Due: <span className="font-medium">{rem.dueDate}</span></p>
                {rem.student && <p className="text-xs text-gray-500 mt-1">Student: {rem.student.name || rem.studentId}</p>}
                {rem.notes && <p className="text-sm text-gray-500 mt-2 italic">{rem.notes}</p>}
              </div>
              <div className="flex gap-2 ml-2 shrink-0">
                <button onClick={() => handleComplete(rem.id)} title="Mark Complete" className="text-emerald-600 p-1 hover:bg-emerald-50 rounded"><Check size={18} /></button>
                <button onClick={() => handleDelete(rem.id)} title="Delete" className="text-red-600 p-1 hover:bg-red-50 rounded"><Trash2 size={18} /></button>
              </div>
            </div>
          ))}
        </div>

        {/* Completed */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Check size={20} className="text-emerald-500" /> Completed ({completed.length})
          </h2>
          {completed.length === 0 ? (
            <div className="text-gray-400 text-sm py-6 text-center border border-dashed rounded-xl">No completed reminders</div>
          ) : completed.map(rem => (
            <div key={rem.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 opacity-70 flex justify-between items-start">
              <div>
                <h3 className="font-medium text-gray-600 line-through">{rem.title}</h3>
                <p className="text-xs text-gray-400">Due: {rem.dueDate} &nbsp;|&nbsp; {rem.type}</p>
              </div>
              <button onClick={() => handleDelete(rem.id)} className="text-red-400 hover:text-red-600 p-1"><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Create Reminder</h2>
              <button onClick={() => setShowModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Student *</label>
                <select required className="w-full border border-gray-300 rounded-md p-2 text-sm"
                  value={form.studentId} onChange={e => setForm(p => ({...p, studentId: e.target.value}))}>
                  <option value="">Select Student</option>
                  {(students || []).map(s => <option key={s.id} value={s.id}>{s.name} ({s.enrollmentNo})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                <input type="text" required placeholder="e.g. Fee payment due" className="w-full border border-gray-300 rounded-md p-2 text-sm"
                  value={form.title} onChange={e => setForm(p => ({...p, title: e.target.value}))} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                  <select className="w-full border border-gray-300 rounded-md p-2 text-sm"
                    value={form.type} onChange={e => setForm(p => ({...p, type: e.target.value}))}>
                    {REMINDER_TYPES.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Priority</label>
                  <select className="w-full border border-gray-300 rounded-md p-2 text-sm"
                    value={form.priority} onChange={e => setForm(p => ({...p, priority: e.target.value}))}>
                    {PRIORITY_OPTS.map(p => <option key={p}>{p}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Due Date *</label>
                <input type="date" required className="w-full border border-gray-300 rounded-md p-2 text-sm"
                  value={form.dueDate} onChange={e => setForm(p => ({...p, dueDate: e.target.value}))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea rows={3} placeholder="Additional notes..." className="w-full border border-gray-300 rounded-md p-2 text-sm"
                  value={form.notes} onChange={e => setForm(p => ({...p, notes: e.target.value}))} />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 border rounded-lg text-sm">Cancel</button>
                <button type="submit" disabled={submitting} className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm disabled:opacity-60">
                  {submitting ? 'Creating...' : 'Create Reminder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
