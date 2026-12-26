import React, { useState, useEffect } from 'react';
import { Lock, Eye, EyeOff, Save, Plus, Trash2, BookOpen, Users, GraduationCap, Mail, Send, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { useApp } from '../../contexts/AppContext';
import { api } from '../../services/api';

const PasswordTab = () => {
  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword,
        newPassword
      });
      toast.success('Password changed successfully');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error(err.message || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <div className="flex items-center gap-2 mb-6">
        <Lock className="h-5 w-5 text-gray-500" />
        <h2 className="text-lg font-semibold text-gray-900">Change Admin Password</h2>
      </div>
      
      <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
          <div className="relative">
            <input
              type={showCurrentPassword ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowCurrentPassword(!showCurrentPassword)}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
            >
              {showCurrentPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
          <div className="relative">
            <input
              type={showNewPassword ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowNewPassword(!showNewPassword)}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
            >
              {showNewPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
          <div className="relative">
            <input
              type={showConfirmPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
            >
              {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>
        
        <div className="pt-2">
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 focus:ring-4 focus:ring-primary-200 disabled:opacity-50 transition-colors"
          >
            <Save className="h-4 w-4" />
            {loading ? 'Saving...' : 'Update Password'}
          </button>
        </div>
      </form>
    </div>
  );
};

const CoursesTab = () => {
  const { courses, loadAllData } = useApp();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({ name: '', fullName: '', duration: '' });

  const handleAdd = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/settings/courses', formData);
      toast.success('Course added successfully');
      setFormData({ name: '', fullName: '', duration: '' });
      loadAllData();
    } catch (err) {
      toast.error(err.message || 'Failed to add course');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this course?')) return;
    try {
      await api.delete(`/settings/courses/${id}`);
      toast.success('Course deleted');
      loadAllData();
    } catch (err) {
      toast.error(err.message || 'Failed to delete course');
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-6">Manage Courses</h2>
      
      <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8 bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div>
          <input type="text" placeholder="Short Name (e.g. B.Pharm)" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
        </div>
        <div>
          <input type="text" placeholder="Full Name" value={formData.fullName} onChange={e => setFormData({...formData, fullName: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
        </div>
        <div>
          <input type="text" placeholder="Duration (e.g. 4 Years)" value={formData.duration} onChange={e => setFormData({...formData, duration: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
        </div>
        <div className="flex items-end">
          <button type="submit" disabled={loading} className="w-full flex justify-center items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700">
            <Plus className="h-4 w-4" /> Add
          </button>
        </div>
      </form>

      <div className="overflow-x-auto border border-gray-200 rounded-lg">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Short Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Full Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Duration</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Action</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {courses.map(course => (
              <tr key={course.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{course.name}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{course.fullName}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{course.duration}</td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <button onClick={() => handleDelete(course.id)} className="text-red-600 hover:text-red-900"><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
            {courses.length === 0 && (
              <tr><td colSpan="4" className="px-6 py-4 text-center text-sm text-gray-500">No courses found</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const BatchesTab = () => {
  const { batches, loadAllData } = useApp();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({ name: '', year: '', section: '' });

  const handleAdd = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/settings/batches', formData);
      toast.success('Batch added successfully');
      setFormData({ name: '', year: '', section: '' });
      loadAllData();
    } catch (err) {
      toast.error(err.message || 'Failed to add batch');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this batch?')) return;
    try {
      await api.delete(`/settings/batches/${id}`);
      toast.success('Batch deleted');
      loadAllData();
    } catch (err) {
      toast.error(err.message || 'Failed to delete batch');
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-6">Manage Batches</h2>
      
      <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8 bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div>
          <input type="text" placeholder="Name (e.g. BATCH 2024)" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
        </div>
        <div>
          <input type="text" placeholder="Year (e.g. 2024)" value={formData.year} onChange={e => setFormData({...formData, year: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
        </div>
        <div>
          <input type="text" placeholder="Section (e.g. A)" value={formData.section} onChange={e => setFormData({...formData, section: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
        </div>
        <div className="flex items-end">
          <button type="submit" disabled={loading} className="w-full flex justify-center items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700">
            <Plus className="h-4 w-4" /> Add
          </button>
        </div>
      </form>

      <div className="overflow-x-auto border border-gray-200 rounded-lg">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Batch Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Year</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Section</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Action</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {batches.map(batch => (
              <tr key={batch.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{batch.name}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{batch.year}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{batch.section}</td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <button onClick={() => handleDelete(batch.id)} className="text-red-600 hover:text-red-900"><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
            {batches.length === 0 && (
              <tr><td colSpan="4" className="px-6 py-4 text-center text-sm text-gray-500">No batches found</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const SubjectsTab = () => {
  const { subjects, loadAllData } = useApp();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({ name: '', code: '' });

  const handleAdd = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/settings/subjects', formData);
      toast.success('Subject added successfully');
      setFormData({ name: '', code: '' });
      loadAllData();
    } catch (err) {
      toast.error(err.message || 'Failed to add subject');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this subject?')) return;
    try {
      const token = localStorage.getItem('edupharma_token');
      const res = await fetch(`/api/settings/subjects/${id}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 409 && data.requiresForce) {
        const confirmForce = window.confirm(
          `${data.message}\n\nDo you want to permanently delete this subject AND all linked tests, marks, attendance records, and study materials?`
        );
        if (!confirmForce) return;
        await api.delete(`/settings/subjects/${id}?force=true`);
        toast.success('Subject and all linked records deleted');
        loadAllData();
        return;
      }

      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to delete subject');
      }

      toast.success(data.message || 'Subject deleted');
      loadAllData();
    } catch (err) {
      toast.error(err.message || 'Failed to delete subject');
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-6">Manage Subjects</h2>
      
      <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8 bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div>
          <input type="text" placeholder="Subject Name" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
        </div>
        <div>
          <input type="text" placeholder="Subject Code (e.g. BP101T)" value={formData.code} onChange={e => setFormData({...formData, code: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-md" required />
        </div>
        <div className="flex items-end">
          <button type="submit" disabled={loading} className="w-full flex justify-center items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700">
            <Plus className="h-4 w-4" /> Add
          </button>
        </div>
      </form>

      <div className="overflow-x-auto border border-gray-200 rounded-lg">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Subject Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Subject Code</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Action</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {subjects.map(subject => (
              <tr key={subject.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{subject.name}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{subject.code}</td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <button onClick={() => handleDelete(subject.id)} className="text-red-600 hover:text-red-900"><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
            {subjects.length === 0 && (
              <tr><td colSpan="3" className="px-6 py-4 text-center text-sm text-gray-500">No subjects found</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const EmailSetupTab = () => {
  const { settings, updateSettings } = useApp();
  const [formData, setFormData] = useState({
    smtpHost: 'smtp.gmail.com',
    smtpPort: 587,
    smtpSecure: false,
    smtpUser: '',
    smtpPass: '',
    smtpFrom: '',
    appUrl: window.location.origin,
  });
  const [showPass, setShowPass] = useState(false);
  const [passSet, setPassSet] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testEmail, setTestEmail] = useState('');

  useEffect(() => {
    if (settings && Object.keys(settings).length > 0) {
      setFormData({
        smtpHost: settings.smtpHost || 'smtp.gmail.com',
        smtpPort: settings.smtpPort || 587,
        smtpSecure: Boolean(settings.smtpSecure),
        smtpUser: settings.smtpUser || '',
        smtpPass: '',
        smtpFrom: settings.smtpFrom || '',
        appUrl: settings.appUrl || window.location.origin,
      });
      setPassSet(Boolean(settings.smtpPassSet));
      if (!testEmail && settings.smtpUser) setTestEmail(settings.smtpUser);
    }
  }, [settings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        smtpHost: formData.smtpHost.trim(),
        smtpPort: Number(formData.smtpPort) || 587,
        smtpSecure: Boolean(formData.smtpSecure),
        smtpUser: formData.smtpUser.trim(),
        smtpFrom: (formData.smtpFrom || formData.smtpUser).trim(),
        appUrl: formData.appUrl.trim(),
      };
      if (formData.smtpPass.trim()) {
        payload.smtpPass = formData.smtpPass.trim();
      }
      const updated = await updateSettings(payload);
      setPassSet(Boolean(updated?.smtpPassSet));
      setFormData(prev => ({ ...prev, smtpPass: '' }));
      if (!testEmail && payload.smtpUser) setTestEmail(payload.smtpUser);
      toast.success('Email settings saved!');
    } catch (err) {
      toast.error(err.message || 'Failed to save email settings');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (!testEmail.trim()) {
      toast.error('Enter an email address to send the test email to');
      return;
    }
    setTesting(true);
    try {
      const res = await api.post('/settings/test-email', { to: testEmail.trim() });
      toast.success(res?.message || 'Test email sent!');
    } catch (err) {
      toast.error(err.message || 'Failed to send test email');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Mail className="h-5 w-5 text-primary-600" />
          <h2 className="text-lg font-semibold text-gray-900">Email Setup (Password Reset Links)</h2>
        </div>
        <p className="text-sm text-gray-500">
          Connect a Gmail (or custom SMTP) account here so Forgot Password emails work automatically — no need to edit any files.
        </p>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-xs text-blue-900 space-y-1">
        <p className="font-semibold">Quick Gmail Setup (2 minutes):</p>
        <p>1. Enable <strong>2-Step Verification</strong> on your Google account.</p>
        <p>2. Open <strong>https://myaccount.google.com/apppasswords</strong> and create a 16-letter App Password.</p>
        <p>3. Enter your Gmail address and paste that 16-letter App Password below, then click <strong>Save Settings</strong>.</p>
      </div>

      <form onSubmit={handleSave} className="space-y-4 max-w-lg">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Gmail / SMTP Email Address</label>
          <input
            type="email"
            placeholder="youracademy@gmail.com"
            value={formData.smtpUser}
            onChange={e => setFormData({ ...formData, smtpUser: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-2">
            16-Character App Password
            {passSet && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                <CheckCircle2 className="h-3 w-3" /> Saved
              </span>
            )}
          </label>
          <div className="relative">
            <input
              type={showPass ? 'text' : 'password'}
              placeholder={passSet ? 'Leave blank to keep saved password' : 'Paste 16-character app password'}
              value={formData.smtpPass}
              onChange={e => setFormData({ ...formData, smtpPass: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none pr-10"
              required={!passSet}
            />
            <button
              type="button"
              onClick={() => setShowPass(!showPass)}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
            >
              {showPass ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">SMTP Host</label>
            <input
              type="text"
              value={formData.smtpHost}
              onChange={e => setFormData({ ...formData, smtpHost: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">SMTP Port</label>
            <input
              type="number"
              value={formData.smtpPort}
              onChange={e => setFormData({ ...formData, smtpPort: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Sender Display Name / From (optional)</label>
          <input
            type="text"
            placeholder='EduPharma Academy <youracademy@gmail.com>'
            value={formData.smtpFrom}
            onChange={e => setFormData({ ...formData, smtpFrom: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Website URL (used inside reset links)</label>
          <input
            type="text"
            placeholder="http://localhost:5000 or https://portal.yourdomain.com"
            value={formData.appUrl}
            onChange={e => setFormData({ ...formData, appUrl: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors font-medium"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>

      <div className="pt-5 border-t border-gray-200 max-w-lg">
        <h3 className="text-sm font-semibold text-gray-900 mb-2">Verify Email Delivery</h3>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="email"
            placeholder="Recipient email to test"
            value={testEmail}
            onChange={e => setTestEmail(e.target.value)}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none text-sm"
          />
          <button
            type="button"
            onClick={handleTest}
            disabled={testing}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 text-sm font-medium whitespace-nowrap"
          >
            <Send className="h-4 w-4" />
            {testing ? 'Sending...' : 'Send Test Email'}
          </button>
        </div>
      </div>
    </div>
  );
};

const AdminSettings = () => {
  const [activeTab, setActiveTab] = useState('email');
  
  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">System Settings</h1>
        <p className="text-gray-500 mt-1">Manage system configurations and your account.</p>
      </div>
      
      <div className="flex flex-col md:flex-row gap-6">
        {/* Sidebar Navigation */}
        <div className="w-full md:w-64 flex-shrink-0">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <nav className="flex flex-col">
              <button
                onClick={() => setActiveTab('email')}
                className={`flex items-center gap-3 px-4 py-3 text-left transition-colors ${activeTab === 'email' ? 'bg-primary-50 text-primary-700 border-l-4 border-primary-600' : 'text-gray-600 hover:bg-gray-50 border-l-4 border-transparent'}`}
              >
                <Mail className="h-5 w-5" />
                <span className="font-medium">Email Setup</span>
              </button>
              <button
                onClick={() => setActiveTab('password')}
                className={`flex items-center gap-3 px-4 py-3 text-left transition-colors ${activeTab === 'password' ? 'bg-primary-50 text-primary-700 border-l-4 border-primary-600' : 'text-gray-600 hover:bg-gray-50 border-l-4 border-transparent'}`}
              >
                <Lock className="h-5 w-5" />
                <span className="font-medium">Password</span>
              </button>
              <button
                onClick={() => setActiveTab('courses')}
                className={`flex items-center gap-3 px-4 py-3 text-left transition-colors ${activeTab === 'courses' ? 'bg-primary-50 text-primary-700 border-l-4 border-primary-600' : 'text-gray-600 hover:bg-gray-50 border-l-4 border-transparent'}`}
              >
                <GraduationCap className="h-5 w-5" />
                <span className="font-medium">Courses</span>
              </button>
              <button
                onClick={() => setActiveTab('batches')}
                className={`flex items-center gap-3 px-4 py-3 text-left transition-colors ${activeTab === 'batches' ? 'bg-primary-50 text-primary-700 border-l-4 border-primary-600' : 'text-gray-600 hover:bg-gray-50 border-l-4 border-transparent'}`}
              >
                <Users className="h-5 w-5" />
                <span className="font-medium">Batches</span>
              </button>
              <button
                onClick={() => setActiveTab('subjects')}
                className={`flex items-center gap-3 px-4 py-3 text-left transition-colors ${activeTab === 'subjects' ? 'bg-primary-50 text-primary-700 border-l-4 border-primary-600' : 'text-gray-600 hover:bg-gray-50 border-l-4 border-transparent'}`}
              >
                <BookOpen className="h-5 w-5" />
                <span className="font-medium">Subjects</span>
              </button>
            </nav>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1">
          {activeTab === 'email' && <EmailSetupTab />}
          {activeTab === 'password' && <PasswordTab />}
          {activeTab === 'courses' && <CoursesTab />}
          {activeTab === 'batches' && <BatchesTab />}
          {activeTab === 'subjects' && <SubjectsTab />}
        </div>
      </div>
    </div>
  );
};

export default AdminSettings;
