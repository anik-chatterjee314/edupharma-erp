const BASE = 'http://localhost:5000/api';
let token = '';

async function api(method, path, body = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (token) opts.headers.Authorization = `Bearer ${token}`;
  if (body) opts.body = JSON.stringify(body);
  const r = await fetch(`${BASE}${path}`, opts);
  const data = r.headers.get('content-type')?.includes('json') ? await r.json() : await r.text();
  return { status: r.status, data };
}

console.log('══════════════════════════════════════════════════');
console.log('   EDUPHARMA ERP — COMPLETE SYSTEM TEST');
console.log('══════════════════════════════════════════════════\n');

// 1. Setup admin password
console.log('── AUTH ──');
let r = await api('POST', '/auth/setup-password', { email: 'admin@edupharmaacademy.in', password: 'Admin@123' });
console.log(`  Setup password: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

r = await api('POST', '/auth/login', { email: 'admin@edupharmaacademy.in', password: 'Admin@123' });
console.log(`  Login: ${r.status === 200 ? '✅' : '❌'} ${r.status} role=${r.data.user?.role}`);
token = r.data.token;

r = await api('GET', '/auth/me');
console.log(`  Auth /me: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

// 2. Settings (previously broken)
console.log('\n── SETTINGS (was broken) ──');
r = await api('GET', '/settings/courses');
console.log(`  GET courses: ${r.status === 200 ? '✅' : '❌'} ${r.status} (${Array.isArray(r.data) ? r.data.length : '?'} records)`);

r = await api('GET', '/settings/batches');
console.log(`  GET batches: ${r.status === 200 ? '✅' : '❌'} ${r.status} (${Array.isArray(r.data) ? r.data.length : '?'} records)`);

r = await api('GET', '/settings/subjects');
console.log(`  GET subjects: ${r.status === 200 ? '✅' : '❌'} ${r.status} (${Array.isArray(r.data) ? r.data.length : '?'} records)`);

r = await api('GET', '/settings');
console.log(`  GET academy settings: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

// 3. Create a student
console.log('\n── STUDENT CRUD ──');
const courses = (await api('GET', '/settings/courses')).data;
const batches = (await api('GET', '/settings/batches')).data;

r = await api('POST', '/students', {
  name: 'Test Student', email: 'test.student@example.com', phone: '9876543210',
  courseId: courses[0].id, batchId: batches[0].id, totalFees: 50000,
  parentName: 'Parent Name', parentPhone: '9876543211', address: 'Test Address', dob: '2005-01-15'
});
console.log(`  Create student: ${r.status === 201 ? '✅' : '❌'} ${r.status}`);
const studentId = r.data?.id;
const studentUserId = r.data?.userId;

r = await api('GET', '/students');
const studentList = r.data?.data || r.data;
console.log(`  List students: ${r.status === 200 ? '✅' : '❌'} ${r.status} (${Array.isArray(studentList) ? studentList.length : '?'} records)`);

r = await api('GET', `/students/${studentId}`);
console.log(`  Get student: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

// 4. Payments (previously had mocked summary)
console.log('\n── PAYMENTS ──');
r = await api('POST', '/payments', {
  studentId, amount: 10000, paymentMode: 'Cash', remarks: 'First installment', date: '2026-10-01'
});
console.log(`  Create payment: ${r.status === 201 ? '✅' : '❌'} ${r.status} receipt=${r.data?.receiptNo}`);
const paymentId = r.data?.id;

r = await api('GET', '/payments');
console.log(`  List payments: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

r = await api('GET', '/payments/summary');
console.log(`  Payment summary: ${r.status === 200 ? '✅' : '❌'} ${r.status} collected=₹${r.data?.totalCollected} pending=₹${r.data?.pendingFees} monthly=${r.data?.monthlyCollection?.length} entries`);

r = await api('GET', `/payments/${paymentId}/receipt`);
console.log(`  Receipt: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

// 5. Tests (previously broken — title→name, isPublished→published)
console.log('\n── TESTS (was broken) ──');
const subjects = (await api('GET', '/settings/subjects')).data;

r = await api('POST', '/tests', {
  name: 'Unit Test 1', subjectId: subjects[0].id, batchId: batches[0].id,
  date: '2026-10-05', maxMarks: 100
});
console.log(`  Create test: ${r.status === 201 ? '✅' : '❌'} ${r.status}`);
const testId = r.data?.id;

r = await api('POST', `/tests/${testId}/marks`, [
  { studentId, status: 'PRESENT', marks: 85 }
]);
console.log(`  Add marks: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

r = await api('PATCH', `/tests/${testId}/publish`);
console.log(`  Publish test: ${r.status === 200 ? '✅' : '❌'} ${r.status} published=${r.data?.published}`);

r = await api('GET', `/tests/${testId}/results`);
console.log(`  Get results: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

// 6. Attendance
console.log('\n── ATTENDANCE ──');
r = await api('POST', '/attendance/mark', [
  { studentId, subjectId: subjects[0].id, date: '2026-10-01', status: 'PRESENT', markedById: r.data?.createdById || '' },
]);
console.log(`  Mark attendance: ${r.status === 200 || r.status === 201 ? '✅' : '❌'} ${r.status}`);

r = await api('GET', `/attendance/student/${studentId}`);
console.log(`  Student attendance: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

r = await api('GET', `/attendance/summary/${studentId}`);
console.log(`  Attendance summary: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

// 7. Documents (previously broken — uploadDate→createdAt)
console.log('\n── DOCUMENTS (was broken) ──');
r = await api('GET', `/documents/student/${studentId}`);
console.log(`  Student documents: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

// 8. Reminders (previously broken — parseInt, description→notes)
console.log('\n── REMINDERS (was broken) ──');
r = await api('POST', '/reminders', {
  studentId, title: 'Fee Reminder', type: 'Fee', dueDate: '2026-10-15', priority: 'HIGH', notes: 'Pay remaining fees'
});
console.log(`  Create reminder: ${r.status === 201 ? '✅' : '❌'} ${r.status}`);
const reminderId = r.data?.id;

r = await api('GET', '/reminders');
console.log(`  List reminders: ${r.status === 200 ? '✅' : '❌'} ${r.status} (${Array.isArray(r.data) ? r.data.length : '?'} records)`);

// 9. Notifications (previously broken — parseInt, isRead→read)
console.log('\n── NOTIFICATIONS (was broken) ──');
r = await api('POST', '/notifications', {
  studentId, title: 'Welcome', message: 'Welcome to EduPharma Academy!', type: 'General'
});
console.log(`  Create notification: ${r.status === 201 ? '✅' : '❌'} ${r.status}`);
const notifId = r.data?.id;

r = await api('PATCH', `/notifications/${notifId}/read`);
console.log(`  Mark read: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

// 10. Finance (previously broken — expense title)
console.log('\n── ACADEMY FINANCE (was broken) ──');
r = await api('POST', '/finance/income', {
  date: '2026-10-01', category: 'Tuition', amount: 50000, paymentMethod: 'Bank Transfer',
  source: 'Student Fees', description: 'October collection', remarks: ''
});
console.log(`  Create income: ${r.status === 201 ? '✅' : '❌'} ${r.status}`);

r = await api('POST', '/finance/expenses', {
  date: '2026-10-01', category: 'Salary', amount: 25000, paymentMethod: 'Bank Transfer',
  vendor: 'Staff', description: 'October salaries', remarks: ''
});
console.log(`  Create expense: ${r.status === 201 ? '✅' : '❌'} ${r.status}`);

r = await api('GET', '/finance/summary');
console.log(`  Finance summary: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

r = await api('GET', '/finance/pnl');
console.log(`  P&L report: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

// 11. Reports (previously broken — testResult→Mark)
console.log('\n── REPORTS (was broken) ──');
r = await api('GET', '/reports/students');
console.log(`  Student report: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

r = await api('GET', '/reports/fees');
console.log(`  Fees report: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

r = await api('GET', '/reports/tests');
console.log(`  Tests report: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

r = await api('GET', '/reports/finance');
console.log(`  Finance report: ${r.status === 200 ? '✅' : '❌'} ${r.status}`);

// 12. Audit Log
console.log('\n── AUDIT LOG (new) ──');
r = await api('GET', '/audit');
console.log(`  Audit logs: ${r.status === 200 ? '✅' : '❌'} ${r.status} (${Array.isArray(r.data) ? r.data.length : '?'} entries)`);

// 13. Frontend serving
console.log('\n── FRONTEND SERVING ──');
const pages = ['/', '/login', '/setup-password', '/admin/dashboard', '/student/dashboard'];
for (const page of pages) {
  const resp = await fetch(`http://localhost:5000${page}`);
  console.log(`  ${page}: ${resp.status === 200 ? '✅' : '❌'} ${resp.status}`);
}

// 14. Security — student cannot access admin routes
console.log('\n── SECURITY ──');
// Setup student password and login as student
await api('POST', '/auth/setup-password', { email: 'test.student@example.com', password: 'Student@123' });
const studentLogin = await api('POST', '/auth/login', { email: 'test.student@example.com', password: 'Student@123' });
const studentToken = studentLogin.data.token;
console.log(`  Student login: ${studentLogin.status === 200 ? '✅' : '❌'} ${studentLogin.status} role=${studentLogin.data.user?.role}`);

// Try admin-only endpoints with student token
const adminEndpoints = ['/students', '/payments', '/finance/income', '/reminders', '/audit'];
for (const ep of adminEndpoints) {
  const sr = await fetch(`${BASE}${ep}`, { headers: { Authorization: `Bearer ${studentToken}` } });
  console.log(`  Student→GET ${ep}: ${sr.status === 403 ? '✅ BLOCKED' : '❌ ' + sr.status}`);
}

console.log('\n══════════════════════════════════════════════════');
console.log('   ALL TESTS COMPLETE');
console.log('══════════════════════════════════════════════════\n');
