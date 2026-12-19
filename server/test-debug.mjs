const BASE = 'http://localhost:5000/api';

// Login first
const loginR = await fetch(`${BASE}/auth/login`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'admin@edupharmaacademy.in', password: 'Admin@123' })
});
const { token } = await loginR.json();
const h = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

// Get IDs
const students = await (await fetch(`${BASE}/students`, { headers: h })).json();
const subjects = await (await fetch(`${BASE}/settings/subjects`, { headers: h })).json();
const studentId = students[0]?.id;

console.log('studentId:', studentId);
console.log('subjectId:', subjects[0]?.id);

// Test 1: Payment create
console.log('\n=== PAYMENT CREATE ===');
const payR = await fetch(`${BASE}/payments`, {
  method: 'POST', headers: h,
  body: JSON.stringify({ studentId, amount: 10000, paymentMode: 'Cash', remarks: 'Test', date: '2026-10-01' })
});
const payData = await payR.json();
console.log('Status:', payR.status);
console.log('Response:', JSON.stringify(payData, null, 2));

// Test 2: Attendance mark
console.log('\n=== ATTENDANCE MARK ===');
const attR = await fetch(`${BASE}/attendance/mark`, {
  method: 'POST', headers: h,
  body: JSON.stringify([
    { studentId, subjectId: subjects[0]?.id, date: '2026-10-02', status: 'PRESENT' }
  ])
});
const attData = await attR.json();
console.log('Status:', attR.status);
console.log('Response:', JSON.stringify(attData, null, 2));

// Test 3: Reports/tests
console.log('\n=== REPORTS TESTS ===');
const repR = await fetch(`${BASE}/reports/tests`, { headers: h });
const repData = await repR.json();
console.log('Status:', repR.status);
console.log('Response:', JSON.stringify(repData, null, 2));
