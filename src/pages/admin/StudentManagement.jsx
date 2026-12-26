import React, { useState, useMemo } from 'react';
import { useApp } from '../../contexts/AppContext';
import { api } from '../../services/api';
import { Search, Plus, Filter, Edit, Eye, ShieldOff, KeyRound, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';

const ACADEMIC_YEAR_OPTIONS = ['2024-25', '2025-26', '2026-27'];

export default function StudentManagement() {
  const {
    students,
    COURSES = [],
    BATCHES = [],
    addStudent,
    updateStudent,
    deactivateStudent,
    deleteStudent,
    getStudentFeeSummary,
    getStudentAttendanceSummary,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [filterCourse, setFilterCourse] = useState('');
  const [filterBatch, setFilterBatch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    parentName: '',
    parentPhone: '',
    address: '',
    dob: '',
    courseId: '',
    batchId: '',
    academicYear: '2025-26',
    enrollmentNo: '',
    totalFees: '',
  });

  const studentList = useMemo(() => {
    return Array.isArray(students) ? students : (students?.data || []);
  }, [students]);

  const courseList = useMemo(() => {
    return (COURSES || []).map(c => (typeof c === 'string' ? { id: c, name: c } : c));
  }, [COURSES]);

  const batchList = useMemo(() => {
    return (BATCHES || []).map(b => (typeof b === 'string' ? { id: b, name: b } : b));
  }, [BATCHES]);

  const getCourseName = (student) => {
    if (student.course?.name) return student.course.name;
    const match = courseList.find(c => c.id === student.courseId || c.id === student.course || c.name === student.course);
    return match?.name || student.course || '—';
  };

  const getBatchName = (student) => {
    if (student.batch?.name) return student.batch.name;
    const match = batchList.find(b => b.id === student.batchId || b.id === student.batch || b.name === student.batch);
    return match?.name || student.batch || '—';
  };

  const getStudentAttendance = (student) => {
    if (student.attendancePercentage !== undefined) {
      return `${student.attendancePercentage}%`;
    }
    const summary = getStudentAttendanceSummary?.(student.id);
    if (summary && summary.totalClasses > 0) {
      return `${summary.percentage}%`;
    }
    if (Array.isArray(student.attendance) && student.attendance.length > 0) {
      const present = student.attendance.filter(a => a.status === 'PRESENT').length;
      return `${Math.round((present / student.attendance.length) * 100)}%`;
    }
    return '—';
  };

  const getStudentFeeStatus = (student) => {
    const summary = getStudentFeeSummary?.(student.id);
    const totalFees = student.totalFees ?? summary?.totalFees ?? 0;
    const totalPaid = summary?.totalPaid ?? ((student.payments || []).reduce((acc, p) => acc + (p.amount || 0), 0));

    if (totalFees <= 0 && totalPaid === 0) return { label: 'N/A', bg: 'bg-gray-100 text-gray-700' };
    if (totalFees > 0 && totalPaid >= totalFees) return { label: 'Paid', bg: 'bg-emerald-100 text-emerald-700' };
    if (totalPaid > 0) return { label: 'Partial', bg: 'bg-amber-100 text-amber-700' };
    return { label: 'Pending', bg: 'bg-red-100 text-red-700' };
  };

  const handleOpenModal = (student = null) => {
    if (student) {
      setFormData({
        id: student.id,
        name: student.name || '',
        email: student.email || student.user?.email || '',
        phone: student.phone || '',
        parentName: student.parentName || '',
        parentPhone: student.parentPhone || '',
        address: student.address || '',
        dob: student.dob || '',
        courseId: student.courseId || student.course?.id || (courseList[0]?.id || ''),
        batchId: student.batchId || student.batch?.id || (batchList[0]?.id || ''),
        academicYear: student.academicYear || '2025-26',
        enrollmentNo: student.enrollmentNo || '',
        totalFees: student.totalFees !== undefined ? String(student.totalFees) : '',
      });
      setIsEditing(true);
    } else {
      setFormData({
        name: '',
        email: '',
        phone: '',
        parentName: '',
        parentPhone: '',
        address: '',
        dob: '',
        courseId: courseList[0]?.id || '',
        batchId: batchList[0]?.id || '',
        academicYear: '2025-26',
        enrollmentNo: '',
        totalFees: '',
      });
      setIsEditing(false);
    }
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();

    if (!formData.name?.trim()) {
      toast.error('Student name is required');
      return;
    }
    if (!formData.email?.trim()) {
      toast.error('Email is required');
      return;
    }
    if (!formData.phone?.trim()) {
      toast.error('Phone number is required');
      return;
    }
    if (!formData.courseId) {
      toast.error('Please select a course');
      return;
    }
    if (!formData.batchId) {
      toast.error('Please select a batch');
      return;
    }
    if (formData.totalFees === '' || isNaN(Number(formData.totalFees))) {
      toast.error('Total fees is required and must be a number');
      return;
    }

    const payload = {
      name: formData.name.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      parentName: formData.parentName?.trim() || '',
      parentPhone: formData.parentPhone?.trim() || '',
      address: formData.address?.trim() || '',
      dob: formData.dob || '',
      courseId: formData.courseId,
      batchId: formData.batchId,
      academicYear: formData.academicYear || '2025-26',
      totalFees: Number(formData.totalFees),
    };

    if (formData.enrollmentNo?.trim()) {
      payload.enrollmentNo = formData.enrollmentNo.trim();
    }

    setSaving(true);
    try {
      if (isEditing) {
        await updateStudent(formData.id, payload);
        toast.success('Student updated successfully');
      } else {
        await addStudent(payload);
        toast.success('Student added successfully');
      }
      setShowModal(false);
    } catch (error) {
      console.error('Failed to save student:', error);
      toast.error(error.message || 'Failed to save student');
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (id) => {
    if (window.confirm('Are you sure you want to deactivate/toggle status for this student?')) {
      try {
        await deactivateStudent(id);
        toast.success('Student status updated');
      } catch (error) {
        toast.error(error.message || 'Failed to update student status');
      }
    }
  };

  const handleResetPassword = async (student) => {
    if (window.confirm(`Reset password for ${student.name} (${student.email})?\n\nThey will need to create a new password on the "Set Up Your Password" page.`)) {
      try {
        const res = await api.post(`/students/${student.id}/reset-password`, {});
        toast.success(res?.message || `Password reset for ${student.name}`);
      } catch (error) {
        toast.error(error.message || 'Failed to reset password');
      }
    }
  };

  const handleDeletePermanent = async (student) => {
    if (
      window.confirm(
        `PERMANENTLY DELETE "${student.name}" (${student.enrollmentNo || student.email})?\n\nThis will permanently remove their login account, fee payments, attendance records, test marks, and uploaded documents. This action cannot be undone.`
      )
    ) {
      try {
        const res = await deleteStudent(student.id);
        toast.success(res?.message || `Student "${student.name}" permanently deleted`);
      } catch (error) {
        toast.error(error.message || 'Failed to delete student');
      }
    }
  };

  const filteredStudents = useMemo(() => {
    return studentList.filter(s => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        s.name?.toLowerCase().includes(q) ||
        s.enrollmentNo?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q) ||
        s.phone?.includes(searchTerm);

      const matchesCourse =
        !filterCourse ||
        s.courseId === filterCourse ||
        s.course?.id === filterCourse ||
        s.course?.name === filterCourse;

      const matchesBatch =
        !filterBatch ||
        s.batchId === filterBatch ||
        s.batch?.id === filterBatch ||
        s.batch?.name === filterBatch;

      const matchesStatus = !filterStatus || s.status === filterStatus;

      return matchesSearch && matchesCourse && matchesBatch && matchesStatus;
    });
  }, [studentList, searchTerm, filterCourse, filterBatch, filterStatus]);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Students</h1>
          <p className="text-sm text-gray-500 mt-1">
            Total {studentList.length} student{studentList.length === 1 ? '' : 's'} registered
          </p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="bg-primary-600 hover:bg-primary-700 text-white rounded-lg px-4 py-2 flex items-center gap-2 shadow-sm font-medium transition-colors"
        >
          <Plus size={20} /> Add Student
        </button>
      </div>

      <div className="space-y-3">
        <div className="flex gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Search by name, enrollment no, email or phone..."
              className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 bg-white"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <button
            onClick={() => setShowFilters(prev => !prev)}
            className={`flex items-center gap-2 px-4 py-2 border rounded-lg transition-colors ${
              showFilters || filterCourse || filterBatch || filterStatus
                ? 'border-primary-500 bg-primary-50 text-primary-700 font-medium'
                : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Filter size={20} /> Filter
          </button>
        </div>

        {showFilters && (
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Course</label>
              <select
                value={filterCourse}
                onChange={(e) => setFilterCourse(e.target.value)}
                className="w-full border border-gray-300 rounded-lg p-2 text-sm"
              >
                <option value="">All Courses</option>
                {courseList.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Batch</label>
              <select
                value={filterBatch}
                onChange={(e) => setFilterBatch(e.target.value)}
                className="w-full border border-gray-300 rounded-lg p-2 text-sm"
              >
                <option value="">All Batches</option>
                {batchList.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Status</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full border border-gray-300 rounded-lg p-2 text-sm"
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
            <div className="flex items-end pt-5">
              <button
                onClick={() => {
                  setFilterCourse('');
                  setFilterBatch('');
                  setFilterStatus('');
                }}
                className="text-sm text-gray-600 hover:text-gray-900 underline"
              >
                Reset Filters
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600 uppercase text-xs tracking-wider">
            <tr>
              <th className="px-6 py-3">Student</th>
              <th className="px-6 py-3">Course / Batch</th>
              <th className="px-6 py-3">Attendance</th>
              <th className="px-6 py-3">Fee Status</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredStudents.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                  No students found matching your criteria.
                </td>
              </tr>
            ) : (
              filteredStudents.map(student => {
                const feeStatus = getStudentFeeStatus(student);
                return (
                  <tr key={student.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-sm">
                          {student.name?.charAt(0)?.toUpperCase() || 'U'}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{student.name}</p>
                          <p className="text-gray-500 text-xs font-mono">{student.enrollmentNo || '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-gray-900 font-medium">{getCourseName(student)}</p>
                      <p className="text-gray-500 text-xs">{getBatchName(student)}</p>
                    </td>
                    <td className="px-6 py-4 font-medium text-gray-800">
                      {getStudentAttendance(student)}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${feeStatus.bg}`}>
                        {feeStatus.label}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          student.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {student.status || 'ACTIVE'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/admin/students/${student.id}`}
                          title="View Details"
                          className="p-1 text-gray-500 hover:text-primary-600 hover:bg-gray-100 rounded"
                        >
                          <Eye size={18} />
                        </Link>
                        <button
                          onClick={() => handleOpenModal(student)}
                          title="Edit Student"
                          className="p-1 text-gray-500 hover:text-blue-600 hover:bg-gray-100 rounded"
                        >
                          <Edit size={18} />
                        </button>
                        <button
                          onClick={() => handleResetPassword(student)}
                          title="Reset Student Password"
                          className="p-1 text-gray-500 hover:text-amber-600 hover:bg-gray-100 rounded"
                        >
                          <KeyRound size={18} />
                        </button>
                        <button
                          onClick={() => handleDeactivate(student.id)}
                          title="Toggle Active Status"
                          className="p-1 text-gray-500 hover:text-orange-600 hover:bg-gray-100 rounded"
                        >
                          <ShieldOff size={18} />
                        </button>
                        <button
                          onClick={() => handleDeletePermanent(student)}
                          title="Delete Student Permanently"
                          className="p-1 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 relative">
            <div className="flex justify-between items-center pb-4 border-b border-gray-200 mb-5">
              <h2 className="text-xl font-bold text-gray-900">
                {isEditing ? 'Edit Student' : 'Add New Student'}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-6">
              {/* Personal Details */}
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wider text-primary-700 mb-3">
                  Personal Details
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Full Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Rahul Sharma"
                      className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Email Address <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="e.g. rahul@example.com"
                      className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Phone Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="e.g. 9876543210"
                      className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Date of Birth
                    </label>
                    <input
                      type="date"
                      className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      value={formData.dob}
                      onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Parent / Guardian Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Suresh Sharma"
                      className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      value={formData.parentName}
                      onChange={(e) => setFormData({ ...formData, parentName: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Parent Phone Number
                    </label>
                    <input
                      type="tel"
                      placeholder="e.g. 9876543211"
                      className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      value={formData.parentPhone}
                      onChange={(e) => setFormData({ ...formData, parentPhone: e.target.value })}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Address
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Enter street, city, pin code..."
                      className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* Academic Details */}
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wider text-primary-700 mb-3">
                  Academic Details
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Course <span className="text-red-500">*</span>
                    </label>
                    <select
                      required
                      className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      value={formData.courseId}
                      onChange={(e) => setFormData({ ...formData, courseId: e.target.value })}
                    >
                      <option value="">Select Course</option>
                      {courseList.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Batch <span className="text-red-500">*</span>
                    </label>
                    <select
                      required
                      className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      value={formData.batchId}
                      onChange={(e) => setFormData({ ...formData, batchId: e.target.value })}
                    >
                      <option value="">Select Batch</option>
                      {batchList.map(b => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Academic Year <span className="text-red-500">*</span>
                    </label>
                    <select
                      required
                      className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      value={formData.academicYear}
                      onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                    >
                      {ACADEMIC_YEAR_OPTIONS.map(yr => (
                        <option key={yr} value={yr}>{yr}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Enrollment Number
                      <span className="text-gray-400 text-xs font-normal ml-1">
                        (Leave blank to auto-generate)
                      </span>
                    </label>
                    <input
                      type="text"
                      placeholder="Auto-generated on submit"
                      className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      value={formData.enrollmentNo}
                      onChange={(e) => setFormData({ ...formData, enrollmentNo: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* Finance Details */}
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wider text-primary-700 mb-3">
                  Finance
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Total Fees (₹) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      placeholder="e.g. 50000"
                      className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      value={formData.totalFees}
                      onChange={(e) => setFormData({ ...formData, totalFees: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  disabled={saving}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium shadow-sm transition-colors disabled:opacity-50"
                >
                  {saving ? 'Saving...' : isEditing ? 'Update Student' : 'Save Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
