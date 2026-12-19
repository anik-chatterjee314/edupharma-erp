import React, { useState, useMemo } from 'react';
import { useApp } from '../../contexts/AppContext';
import { api } from '../../services/api';
import { formatDate } from '../../utils/helpers';
import { 
  Plus, Edit, ListChecks, CheckCircle, Clock, Trash2, 
  Search, X, Award, Check, UserCheck, AlertCircle 
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function TestManagement() {
  const { tests = [], subjects = [], batches = [], students = [], addTest, publishTest, refreshTests } = useApp();
  
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showMarksModal, setShowMarksModal] = useState(false);
  const [selectedTest, setSelectedTest] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Create test form
  const [formData, setFormData] = useState({
    name: '',
    batchId: '',
    subjectId: '',
    date: new Date().toISOString().split('T')[0],
    maxMarks: 100,
    passingMarks: 40
  });

  // Marks entry state: { [studentId]: { marks: number, isAbsent: boolean } }
  const [marksEntries, setMarksEntries] = useState({});
  const [savingMarks, setSavingMarks] = useState(false);

  const filteredTests = useMemo(() => {
    if (!searchTerm.trim()) return tests;
    const term = searchTerm.toLowerCase().trim();
    return tests.filter(t => {
      const name = (t.name || '').toLowerCase();
      const subjectName = (t.subject?.name || t.subject || '').toLowerCase();
      const batchName = (t.batch?.name || t.batch || '').toLowerCase();
      return name.includes(term) || subjectName.includes(term) || batchName.includes(term);
    });
  }, [tests, searchTerm]);

  const handleOpenCreateModal = () => {
    setFormData({
      name: '',
      batchId: batches[0]?.id || '',
      subjectId: subjects[0]?.id || '',
      date: new Date().toISOString().split('T')[0],
      maxMarks: 100,
      passingMarks: 40
    });
    setShowCreateModal(true);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Please enter a test title');
      return;
    }
    if (!formData.batchId) {
      toast.error('Please select a batch');
      return;
    }
    if (!formData.subjectId) {
      toast.error('Please select a subject');
      return;
    }

    try {
      await addTest({
        name: formData.name.trim(),
        batchId: formData.batchId,
        subjectId: formData.subjectId,
        date: formData.date,
        maxMarks: Number(formData.maxMarks) || 100,
        passingMarks: Number(formData.passingMarks) || 40
      });
      toast.success('Test created successfully');
      setShowCreateModal(false);
    } catch (err) {
      toast.error(err.message || 'Failed to create test');
    }
  };

  const handleTogglePublish = async (test) => {
    try {
      if (publishTest) {
        await publishTest(test.id);
      } else {
        await api.patch(`/tests/${test.id}/publish`);
      }
      toast.success(test.published ? 'Test unpublished' : 'Test published to students');
    } catch (err) {
      toast.error(err.message || 'Failed to update publish state');
    }
  };

  const handleOpenMarksModal = async (test) => {
    setSelectedTest(test);
    // Find all students in this test's batch
    const batchStudents = students.filter(s => s.batchId === test.batchId || s.batch?.id === test.batchId);
    
    // Fetch existing marks if any
    let marksList = [];
    try {
      const res = await api.get(`/tests/${test.id}/results`);
      if (Array.isArray(res)) {
        marksList = res;
      } else if (res && Array.isArray(res.marks)) {
        marksList = res.marks;
      }
    } catch (e) {
      console.warn('Could not load existing marks:', e);
    }

    const initialMarks = {};
    batchStudents.forEach(s => {
      const match = marksList.find(m => m.studentId === s.id);
      initialMarks[s.id] = {
        marks: match ? (match.marks !== null && match.marks !== undefined ? match.marks : '') : '',
        isAbsent: match ? (match.isAbsent || match.status === 'ABSENT') : false
      };
    });

    setMarksEntries(initialMarks);
    setShowMarksModal(true);
  };

  const handleMarksSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTest) return;

    setSavingMarks(true);
    try {
      const batchStudents = students.filter(s => s.batchId === selectedTest.batchId || s.batch?.id === selectedTest.batchId);
      const marksPayload = batchStudents.map(s => {
        const entry = marksEntries[s.id] || { marks: 0, isAbsent: false };
        return {
          studentId: s.id,
          marks: entry.isAbsent ? 0 : (Number(entry.marks) || 0),
          isAbsent: Boolean(entry.isAbsent)
        };
      });

      await api.post(`/tests/${selectedTest.id}/marks`, { marks: marksPayload });
      toast.success('Marks recorded and ranks updated successfully');
      setShowMarksModal(false);
      if (refreshTests) {
        await refreshTests();
      }
    } catch (err) {
      toast.error(err.message || 'Failed to save marks');
    } finally {
      setSavingMarks(false);
    }
  };

  const handleDeleteTest = async (testId) => {
    if (!window.confirm('Are you sure you want to delete this test and its marks?')) return;
    try {
      await api.delete(`/tests/${testId}`);
      toast.success('Test deleted');
      window.location.reload();
    } catch (err) {
      toast.error(err.message || 'Failed to delete test');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Test & Examination Management</h1>
          <p className="text-sm text-gray-500 mt-1">Schedule tests, record student marks, auto-compute ranks, and publish results</p>
        </div>
        <button 
          onClick={handleOpenCreateModal}
          className="bg-primary-600 hover:bg-primary-700 text-white rounded-lg px-4 py-2.5 flex items-center gap-2 text-sm font-medium shadow-sm transition-colors"
        >
          <Plus size={18} /> Create Test
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
        <div className="relative">
          <Search size={18} className="absolute left-3 top-2.5 text-gray-400" />
          <input
            type="text"
            placeholder="Search by test name, subject, or batch..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 pr-4 py-2 w-full border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
      </div>

      {/* Tests Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600 border-b border-gray-200 font-medium">
            <tr>
              <th className="px-6 py-3.5">Test Name</th>
              <th className="px-6 py-3.5">Subject</th>
              <th className="px-6 py-3.5">Batch</th>
              <th className="px-6 py-3.5">Date</th>
              <th className="px-6 py-3.5">Max / Pass</th>
              <th className="px-6 py-3.5">Status</th>
              <th className="px-6 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredTests.map(test => {
              const subjectName = test.subject?.name || test.subject || '—';
              const batchName = test.batch?.name || test.batch || '—';
              const isPublished = Boolean(test.published);

              return (
                <tr key={test.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 font-medium text-gray-900">
                    {test.name}
                  </td>
                  <td className="px-6 py-4 text-gray-700">
                    <span className="bg-gray-100 text-gray-800 px-2.5 py-1 rounded-md text-xs font-medium">
                      {subjectName}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-gray-600 text-xs font-mono">
                    {batchName}
                  </td>
                  <td className="px-6 py-4 text-gray-500 text-xs">
                    {formatDate(test.date)}
                  </td>
                  <td className="px-6 py-4 text-xs font-mono text-gray-700">
                    <span className="font-semibold">{test.maxMarks || 100}</span>
                    <span className="text-gray-400"> / {test.passingMarks || 40}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                      isPublished ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {isPublished ? <CheckCircle size={12} /> : <Clock size={12} />}
                      {isPublished ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button 
                        onClick={() => handleOpenMarksModal(test)}
                        className="px-2.5 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-medium flex items-center gap-1 transition-colors"
                        title="Enter Student Marks"
                      >
                        <ListChecks size={15} /> Marks
                      </button>
                      <button 
                        onClick={() => handleTogglePublish(test)}
                        className={`p-1.5 rounded-lg text-xs transition-colors ${
                          isPublished ? 'text-amber-600 hover:bg-amber-50' : 'text-emerald-600 hover:bg-emerald-50'
                        }`}
                        title={isPublished ? 'Unpublish Test' : 'Publish Test to Students'}
                      >
                        <CheckCircle size={17} />
                      </button>
                      <button 
                        onClick={() => handleDeleteTest(test.id)}
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete Test"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredTests.length === 0 && (
              <tr>
                <td colSpan="7" className="px-6 py-12 text-center text-gray-500">
                  <Award className="mx-auto text-gray-300 mb-2" size={36} />
                  <p className="font-medium text-gray-700">No tests scheduled</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {searchTerm ? 'Try adjusting your search query' : 'Create your first exam or unit test using the button above'}
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Create Test Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 border border-gray-100 animate-in fade-in duration-200">
            <div className="flex justify-between items-center pb-3 border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-900">Create New Test</h2>
              <button onClick={() => setShowCreateModal(false)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 pt-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Test Title <span className="text-red-500">*</span>
                </label>
                <input 
                  type="text" 
                  placeholder="e.g. Sessional Examination I, Unit Test 1"
                  className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                  value={formData.name} 
                  onChange={e => setFormData({...formData, name: e.target.value})}
                  required 
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Batch <span className="text-red-500">*</span>
                  </label>
                  <select 
                    className="w-full border border-gray-300 rounded-lg p-2.5 text-sm bg-white focus:ring-2 focus:ring-primary-500 outline-none"
                    value={formData.batchId} 
                    onChange={e => setFormData({...formData, batchId: e.target.value})}
                    required
                  >
                    <option value="">-- Choose Batch --</option>
                    {batches.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Subject <span className="text-red-500">*</span>
                  </label>
                  <select 
                    className="w-full border border-gray-300 rounded-lg p-2.5 text-sm bg-white focus:ring-2 focus:ring-primary-500 outline-none"
                    value={formData.subjectId} 
                    onChange={e => setFormData({...formData, subjectId: e.target.value})}
                    required
                  >
                    <option value="">-- Choose Subject --</option>
                    {subjects.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Exam Date <span className="text-red-500">*</span>
                </label>
                <input 
                  type="date" 
                  className="w-full border border-gray-300 rounded-lg p-2.5 text-sm bg-white focus:ring-2 focus:ring-primary-500 outline-none"
                  value={formData.date} 
                  onChange={e => setFormData({...formData, date: e.target.value})}
                  required 
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Maximum Marks
                  </label>
                  <input 
                    type="number" 
                    min="1"
                    className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                    value={formData.maxMarks} 
                    onChange={e => setFormData({...formData, maxMarks: e.target.value})} 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Passing Marks
                  </label>
                  <input 
                    type="number" 
                    min="1"
                    className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                    value={formData.passingMarks} 
                    onChange={e => setFormData({...formData, passingMarks: e.target.value})} 
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-100">
                <button 
                  type="button" 
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm font-medium"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium shadow-sm transition-colors"
                >
                  Save Test
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enter Marks Modal */}
      {showMarksModal && selectedTest && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col p-6 border border-gray-100 animate-in fade-in duration-200">
            <div className="flex justify-between items-start pb-4 border-b border-gray-100">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Enter Student Marks</h2>
                <p className="text-xs text-gray-500 mt-1">
                  {selectedTest.name} | Batch: <span className="font-semibold">{selectedTest.batch?.name || selectedTest.batch}</span> | Max Marks: <span className="font-semibold">{selectedTest.maxMarks || 100}</span>
                </p>
              </div>
              <button onClick={() => setShowMarksModal(false)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleMarksSubmit} className="flex-1 flex flex-col overflow-hidden pt-4">
              <div className="flex-1 overflow-y-auto pr-1 space-y-2">
                {students.filter(s => s.batchId === selectedTest.batchId || s.batch?.id === selectedTest.batchId).map((student, idx) => {
                  const entry = marksEntries[student.id] || { marks: '', isAbsent: false };
                  return (
                    <div key={student.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-200 gap-4">
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-mono text-gray-400 w-5">{idx + 1}.</span>
                        <div>
                          <p className="text-sm font-medium text-gray-900">{student.name}</p>
                          <p className="text-xs text-gray-500 font-mono">{student.enrollmentNo || 'No ID'}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4">
                        <label className="flex items-center gap-1.5 text-xs text-gray-600 cursor-pointer">
                          <input 
                            type="checkbox"
                            checked={entry.isAbsent}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setMarksEntries(prev => ({
                                ...prev,
                                [student.id]: {
                                  marks: checked ? 0 : '',
                                  isAbsent: checked
                                }
                              }));
                            }}
                            className="rounded text-red-600 focus:ring-red-500 w-4 h-4 cursor-pointer"
                          />
                          Absent
                        </label>

                        <div className="w-24">
                          <input 
                            type="number"
                            min="0"
                            max={selectedTest.maxMarks || 100}
                            placeholder="Marks"
                            disabled={entry.isAbsent}
                            value={entry.marks}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMarksEntries(prev => ({
                                ...prev,
                                [student.id]: {
                                  ...prev[student.id],
                                  marks: val === '' ? '' : Math.min(Number(val), selectedTest.maxMarks || 100)
                                }
                              }));
                            }}
                            className="w-full border border-gray-300 rounded-lg p-2 text-center text-sm font-semibold focus:ring-2 focus:ring-primary-500 outline-none disabled:bg-gray-200 disabled:text-gray-400"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}

                {students.filter(s => s.batchId === selectedTest.batchId || s.batch?.id === selectedTest.batchId).length === 0 && (
                  <div className="text-center py-10 text-gray-500">
                    <AlertCircle className="mx-auto text-amber-500 mb-2" size={32} />
                    <p className="text-sm font-medium">No students registered in this batch yet</p>
                    <p className="text-xs text-gray-400 mt-1">Add students to batch "{selectedTest.batch?.name || selectedTest.batch}" to enter marks</p>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-100 mt-4">
                <button 
                  type="button" 
                  onClick={() => setShowMarksModal(false)}
                  disabled={savingMarks}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm font-medium"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={savingMarks}
                  className="px-5 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium shadow-sm transition-colors disabled:opacity-50"
                >
                  {savingMarks ? 'Saving...' : 'Save & Calculate Ranks'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
