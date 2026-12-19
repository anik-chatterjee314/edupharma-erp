import React, { useState, useRef } from 'react';
import { useApp } from '../../contexts/AppContext';
import { Plus, Download, Trash2, BookOpen, Search, X, Upload } from 'lucide-react';
import toast from 'react-hot-toast';

const CATEGORIES = ['Notes', 'Question Bank', 'Syllabus', 'Reference Book', 'Assignment', 'Other'];

export default function StudyMaterialManagement() {
  const { studyMaterials = [], addStudyMaterial, deleteStudyMaterial, refreshStudyMaterials, SUBJECTS = [], BATCHES = [], COURSES = [] } = useApp();
  const [showModal, setShowModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '', subjectId: '', batchId: '', courseId: '',
    category: 'Notes', topic: '', description: '',
  });
  const [file, setFile] = useState(null);
  const fileRef = useRef();

  const handleOpenModal = () => {
    setForm({
      title: '',
      subjectId: SUBJECTS[0]?.id || '',
      batchId: BATCHES[0]?.id || '',
      courseId: COURSES[0]?.id || '',
      category: 'Notes',
      topic: '',
      description: '',
    });
    setFile(null);
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this material?')) return;
    try {
      await deleteStudyMaterial(id);
      toast.success('Material deleted');
      if (refreshStudyMaterials) refreshStudyMaterials();
    } catch {
      toast.error('Failed to delete');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) { toast.error('Please select a file to upload'); return; }
    if (!form.title.trim()) { toast.error('Please enter a title'); return; }
    if (!form.subjectId) { toast.error('Please select a subject'); return; }
    if (!form.batchId) { toast.error('Please select a batch'); return; }
    if (!form.courseId) { toast.error('Please select a course'); return; }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      await addStudyMaterial(fd);
      toast.success('Material uploaded successfully');
      setShowModal(false);
      setFile(null);
      setForm({ title: '', subjectId: '', batchId: '', courseId: '', category: 'Notes', topic: '', description: '' });
      if (refreshStudyMaterials) refreshStudyMaterials();
    } catch (err) {
      toast.error(err?.message || 'Failed to upload material');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredMaterials = (studyMaterials || []).filter(m =>
    (m.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (m.subject?.name || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDownload = async (mat) => {
    try {
      const token = localStorage.getItem('edupharma_token');
      const response = await fetch(`/api/materials/${mat.id}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      let filename = mat.title || 'material';
      const ext = mat.fileType?.includes('pdf') ? '.pdf' : (mat.filePath ? ('.' + mat.filePath.split('.').pop()) : '');
      if (ext && !filename.toLowerCase().endsWith(ext.toLowerCase())) {
        filename += ext;
      }
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Downloaded ${mat.title}`);
    } catch (err) {
      toast.error(err.message || 'Failed to download material');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Study Materials</h1>
        <button onClick={handleOpenModal} className="bg-primary-600 hover:bg-primary-700 text-white rounded-lg px-4 py-2 flex items-center gap-2">
          <Plus size={20} /> Upload Material
        </button>
      </div>

      <div className="flex gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 text-gray-400" size={20} />
          <input
            type="text" placeholder="Search materials..."
            className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg"
            value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="px-6 py-3">Title</th>
              <th className="px-6 py-3">Subject</th>
              <th className="px-6 py-3">Batch</th>
              <th className="px-6 py-3">Category</th>
              <th className="px-6 py-3">Upload Date</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredMaterials.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-10 text-gray-400">
                  No study materials yet. Click "Upload Material" to add one.
                </td>
              </tr>
            ) : filteredMaterials.map(mat => (
              <tr key={mat.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 flex items-center gap-2 font-medium">
                  <BookOpen size={18} className="text-purple-500" /> {mat.title}
                </td>
                <td className="px-6 py-4">{mat.subject?.name || mat.subjectId}</td>
                <td className="px-6 py-4">{mat.batch?.name || mat.batchId}</td>
                <td className="px-6 py-4">{mat.category}</td>
                <td className="px-6 py-4 text-gray-500">
                  {mat.createdAt ? new Date(mat.createdAt).toLocaleDateString('en-IN') : '—'}
                </td>
                <td className="px-6 py-4 text-right flex justify-end gap-2">
                  <button onClick={() => handleDownload(mat)} title="Download" className="text-blue-500 hover:text-blue-700 p-1"><Download size={18} /></button>
                  <button onClick={() => handleDelete(mat.id)} title="Delete" className="text-red-500 hover:text-red-700 p-1"><Trash2 size={18} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Upload Study Material</h2>
              <button onClick={() => setShowModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                <input type="text" required placeholder="e.g. Pharmacology Unit 3 Notes" className="w-full border border-gray-300 rounded-md p-2 text-sm"
                  value={form.title} onChange={e => setForm(p => ({...p, title: e.target.value}))} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Subject *</label>
                  <select required className="w-full border border-gray-300 rounded-md p-2 text-sm"
                    value={form.subjectId} onChange={e => setForm(p => ({...p, subjectId: e.target.value}))}>
                    <option value="">Select Subject</option>
                    {SUBJECTS.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Batch *</label>
                  <select required className="w-full border border-gray-300 rounded-md p-2 text-sm"
                    value={form.batchId} onChange={e => setForm(p => ({...p, batchId: e.target.value}))}>
                    <option value="">Select Batch</option>
                    {BATCHES.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Course *</label>
                  <select required className="w-full border border-gray-300 rounded-md p-2 text-sm"
                    value={form.courseId} onChange={e => setForm(p => ({...p, courseId: e.target.value}))}>
                    <option value="">Select Course</option>
                    {COURSES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                  <select className="w-full border border-gray-300 rounded-md p-2 text-sm"
                    value={form.category} onChange={e => setForm(p => ({...p, category: e.target.value}))}>
                    {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Topic</label>
                <input type="text" placeholder="e.g. Drug interactions" className="w-full border border-gray-300 rounded-md p-2 text-sm"
                  value={form.topic} onChange={e => setForm(p => ({...p, topic: e.target.value}))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea rows={2} className="w-full border border-gray-300 rounded-md p-2 text-sm"
                  value={form.description} onChange={e => setForm(p => ({...p, description: e.target.value}))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">File *</label>
                <div
                  className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-primary-400"
                  onClick={() => fileRef.current?.click()}
                >
                  {file ? (
                    <div className="text-sm">
                      <p className="font-medium text-gray-800">{file.name}</p>
                      <p className="text-gray-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                    </div>
                  ) : (
                    <div className="text-gray-500 text-sm">
                      <Upload className="mx-auto mb-2 text-gray-400" size={28} />
                      <p>Click to select file (PDF, DOC, PPT, etc.)</p>
                    </div>
                  )}
                </div>
                <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,.png,.jpg" className="hidden"
                  onChange={e => setFile(e.target.files[0])} />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 border rounded-lg text-sm">Cancel</button>
                <button type="submit" disabled={submitting} className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm disabled:opacity-60">
                  {submitting ? 'Uploading...' : 'Upload Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
