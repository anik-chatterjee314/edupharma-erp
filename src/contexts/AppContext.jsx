import { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

const AppContext = createContext(null);

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
};

export const AppProvider = ({ children }) => {
  const { user, isAdmin, isStudent, isAuthenticated } = useAuth();

  // Reference data
  const [courses, setCourses] = useState([]);
  const [batches, setBatches] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [settings, setSettings] = useState({});

  // Entity data arrays (pre-fetched for page compatibility)
  const [students, setStudents] = useState([]);
  const [payments, setPayments] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [tests, setTests] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [studyMaterials, setStudyMaterials] = useState([]);
  const [income, setIncome] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [dataLoaded, setDataLoaded] = useState(false);

  // Constants for dropdowns ({ id, name } objects)
  const COURSES = useMemo(() => courses, [courses]);
  const BATCHES = useMemo(() => batches, [batches]);
  const SUBJECTS = useMemo(() => subjects, [subjects]);
  const ACADEMIC_YEARS = ['2024-25', '2025-26', '2026-27'];

  // ─── Load all data on authentication ───
  useEffect(() => {
    if (!isAuthenticated) {
      setDataLoaded(false);
      return;
    }
    loadAllData();
  }, [isAuthenticated, isAdmin]);

  const loadAllData = async () => {
    try {
      // Load reference data first
      const [coursesData, batchesData, subjectsData] = await Promise.all([
        api.get('/settings/courses'),
        api.get('/settings/batches'),
        api.get('/settings/subjects'),
      ]);
      setCourses(coursesData);
      setBatches(batchesData);
      setSubjects(subjectsData);

      if (isAdmin) {
        // Admin: load everything
        const [
          studentsData, paymentsData, testsData,
          incomeData, expensesData, remindersData, notifData, docsData, materialsData
        ] = await Promise.all([
          api.get('/students'),
          api.get('/payments'),
          api.get('/tests'),
          api.get('/finance/income'),
          api.get('/finance/expenses'),
          api.get('/reminders'),
          api.get('/notifications'),
          api.get('/documents').catch(() => []),
          api.get('/materials').catch(() => []),
        ]);
        setStudents(studentsData.data || studentsData);
        setPayments(paymentsData.data || paymentsData);
        setTests(testsData);
        setIncome(incomeData);
        setExpenses(expensesData);
        setReminders(remindersData);
        setNotifications(notifData);
        setDocuments(docsData || []);
        setStudyMaterials(materialsData || []);

        // Load settings
        try {
          const settingsData = await api.get('/settings');
          setSettings(settingsData);
        } catch (e) { console.warn('Settings load failed:', e); }
      } else if (user?.studentId || user?.student?.id || user?.id) {
        // Student: load own data
        const studentId = user.studentId || user.student?.id || user.id;
        const [paymentsData, docsData, materialsData, notifData, attData, testsData] = await Promise.all([
          api.get(`/payments/student/${studentId}`).catch(() => []),
          api.get(`/documents/student/${studentId}`).catch(() => []),
          api.get('/materials').catch(() => []),
          api.get('/notifications').catch(() => []),
          api.get(`/attendance/student/${studentId}`).catch(() => []),
          api.get('/tests').catch(() => []),
        ]);
        setPayments(paymentsData.data || paymentsData);
        setDocuments(docsData);
        setStudyMaterials(materialsData);
        setNotifications(notifData);
        setAttendance(Array.isArray(attData) ? attData : (attData?.data || []));
        setTests(Array.isArray(testsData) ? testsData : (testsData?.data || []));
      }

      setDataLoaded(true);
    } catch (err) {
      console.error('Failed to load data:', err);
      setDataLoaded(true); // Still mark loaded so UI isn't stuck
    }
  };

  // ─── Refresh helpers ───
  const refreshStudents = useCallback(async () => {
    try {
      const data = await api.get('/students');
      const list = data.data || data;
      setStudents(list);
      return list;
    } catch (e) { console.error(e); return students; }
  }, [students]);

  const refreshPayments = useCallback(async () => {
    try {
      const data = await api.get('/payments');
      const list = data.data || data;
      setPayments(list);
      return list;
    } catch (e) { console.error(e); return payments; }
  }, [payments]);

  // ─── Student CRUD ───
  const addStudent = useCallback(async (studentData) => {
    const result = await api.post('/students', studentData);
    setStudents(prev => [...prev, result]);
    return result;
  }, []);

  const updateStudent = useCallback(async (id, updates) => {
    const result = await api.put(`/students/${id}`, updates);
    setStudents(prev => prev.map(s => s.id === id ? result : s));
    return result;
  }, []);

  const deactivateStudent = useCallback(async (id) => {
    const result = await api.patch(`/students/${id}/status`);
    setStudents(prev => prev.map(s => s.id === id ? result : s));
    return result;
  }, []);

  const deleteStudent = useCallback(async (id) => {
    const result = await api.delete(`/students/${id}`);
    setStudents(prev => prev.filter(s => s.id !== id));
    setPayments(prev => prev.filter(p => p.studentId !== id));
    setAttendance(prev => prev.filter(a => a.studentId !== id));
    setDocuments(prev => prev.filter(d => d.studentId !== id));
    setReminders(prev => prev.filter(r => r.studentId !== id));
    setNotifications(prev => prev.filter(n => n.studentId !== id));
    return result;
  }, []);

  const getStudentById = useCallback(async (id) => {
    return api.get(`/students/${id}`);
  }, []);

  // ─── Payments ───
  const addPayment = useCallback(async (paymentData) => {
    const result = await api.post('/payments', paymentData);
    setPayments(prev => [...prev, result]);
    return result;
  }, []);

  const updatePayment = useCallback(async (id, updates) => {
    const result = await api.put(`/payments/${id}`, updates);
    setPayments(prev => prev.map(p => p.id === id ? result : p));
    return result;
  }, []);

  const deletePayment = useCallback(async (id) => {
    await api.delete(`/payments/${id}`);
    setPayments(prev => prev.filter(p => p.id !== id));
  }, []);

  const getPaymentReceipt = useCallback(async (id) => {
    return api.get(`/payments/${id}/receipt`);
  }, []);

  // ─── Attendance ───
  const markAttendance = useCallback(async (records) => {
    const result = await api.post('/attendance/mark', { records });
    // Refresh attendance after marking
    return result;
  }, []);

  const getAttendanceForStudent = useCallback(async (studentId, filters = {}) => {
    const params = new URLSearchParams(filters).toString();
    return api.get(`/attendance/student/${studentId}${params ? `?${params}` : ''}`);
  }, []);

  const getBatchAttendance = useCallback(async (batchId, filters = {}) => {
    const params = new URLSearchParams(filters).toString();
    return api.get(`/attendance/batch/${batchId}${params ? `?${params}` : ''}`);
  }, []);

  // ─── Synchronous summary helpers (compute from pre-fetched data) ───
  const getStudentFeeSummary = useCallback((studentId) => {
    const student = students.find(s => s.id === studentId) || user;
    const studentPayments = payments.filter(p => p.studentId === studentId);
    const totalPaid = studentPayments.reduce((sum, p) => sum + p.amount, 0);
    const totalFees = student?.totalFees || 0;
    const remaining = Math.max(totalFees - totalPaid, 0);
    return {
      totalFees,
      totalPaid,
      remaining,
      remainingBalance: remaining,
      payments: studentPayments,
      status: remaining <= 0 ? 'Paid' : 'Pending',
    };
  }, [students, payments, user]);

  // Alias for student Finance page compatibility
  const getPaymentsForStudent = useCallback((studentId) => {
    return payments.filter(p => p.studentId === studentId);
  }, [payments]);

  // Penalty config from settings
  const penaltyConfig = useMemo(() => ({
    type: settings?.penaltyType || 'daily',
    amount: settings?.penaltyAmount || 50,
    gracePeriodDays: settings?.gracePeriod || 7,
    maxPenalty: settings?.maxPenalty || 2000,
  }), [settings]);

  const getStudentAttendanceSummary = useCallback((studentId) => {
    const studentAtt = attendance.filter(a => a.studentId === studentId);
    const total = studentAtt.length;
    const present = studentAtt.filter(a => a.status === 'PRESENT').length;
    const totalAbsent = total - present;
    const overallPercentage = total > 0 ? Math.round((present / total) * 100) : 0;

    // Build subject-wise summary
    const subjectMap = {};
    studentAtt.forEach(r => {
      const key = r.subjectId;
      if (!subjectMap[key]) {
        subjectMap[key] = {
          subjectId: key,
          subjectName: r.subject?.name || key,
          totalClasses: 0, present: 0, absent: 0,
        };
      }
      subjectMap[key].totalClasses++;
      if (r.status === 'PRESENT') subjectMap[key].present++;
      else subjectMap[key].absent++;
    });
    const subjects = Object.values(subjectMap).map(s => ({
      ...s,
      percentage: s.totalClasses > 0 ? parseFloat(((s.present / s.totalClasses) * 100).toFixed(2)) : 0,
    }));

    // Build monthly attendance trend
    const monthMap = {};
    studentAtt.forEach(r => {
      const month = r.date ? String(r.date).substring(0, 7) : null;
      if (!month) return;
      if (!monthMap[month]) monthMap[month] = { month, present: 0, total: 0 };
      monthMap[month].total++;
      if (r.status === 'PRESENT') monthMap[month].present++;
    });
    const monthlyData = Object.values(monthMap)
      .sort((a, b) => a.month.localeCompare(b.month))
      .map(m => ({
        month: m.month,
        percentage: m.total > 0 ? Math.round((m.present / m.total) * 100) : 0,
      }));

    return {
      totalClasses: total,
      totalPresent: present,
      totalAbsent,
      overallPercentage,
      subjects,
      monthlyData,
    };
  }, [attendance]);

  const getStudentTestSummary = useCallback((studentId) => {
    const publishedTests = tests.filter(t => t.published);
    const studentMarks = publishedTests.flatMap(t =>
      (t.marks || []).filter(m => m.studentId === studentId)
    );
    const taken = studentMarks.filter(m => m.status !== 'ABSENT');
    const totalTests = publishedTests.length;
    const avgPercentage = taken.length > 0
      ? taken.reduce((sum, m) => sum + m.percentage, 0) / taken.length
      : 0;
    const passed = taken.filter(m => m.percentage >= 40).length;
    const best = taken.length > 0 ? Math.max(...taken.map(m => m.percentage)) : 0;
    const lowest = taken.length > 0 ? Math.min(...taken.map(m => m.percentage)) : 0;
    const ranks = taken.filter(m => m.rank).map(m => m.rank);
    return {
      totalTests,
      taken: taken.length,
      avgPercentage: Math.round(avgPercentage),
      averageScore: Math.round(avgPercentage), // alias
      passed,
      failed: taken.length - passed,
      passRate: taken.length > 0 ? Math.round((passed / taken.length) * 100) : 0,
      best: Math.round(best),
      bestScore: Math.round(best), // alias
      lowest: Math.round(lowest),
      lowestScore: Math.round(lowest), // alias
      testsTaken: taken.length,
      rank: ranks.length > 0 ? Math.min(...ranks) : '-',
    };
  }, [tests]);

  const getNotificationsForStudent = useCallback((studentId) => {
    return notifications.filter(n => n.studentId === studentId || !studentId);
  }, [notifications]);

  // ─── Tests & Marks ───
  const refreshTests = useCallback(async () => {
    try {
      const data = await api.get('/tests');
      const list = Array.isArray(data) ? data : (data?.data || []);
      setTests(list);
      return list;
    } catch (e) { console.error(e); return tests; }
  }, [tests]);

  const addTest = useCallback(async (testData) => {
    const result = await api.post('/tests', testData);
    setTests(prev => [...prev, result]);
    return result;
  }, []);

  const updateTest = useCallback(async (id, updates) => {
    const result = await api.put(`/tests/${id}`, updates);
    setTests(prev => prev.map(t => t.id === id ? result : t));
    return result;
  }, []);

  const publishTest = useCallback(async (id) => {
    const result = await api.patch(`/tests/${id}/publish`);
    setTests(prev => prev.map(t => t.id === id ? result : t));
    return result;
  }, []);

  const updateMarks = useCallback(async (testId, marksData) => {
    const result = await api.post(`/tests/${testId}/marks`, { marks: marksData });
    // Refresh tests to get updated marks
    try {
      const testsData = await api.get('/tests');
      setTests(testsData);
    } catch (e) { console.error(e); }
    return result;
  }, []);

  const getTestResults = useCallback(async (testId) => {
    return api.get(`/tests/${testId}/results`);
  }, []);

  // ─── Documents ───
  const refreshDocuments = useCallback(async () => {
    try {
      const data = await api.get('/documents');
      setDocuments(data || []);
      return data;
    } catch (e) {
      console.error(e);
      return documents;
    }
  }, [documents]);

  const addDocument = useCallback(async (formData) => {
    const result = await api.upload('/documents/upload', formData);
    setDocuments(prev => [result, ...prev]);
    return result;
  }, []);

  const deleteDocument = useCallback(async (id) => {
    await api.delete(`/documents/${id}`);
    setDocuments(prev => prev.filter(d => d.id !== id));
  }, []);

  const getDocumentsForStudent = useCallback((studentId) => {
    return documents.filter(d => d.studentId === studentId);
  }, [documents]);

  // ─── Study Materials ───
  const refreshStudyMaterials = useCallback(async () => {
    try {
      const data = await api.get('/materials');
      setStudyMaterials(data || []);
      return data;
    } catch (e) {
      console.error(e);
      return studyMaterials;
    }
  }, [studyMaterials]);

  const addStudyMaterial = useCallback(async (formData) => {
    const result = await api.upload('/materials', formData);
    setStudyMaterials(prev => [result, ...prev]);
    return result;
  }, []);

  const deleteStudyMaterial = useCallback(async (id) => {
    await api.delete(`/materials/${id}`);
    setStudyMaterials(prev => prev.filter(m => m.id !== id));
  }, []);

  // ─── Reminders ───
  const addReminder = useCallback(async (data) => {
    const result = await api.post('/reminders', data);
    setReminders(prev => [...prev, result]);
    return result;
  }, []);

  const updateReminder = useCallback(async (id, updates) => {
    const result = await api.put(`/reminders/${id}`, updates);
    setReminders(prev => prev.map(r => r.id === id ? result : r));
    return result;
  }, []);

  const deleteReminder = useCallback(async (id) => {
    await api.delete(`/reminders/${id}`);
    setReminders(prev => prev.filter(r => r.id !== id));
  }, []);

  // ─── Academy Finance ───
  const addIncome = useCallback(async (data) => {
    const result = await api.post('/finance/income', data);
    setIncome(prev => [...prev, result]);
    return result;
  }, []);

  const updateIncome = useCallback(async (id, updates) => {
    const result = await api.put(`/finance/income/${id}`, updates);
    setIncome(prev => prev.map(i => i.id === id ? result : i));
    return result;
  }, []);

  const deleteIncome = useCallback(async (id) => {
    await api.delete(`/finance/income/${id}`);
    setIncome(prev => prev.filter(i => i.id !== id));
  }, []);

  const addExpense = useCallback(async (data) => {
    const result = await api.post('/finance/expenses', data);
    setExpenses(prev => [...prev, result]);
    return result;
  }, []);

  const updateExpense = useCallback(async (id, updates) => {
    const result = await api.put(`/finance/expenses/${id}`, updates);
    setExpenses(prev => prev.map(e => e.id === id ? result : e));
    return result;
  }, []);

  const deleteExpense = useCallback(async (id) => {
    await api.delete(`/finance/expenses/${id}`);
    setExpenses(prev => prev.filter(e => e.id !== id));
  }, []);

  const getFinanceSummary = useCallback(async () => {
    return api.get('/finance/summary');
  }, []);

  const getFinancePnL = useCallback(async () => {
    return api.get('/finance/pnl');
  }, []);

  // ─── Notifications ───
  const markNotificationRead = useCallback(async (id) => {
    await api.patch(`/notifications/${id}/read`);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  }, []);

  const addNotification = useCallback(async (data) => {
    const result = await api.post('/notifications', data);
    setNotifications(prev => [...prev, result]);
    return result;
  }, []);

  // ─── Settings ───
  const updateSettings = useCallback(async (updates) => {
    const result = await api.put('/settings', updates);
    setSettings(result);
    return result;
  }, []);

  // ─── Reports ───
  const fetchReport = useCallback(async (type, filters = {}) => {
    const params = new URLSearchParams(filters).toString();
    return api.get(`/reports/${type}${params ? `?${params}` : ''}`);
  }, []);

  // ─── Course/Batch/Subject management ───
  const addCourse = useCallback(async (data) => {
    const result = await api.post('/settings/courses', data);
    setCourses(prev => [...prev, result]);
    return result;
  }, []);

  const addBatch = useCallback(async (data) => {
    const result = await api.post('/settings/batches', data);
    setBatches(prev => [...prev, result]);
    return result;
  }, []);

  const addSubject = useCallback(async (data) => {
    const result = await api.post('/settings/subjects', data);
    setSubjects(prev => [...prev, result]);
    return result;
  }, []);

  const value = {
    // Reference data (arrays + name strings)
    courses, batches, subjects, settings, dataLoaded,
    COURSES, BATCHES, SUBJECTS, ACADEMIC_YEARS,

    // Entity arrays (pre-fetched, synchronous)
    students, payments, attendance, tests, documents,
    studyMaterials, income, expenses, reminders, notifications,

    // Student CRUD
    addStudent, updateStudent, deactivateStudent, deleteStudent, getStudentById,
    refreshStudents,

    // Payments
    addPayment, updatePayment, deletePayment, getPaymentReceipt, refreshPayments,

    // Attendance
    markAttendance, getAttendanceForStudent, getBatchAttendance,

    // Synchronous summary helpers (for page compatibility)
    getStudentFeeSummary, getStudentAttendanceSummary,
    getStudentTestSummary, getNotificationsForStudent,
    getPaymentsForStudent, penaltyConfig,

    // Tests
    addTest, updateTest, publishTest, updateMarks, getTestResults, refreshTests,

    // Documents
    addDocument, deleteDocument, getDocumentsForStudent, refreshDocuments,

    // Study Materials
    addStudyMaterial, deleteStudyMaterial, refreshStudyMaterials,

    // Reminders
    addReminder, updateReminder, deleteReminder,

    // Finance
    addIncome, updateIncome, deleteIncome,
    addExpense, updateExpense, deleteExpense,
    getFinanceSummary, getFinancePnL,

    // Notifications
    markNotificationRead, addNotification,

    // Settings
    updateSettings,

    // Reports
    fetchReport,

    // Course/Batch/Subject management
    addCourse, addBatch, addSubject,

    // Reload
    loadAllData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export default AppContext;
