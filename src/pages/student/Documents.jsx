import React, { useState, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useApp } from '../../contexts/AppContext';
import { formatDate, getFileSizeString, searchFilter } from '../../utils/helpers';
import toast from 'react-hot-toast';
import { Search, Filter, Download, FileText, Image, FileArchive, CheckCircle, Clock, XCircle, File } from 'lucide-react';

const Documents = () => {
  const { user } = useAuth();
  const { documents = [], getDocumentsForStudent } = useApp();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const studentId = user?.studentId || user?.student?.id || user?.id;

  const studentDocs = useMemo(() => {
    return documents.filter(d => d.studentId === studentId);
  }, [documents, studentId]);

  const filteredDocs = useMemo(() => {
    let result = studentDocs;
    if (categoryFilter) {
      result = result.filter(d => d.category === categoryFilter);
    }
    if (searchTerm) {
      result = searchFilter(result, searchTerm, ['name', 'category', 'fileType', 'type']);
    }
    return result.sort((a, b) => new Date(b.createdAt || b.uploadDate || 0) - new Date(a.createdAt || a.uploadDate || 0));
  }, [studentDocs, searchTerm, categoryFilter]);

  const categories = useMemo(() => {
    return [...new Set(studentDocs.map(d => d.category).filter(Boolean))];
  }, [studentDocs]);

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

  const getFileIcon = (type = '') => {
    const lower = (type || '').toLowerCase();
    if (lower.includes('pdf')) return <FileText className="text-red-500" size={20} />;
    if (lower.includes('image') || lower.includes('png') || lower.includes('jpg') || lower.includes('jpeg')) {
      return <Image className="text-blue-500" size={20} />;
    }
    if (lower.includes('zip') || lower.includes('rar')) return <FileArchive className="text-amber-500" size={20} />;
    return <File className="text-gray-500" size={20} />;
  };

  const getStatusBadge = (status) => {
    switch (status?.toLowerCase()) {
      case 'verified':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800"><CheckCircle size={12} /> Verified</span>;
      case 'rejected':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800"><XCircle size={12} /> Rejected</span>;
      default:
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800"><Clock size={12} /> Pending</span>;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">My Documents</h1>
        <p className="text-gray-600">View and download your official academy documents, marksheets, and certificates.</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex flex-col sm:flex-row justify-between gap-4 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Search documents..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 text-sm"
            />
          </div>
          {categories.length > 0 && (
            <div className="flex items-center gap-2">
              <Filter className="text-gray-400" size={18} />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              >
                <option value="">All Categories</option>
                {categories.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {filteredDocs.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-y border-gray-200 text-xs font-medium text-gray-600 uppercase">
                  <th className="py-3 px-4">Document Name</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Size</th>
                  <th className="py-3 px-4">Upload Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {filteredDocs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-gray-50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        {getFileIcon(doc.fileType || doc.name)}
                        <span className="font-medium text-gray-900">{doc.name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="bg-primary-50 text-primary-700 px-2 py-0.5 rounded-md text-xs font-medium border border-primary-100">
                        {doc.category || 'General'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-gray-500 font-mono text-xs">
                      {getFileSizeString(doc.fileSize || doc.size)}
                    </td>
                    <td className="py-3.5 px-4 text-gray-500 text-xs">
                      {formatDate(doc.createdAt || doc.uploadDate)}
                    </td>
                    <td className="py-3.5 px-4">
                      {getStatusBadge(doc.status)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleDownload(doc)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-primary-700 bg-primary-50 hover:bg-primary-100 rounded-lg transition-colors"
                        title="Download"
                      >
                        <Download size={14} /> Download
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-12">
            <FileText className="mx-auto text-gray-300 mb-3" size={48} />
            <h3 className="text-lg font-medium text-gray-900 mb-1">No documents found</h3>
            <p className="text-gray-500 text-sm">
              {searchTerm || categoryFilter ? 'Try adjusting your filters.' : 'Your verified documents and certificates will appear here once uploaded by the academy.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Documents;
