import React, { useState, useMemo, useRef } from 'react';
import { useApp } from '../../contexts/AppContext';
import { api } from '../../services/api';
import { formatDate, getFileSizeString } from '../../utils/helpers';
import { 
  Plus, Download, Trash2, FileText, Search, Filter, 
  CheckCircle, Clock, X, UploadCloud, File, Image, AlertCircle,
  Eye, Check, RefreshCw
} from 'lucide-react';
import toast from 'react-hot-toast';

const CATEGORIES = [
  'Identity Proof',
  '10th Marksheet',
  '12th Marksheet',
  'Transfer Certificate',
  'Migration Certificate',
  'Caste Certificate',
  'Domicile Certificate',
  'Allotment Letter',
  'Medical Certificate',
  'Other'
];

const QUICK_TITLES = [
  'Aadhar Card',
  '10th Marksheet',
  '12th Marksheet',
  'Transfer Certificate (TC)',
  'Migration Certificate',
  'Domicile Certificate'
];

export default function DocumentManagement() {
  const { documents = [], students = [], addDocument, deleteDocument, refreshDocuments } = useApp();
  
  const [showModal, setShowModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStudentFilter, setSelectedStudentFilter] = useState('');
  
  // Upload modal state
  const [uploadStudentId, setUploadStudentId] = useState('');
  const [uploadName, setUploadName] = useState('');
  const [uploadCategory, setUploadCategory] = useState('Identity Proof');
  const [uploadStatus, setUploadStatus] = useState('VERIFIED');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  
  const fileInputRef = useRef(null);

  // Filtered documents
  const filteredDocs = useMemo(() => {
    return documents.filter(doc => {
      // Category filter
      if (selectedCategory && doc.category !== selectedCategory) {
        return false;
      }
      
      // Student filter
      if (selectedStudentFilter && doc.studentId !== selectedStudentFilter) {
        return false;
      }
      
      // Search term
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        const docName = (doc.name || '').toLowerCase();
        const studentName = (doc.student?.name || '').toLowerCase();
        const studentEnroll = (doc.student?.enrollmentNo || '').toLowerCase();
        const category = (doc.category || '').toLowerCase();
        
        return docName.includes(term) || 
               studentName.includes(term) || 
               studentEnroll.includes(term) ||
               category.includes(term);
      }
      
      return true;
    });
  }, [documents, selectedCategory, selectedStudentFilter, searchTerm]);

  // Statistics
  const totalDocs = documents.length;
  const verifiedDocs = documents.filter(d => (d.status || '').toUpperCase() === 'VERIFIED').length;
  const pendingDocs = documents.filter(d => (d.status || '').toUpperCase() === 'PENDING').length;

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleOpenModal = () => {
    setUploadStudentId(students[0]?.id || '');
    setUploadName('');
    setUploadCategory('Identity Proof');
    setUploadStatus('VERIFIED');
    setSelectedFile(null);
    setShowModal(true);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();

    if (!uploadStudentId) {
      toast.error('Please select a student');
      return;
    }
    if (!uploadName.trim()) {
      toast.error('Please enter a document title');
      return;
    }
    if (!selectedFile) {
      toast.error('Please select a file to upload');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('studentId', uploadStudentId);
      formData.append('name', uploadName.trim());
      formData.append('category', uploadCategory);
      formData.append('status', uploadStatus);
      formData.append('file', selectedFile);

      await addDocument(formData);
      toast.success('Document uploaded successfully');
      setShowModal(false);
      if (refreshDocuments) refreshDocuments();
    } catch (err) {
      console.error(err);
      toast.error(err.message || 'Failed to upload document');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete "${name || 'this document'}"?`)) {
      return;
    }
    try {
      await deleteDocument(id);
      toast.success('Document deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete document');
    }
  };

  const handleDownload = async (doc) => {
    try {
      const token = localStorage.getItem('edupharma_token');
      const response = await fetch(`/api/documents/${doc.id}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      let filename = doc.name || 'document';
      const ext = doc.fileType?.includes('pdf') ? '.pdf' : (doc.filePath ? ('.' + doc.filePath.split('.').pop()) : '');
      if (ext && !filename.toLowerCase().endsWith(ext.toLowerCase())) {
        filename += ext;
      }
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Downloaded ${doc.name}`);
    } catch (err) {
      toast.error(err.message || 'Failed to download document');
    }
  };

  const handleToggleStatus = async (doc) => {
    const nextStatus = doc.status === 'VERIFIED' ? 'PENDING' : 'VERIFIED';
    try {
      await api.patch(`/documents/${doc.id}/status`, { status: nextStatus });
      toast.success(`Marked as ${nextStatus}`);
      if (refreshDocuments) refreshDocuments();
    } catch (err) {
      toast.error(err.message || 'Failed to update status');
    }
  };

  const getDocIcon = (type = '') => {
    const lower = (type || '').toLowerCase();
    if (lower.includes('pdf')) return <FileText size={20} className="text-red-500" />;
    if (lower.includes('image') || lower.includes('png') || lower.includes('jpg') || lower.includes('jpeg')) {
      return <Image size={20} className="text-blue-500" />;
    }
    return <File size={20} className="text-gray-500" />;
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Student Documents</h1>
          <p className="text-sm text-gray-500 mt-1">Upload, verify, and manage verified documents for all students</p>
        </div>
        <button 
          onClick={handleOpenModal}
          className="bg-primary-600 hover:bg-primary-700 text-white rounded-lg px-4 py-2.5 flex items-center gap-2 text-sm font-medium shadow-sm transition-colors"
        >
          <Plus size={18} /> Upload Document
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Total Documents</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{totalDocs}</p>
          </div>
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <FileText size={22} />
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Verified</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">{verifiedDocs}</p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <CheckCircle size={22} />
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Pending Review</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{pendingDocs}</p>
          </div>
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <Clock size={22} />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
          <input 
            type="text" 
            placeholder="Search by student name, enrollment no, or document title..." 
            className="pl-9 pr-4 py-2 w-full border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            value={searchTerm} 
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {/* Category Filter */}
          <select 
            value={selectedCategory} 
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>

          {/* Student Filter */}
          <select 
            value={selectedStudentFilter} 
            onChange={(e) => setSelectedStudentFilter(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary-500 max-w-[200px]"
          >
            <option value="">All Students</option>
            {students.map(s => (
              <option key={s.id} value={s.id}>{s.name} ({s.enrollmentNo || 'No ID'})</option>
            ))}
          </select>

          {(searchTerm || selectedCategory || selectedStudentFilter) && (
            <button 
              onClick={() => { setSearchTerm(''); setSelectedCategory(''); setSelectedStudentFilter(''); }}
              className="px-3 py-2 border border-gray-300 text-gray-600 rounded-lg text-sm hover:bg-gray-50"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Documents Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600 border-b border-gray-200 font-medium">
            <tr>
              <th className="px-6 py-3.5">Document</th>
              <th className="px-6 py-3.5">Student</th>
              <th className="px-6 py-3.5">Category</th>
              <th className="px-6 py-3.5">Size</th>
              <th className="px-6 py-3.5">Upload Date</th>
              <th className="px-6 py-3.5">Status</th>
              <th className="px-6 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredDocs.map(doc => {
              const studentName = doc.student?.name || '—';
              const enrollmentNo = doc.student?.enrollmentNo;
              const courseName = doc.student?.course?.name || doc.student?.course || '';
              const isVerified = (doc.status || '').toUpperCase() === 'VERIFIED';

              return (
                <tr key={doc.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-gray-100 rounded-lg">
                        {getDocIcon(doc.fileType || doc.name)}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{doc.name}</p>
                        <p className="text-xs text-gray-400 capitalize">{doc.fileType || 'Document'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-medium text-gray-900">{studentName}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      {enrollmentNo && (
                        <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded font-mono">
                          {enrollmentNo}
                        </span>
                      )}
                      {courseName && (
                        <span className="text-xs text-gray-500">
                          {courseName}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="bg-primary-50 text-primary-700 px-2.5 py-1 rounded-full text-xs font-medium border border-primary-100">
                      {doc.category || 'General'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-gray-500 font-mono text-xs">
                    {getFileSizeString(doc.fileSize)}
                  </td>
                  <td className="px-6 py-4 text-gray-500 text-xs">
                    {formatDate(doc.createdAt)}
                  </td>
                  <td className="px-6 py-4">
                    <button
                      onClick={() => handleToggleStatus(doc)}
                      title="Click to toggle status"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                        isVerified 
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' 
                          : 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                      }`}
                    >
                      {isVerified ? <CheckCircle size={12} /> : <Clock size={12} />}
                      {isVerified ? 'Verified' : 'Pending'}
                    </button>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button 
                        onClick={() => handleDownload(doc)}
                        className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Download Document"
                      >
                        <Download size={17} />
                      </button>
                      <button 
                        onClick={() => handleDelete(doc.id, doc.name)}
                        className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete Document"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredDocs.length === 0 && (
              <tr>
                <td colSpan="7" className="px-6 py-12 text-center text-gray-500">
                  <FileText className="mx-auto text-gray-300 mb-2" size={36} />
                  <p className="font-medium text-gray-700">No documents found</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {searchTerm || selectedCategory || selectedStudentFilter 
                      ? 'Try clearing your filters' 
                      : 'Upload student certificates, marksheets, and identity proofs using the button above'}
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Upload Document Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 border border-gray-100 animate-in fade-in duration-200">
            <div className="flex justify-between items-center pb-4 border-b border-gray-100">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Upload Student Document</h2>
                <p className="text-xs text-gray-500 mt-0.5">Attach documents directly to a student's permanent profile</p>
              </div>
              <button 
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4 pt-4">
              {/* Select Student */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Select Student <span className="text-red-500">*</span>
                </label>
                <select
                  value={uploadStudentId}
                  onChange={(e) => setUploadStudentId(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg p-2.5 text-sm bg-white focus:ring-2 focus:ring-primary-500 outline-none"
                  required
                >
                  <option value="">-- Choose Student --</option>
                  {students.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} {s.enrollmentNo ? `(${s.enrollmentNo})` : ''} - {s.course?.name || s.course || 'Academy'}
                    </option>
                  ))}
                </select>
                {students.length === 0 && (
                  <p className="text-xs text-amber-600 mt-1">No students registered yet. Add a student first.</p>
                )}
              </div>

              {/* Document Title */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Document Title <span className="text-red-500">*</span>
                </label>
                <input 
                  type="text"
                  placeholder="e.g. 10th Marksheet, Aadhar Card, Transfer Certificate"
                  value={uploadName}
                  onChange={(e) => setUploadName(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                  required
                />
                {/* Quick Selection Pills */}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {QUICK_TITLES.map(title => (
                    <button
                      type="button"
                      key={title}
                      onClick={() => setUploadName(title)}
                      className="text-xs px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md transition-colors"
                    >
                      {title}
                    </button>
                  ))}
                </div>
              </div>

              {/* Category */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg p-2.5 text-sm bg-white focus:ring-2 focus:ring-primary-500 outline-none"
                  required
                >
                  {CATEGORIES.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              {/* Drag & Drop File Upload */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Document File <span className="text-red-500">*</span>
                </label>
                <div 
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-colors ${
                    dragActive ? 'border-primary-500 bg-primary-50' : 'border-gray-300 hover:border-gray-400 bg-gray-50'
                  }`}
                >
                  <input 
                    ref={fileInputRef}
                    type="file" 
                    onChange={handleFileChange}
                    className="hidden" 
                    accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                  />
                  <UploadCloud size={32} className="mx-auto text-primary-600 mb-2" />
                  {selectedFile ? (
                    <div>
                      <p className="text-sm font-medium text-gray-900">{selectedFile.name}</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {getFileSizeString(selectedFile.size)} - Click to change
                      </p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-sm font-medium text-gray-700">
                        Drag and drop your file here, or <span className="text-primary-600 underline">browse</span>
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        Supports PDF, PNG, JPG, DOC up to 10MB
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Status Radio / Checkbox */}
              <div className="flex items-center gap-2 pt-1">
                <input 
                  type="checkbox"
                  id="markVerified"
                  checked={uploadStatus === 'VERIFIED'}
                  onChange={(e) => setUploadStatus(e.target.checked ? 'VERIFIED' : 'PENDING')}
                  className="rounded text-primary-600 focus:ring-primary-500 w-4 h-4 cursor-pointer"
                />
                <label htmlFor="markVerified" className="text-sm font-medium text-gray-700 cursor-pointer">
                  Mark as officially verified (Default for Admin)
                </label>
              </div>

              {/* Modal Actions */}
              <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-100">
                <button 
                  type="button"
                  onClick={() => setShowModal(false)}
                  disabled={uploading}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm font-medium transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={uploading}
                  className="px-5 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium flex items-center gap-2 shadow-sm transition-colors disabled:opacity-60"
                >
                  {uploading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <UploadCloud size={16} />
                      Upload & Save
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
