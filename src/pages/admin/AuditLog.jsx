import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/helpers';
import { 
  Shield, Search, RefreshCw, Filter, Download, 
  RotateCcw, Eye, Clock, User, Globe, FileText, 
  Copy, Check, X, AlertCircle, Loader2, ChevronLeft, ChevronRight
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  // Auto-refresh state (interval in seconds, 0 = off)
  const [autoRefreshInterval, setAutoRefreshInterval] = useState(0);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 15;

  // Selected log for JSON modal
  const [selectedLog, setSelectedLog] = useState(null);
  const [copied, setCopied] = useState(false);

  // Load audit logs from backend
  const fetchLogs = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);
    setError(null);

    try {
      const data = await api.get('/audit');
      const list = Array.isArray(data) ? data : data?.data || [];
      // Sort newest first by default if createdAt exists
      list.sort((a, b) => {
        const timeA = a.createdAt || '';
        const timeB = b.createdAt || '';
        return timeB.localeCompare(timeA);
      });
      setLogs(list);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
      setError(err.message || 'Failed to fetch audit log data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  // Auto-refresh timer effect
  useEffect(() => {
    if (autoRefreshInterval <= 0) return;
    const interval = setInterval(() => {
      fetchLogs(true);
    }, autoRefreshInterval * 1000);
    return () => clearInterval(interval);
  }, [autoRefreshInterval, fetchLogs]);

  // Extract unique actions and entities for filters
  const uniqueActions = useMemo(() => {
    const set = new Set();
    logs.forEach(l => {
      if (l.action) set.add(l.action.toUpperCase());
    });
    return Array.from(set).sort();
  }, [logs]);

  const uniqueEntities = useMemo(() => {
    const set = new Set();
    logs.forEach(l => {
      if (l.entity) set.add(l.entity);
    });
    return Array.from(set).sort();
  }, [logs]);

  // Filtered logs
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      // Action filter
      if (actionFilter && (log.action || '').toUpperCase() !== actionFilter.toUpperCase()) {
        return false;
      }

      // Entity filter
      if (entityFilter && (log.entity || '').toLowerCase() !== entityFilter.toLowerCase()) {
        return false;
      }

      // Date filter (matches YYYY-MM-DD)
      if (dateFilter && !String(log.createdAt || '').startsWith(dateFilter)) {
        return false;
      }

      // Search term
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        const userEmail = log.user?.email || '';
        const userRole = log.user?.role || '';
        const action = log.action || '';
        const entity = log.entity || '';
        const entityId = log.entityId || '';
        const ip = log.ipAddress || '';
        const detailsStr = typeof log.details === 'object' ? JSON.stringify(log.details) : String(log.details || '');

        const matches = 
          userEmail.toLowerCase().includes(term) ||
          userRole.toLowerCase().includes(term) ||
          action.toLowerCase().includes(term) ||
          entity.toLowerCase().includes(term) ||
          entityId.toLowerCase().includes(term) ||
          ip.toLowerCase().includes(term) ||
          detailsStr.toLowerCase().includes(term);

        if (!matches) return false;
      }

      return true;
    });
  }, [logs, actionFilter, entityFilter, dateFilter, searchTerm]);

  // Reset pagination on filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, actionFilter, entityFilter, dateFilter]);

  // Paginated logs
  const totalPages = Math.ceil(filteredLogs.length / pageSize) || 1;
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, currentPage, pageSize]);

  // Reset all filters
  const handleClearFilters = () => {
    setSearchTerm('');
    setActionFilter('');
    setEntityFilter('');
    setDateFilter('');
  };

  // Color-coded badge for Action
  const getActionBadgeClass = (action) => {
    const act = (action || '').toUpperCase();
    if (act.includes('CREATE') || act.includes('ADD') || act.includes('INSERT') || act.includes('REGISTER')) {
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    }
    if (act.includes('UPDATE') || act.includes('EDIT') || act.includes('PATCH') || act.includes('MODIFY')) {
      return 'bg-blue-100 text-blue-800 border-blue-200';
    }
    if (act.includes('DELETE') || act.includes('REMOVE') || act.includes('DEACTIVATE')) {
      return 'bg-red-100 text-red-800 border-red-200';
    }
    if (act.includes('LOGIN') || act.includes('AUTH') || act.includes('LOGOUT')) {
      return 'bg-purple-100 text-purple-800 border-purple-200';
    }
    if (act.includes('EXPORT') || act.includes('DOWNLOAD')) {
      return 'bg-amber-100 text-amber-800 border-amber-200';
    }
    return 'bg-gray-100 text-gray-800 border-gray-200';
  };

  // Parse details
  const parseDetails = (details) => {
    if (!details) return null;
    if (typeof details === 'object') return details;
    try {
      return JSON.parse(details);
    } catch {
      return details;
    }
  };

  // Copy details JSON to clipboard
  const handleCopyJson = (obj) => {
    try {
      const text = typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2);
      navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success('JSON copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  // Export audit log to CSV
  const handleExportCSV = () => {
    if (filteredLogs.length === 0) {
      toast.error('No logs to export');
      return;
    }

    try {
      const headers = ['Date Time', 'User Email', 'Role', 'Action', 'Entity', 'Entity ID', 'IP Address', 'Details'];
      const csvEscape = (value) => {
        if (value === null || value === undefined) return '""';
        const str = String(value).replace(/"/g, '""');
        return `"${str}"`;
      };

      const rows = filteredLogs.map(l => [
        l.createdAt || '',
        l.user?.email || l.userId || 'System',
        l.user?.role || '',
        l.action || '',
        l.entity || '',
        l.entityId || '',
        l.ipAddress || '',
        typeof l.details === 'object' ? JSON.stringify(l.details) : (l.details || '')
      ]);

      const csvContent = [
        headers.map(csvEscape).join(','),
        ...rows.map(row => row.map(csvEscape).join(','))
      ].join('\r\n');

      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `audit_log_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success(`Exported ${filteredLogs.length} audit logs to CSV`);
    } catch (e) {
      console.error(e);
      toast.error('Failed to export CSV');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary-100 text-primary-700 flex items-center justify-center">
              <Shield size={20} />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Audit Log</h1>
          </div>
          <p className="text-sm text-gray-500 mt-1">Activity history and system changes</p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Auto Refresh Selector */}
          <div className="flex items-center gap-1.5 bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs text-gray-600">
            <Clock size={14} className="text-gray-400" />
            <span className="hidden sm:inline">Auto-refresh:</span>
            <select
              value={autoRefreshInterval}
              onChange={(e) => setAutoRefreshInterval(Number(e.target.value))}
              className="bg-transparent text-xs font-medium text-gray-700 focus:outline-none cursor-pointer"
            >
              <option value={0}>Off</option>
              <option value={15}>15s</option>
              <option value={30}>30s</option>
              <option value={60}>60s</option>
            </select>
          </div>

          {/* Manual Refresh */}
          <button
            onClick={() => fetchLogs()}
            disabled={loading || refreshing}
            className="p-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
            title="Refresh logs"
          >
            <RefreshCw size={18} className={refreshing || loading ? 'animate-spin text-primary-600' : ''} />
          </button>

          {/* Export CSV */}
          <button
            onClick={handleExportCSV}
            disabled={loading || filteredLogs.length === 0}
            className="px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg flex items-center gap-2 hover:bg-gray-50 transition-colors disabled:opacity-50 text-sm font-medium"
          >
            <Download size={18} /> Export CSV
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center flex-1 flex-wrap">
            {/* Search Box */}
            <div className="relative flex-1 min-w-[220px]">
              <Search size={18} className="absolute left-3 top-2.5 text-gray-400" />
              <input
                type="text"
                placeholder="Search user, action, entity, details, IP..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-3 py-2 w-full border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>

            {/* Action Filter */}
            <div className="w-full sm:w-40">
              <select
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="w-full border border-gray-300 rounded-lg py-2 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              >
                <option value="">All Actions</option>
                {uniqueActions.map(act => (
                  <option key={act} value={act}>{act}</option>
                ))}
              </select>
            </div>

            {/* Entity Filter */}
            <div className="w-full sm:w-40">
              <select
                value={entityFilter}
                onChange={(e) => setEntityFilter(e.target.value)}
                className="w-full border border-gray-300 rounded-lg py-2 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              >
                <option value="">All Entities</option>
                {uniqueEntities.map(ent => (
                  <option key={ent} value={ent}>{ent}</option>
                ))}
              </select>
            </div>

            {/* Date Filter */}
            <div className="w-full sm:w-36">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="w-full border border-gray-300 rounded-lg py-2 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 text-gray-700"
              />
            </div>
          </div>

          {/* Reset Filters */}
          {(searchTerm || actionFilter || entityFilter || dateFilter) && (
            <button
              onClick={handleClearFilters}
              className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
            >
              <RotateCcw size={14} /> Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Main Table Container */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-16 flex flex-col items-center justify-center text-gray-500 min-h-[350px]">
            <Loader2 size={36} className="animate-spin text-primary-600 mb-3" />
            <p className="text-base font-medium text-gray-700">Loading Audit Logs...</p>
            <p className="text-xs text-gray-400 mt-1">Retrieving system activity records</p>
          </div>
        ) : error ? (
          <div className="p-12 text-center">
            <AlertCircle size={40} className="text-red-500 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-gray-900">Failed to Load Audit Logs</h3>
            <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">{error}</p>
            <button
              onClick={() => fetchLogs()}
              className="mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors"
            >
              Retry
            </button>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-16 text-center text-gray-500">
            <FileText size={40} className="mx-auto text-gray-300 mb-3" />
            <p className="text-base font-medium text-gray-700">No audit logs found</p>
            <p className="text-xs text-gray-400 mt-1">Try clearing filters or search criteria</p>
            {(searchTerm || actionFilter || entityFilter || dateFilter) && (
              <button
                onClick={handleClearFilters}
                className="mt-3 px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-200"
              >
                Clear all filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-600 text-xs uppercase tracking-wider border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3.5 whitespace-nowrap">Date & Time</th>
                    <th className="px-6 py-3.5">User</th>
                    <th className="px-6 py-3.5">Action</th>
                    <th className="px-6 py-3.5">Entity</th>
                    <th className="px-6 py-3.5">IP Address</th>
                    <th className="px-6 py-3.5">Details</th>
                    <th className="px-6 py-3.5 text-right">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {paginatedLogs.map((log, idx) => {
                    const parsed = parseDetails(log.details);
                    const userEmail = log.user?.email || log.userId || 'System';
                    const userRole = log.user?.role || '';
                    const actionClass = getActionBadgeClass(log.action);

                    return (
                      <tr key={log.id || idx} className="hover:bg-gray-50/80 transition-colors">
                        {/* Timestamp */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <Clock size={14} className="text-gray-400 shrink-0" />
                            <span className="text-xs font-medium text-gray-900">
                              {formatDateTime(log.createdAt)}
                            </span>
                          </div>
                        </td>

                        {/* User */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center text-xs font-bold shrink-0">
                              {userEmail.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-gray-900 text-xs truncate max-w-[180px]">{userEmail}</p>
                              {userRole && (
                                <span className="inline-block px-1.5 py-0.2 rounded text-[10px] font-semibold bg-gray-100 text-gray-600 uppercase">
                                  {userRole}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Action Badge */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold border ${actionClass}`}>
                            {log.action || 'ACTION'}
                          </span>
                        </td>

                        {/* Entity */}
                        <td className="px-6 py-4">
                          <p className="font-semibold text-gray-900 text-xs">{log.entity || '—'}</p>
                          {log.entityId && (
                            <p className="text-[11px] font-mono text-gray-400 truncate max-w-[140px]">
                              {log.entityId}
                            </p>
                          )}
                        </td>

                        {/* IP Address */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="text-xs font-mono text-gray-500 bg-gray-50 px-2 py-0.5 rounded border border-gray-100">
                            {log.ipAddress || '—'}
                          </span>
                        </td>

                        {/* Details Preview */}
                        <td className="px-6 py-4 max-w-[260px]">
                          {parsed && typeof parsed === 'object' ? (
                            <div className="truncate text-xs text-gray-600 font-mono bg-gray-50 px-2 py-1 rounded border border-gray-200">
                              {JSON.stringify(parsed)}
                            </div>
                          ) : (
                            <p className="text-xs text-gray-600 truncate font-mono">
                              {String(log.details || '—')}
                            </p>
                          )}
                        </td>

                        {/* View Button */}
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <button
                            onClick={() => setSelectedLog(log)}
                            className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                            title="View log details"
                          >
                            <Eye size={18} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination & Summary */}
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-600">
              <div>
                Showing <span className="font-semibold text-gray-900">{(currentPage - 1) * pageSize + 1}</span> to{' '}
                <span className="font-semibold text-gray-900">
                  {Math.min(currentPage * pageSize, filteredLogs.length)}
                </span>{' '}
                of <span className="font-semibold text-gray-900">{filteredLogs.length}</span> logs
              </div>

              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                    disabled={currentPage === 1}
                    className="p-1.5 border border-gray-300 rounded-lg bg-white text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
                    title="Previous page"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="text-xs font-medium text-gray-700 px-2">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                    disabled={currentPage === totalPages}
                    className="p-1.5 border border-gray-300 rounded-lg bg-white text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
                    title="Next page"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Details Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-gray-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-gray-200 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${getActionBadgeClass(selectedLog.action)}`}>
                  {selectedLog.action}
                </span>
                <span className="text-base font-bold text-gray-900">{selectedLog.entity}</span>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-200/60 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Meta Grid */}
              <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-xl border border-gray-100 text-xs">
                <div>
                  <span className="text-gray-400 block mb-0.5">Timestamp</span>
                  <span className="font-semibold text-gray-800">{formatDateTime(selectedLog.createdAt)}</span>
                </div>
                <div>
                  <span className="text-gray-400 block mb-0.5">User</span>
                  <span className="font-semibold text-gray-800">{selectedLog.user?.email || selectedLog.userId || 'System'}</span>
                  {selectedLog.user?.role && (
                    <span className="ml-1 text-[10px] uppercase font-bold text-primary-600">({selectedLog.user.role})</span>
                  )}
                </div>
                <div>
                  <span className="text-gray-400 block mb-0.5">Entity ID</span>
                  <span className="font-mono text-gray-800 break-all">{selectedLog.entityId || '—'}</span>
                </div>
                <div>
                  <span className="text-gray-400 block mb-0.5">IP Address</span>
                  <span className="font-mono text-gray-800">{selectedLog.ipAddress || '—'}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-gray-400 block mb-0.5">Log Record ID</span>
                  <span className="font-mono text-gray-600 break-all">{selectedLog.id}</span>
                </div>
              </div>

              {/* JSON Details */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">Change Details</span>
                  <button
                    onClick={() => handleCopyJson(selectedLog.details)}
                    className="flex items-center gap-1.5 text-xs text-primary-600 hover:text-primary-700 font-medium py-1 px-2 hover:bg-primary-50 rounded transition-colors"
                  >
                    {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    {copied ? 'Copied!' : 'Copy JSON'}
                  </button>
                </div>
                <div className="bg-slate-900 text-slate-100 p-4 rounded-xl font-mono text-xs overflow-x-auto max-h-72 border border-slate-800 leading-relaxed">
                  <pre>
                    {typeof selectedLog.details === 'object'
                      ? JSON.stringify(selectedLog.details, null, 2)
                      : (() => {
                          try {
                            return JSON.stringify(JSON.parse(selectedLog.details), null, 2);
                          } catch {
                            return String(selectedLog.details || 'No details provided');
                          }
                        })()
                    }
                  </pre>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-lg text-sm font-medium transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
