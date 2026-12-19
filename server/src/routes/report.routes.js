import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, adminOnly } from '../middleware/auth.js';

const prisma = new PrismaClient();
const router = express.Router();

router.use(authenticate, adminOnly);

router.get('/students', async (req, res) => {
    try {
        const { batchId, courseId, status } = req.query;
        let where = {};
        if (batchId) where.batchId = batchId;
        if (courseId) where.courseId = courseId;
        if (status) where.status = status;

        const students = await prisma.student.findMany({
            where,
            include: { course: true, batch: true, user: true, payments: true }
        });

        const formatted = students.map(s => {
            const totalFees = s.totalFees || 0;
            const paidFees = (s.payments || []).reduce((sum, p) => sum + (p.amount || 0), 0);
            const balance = Math.max(0, totalFees - paidFees);
            return {
                id: s.id,
                name: s.name,
                enrollmentNo: s.enrollmentNo,
                email: s.email,
                phone: s.phone,
                course: s.course?.name || '',
                batch: s.batch?.name || '',
                totalFees,
                paidFees,
                balance,
                status: s.status || 'ACTIVE'
            };
        });

        res.json(formatted);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/attendance', async (req, res) => {
    try {
        const { batchId, subjectId } = req.query;
        let where = {};
        if (batchId) where.student = { batchId };
        if (subjectId) where.subjectId = subjectId;

        const attendanceRecords = await prisma.attendance.findMany({
            where,
            include: {
                student: {
                    include: { course: true, batch: true }
                }
            }
        });
        
        const studentStats = {};
        attendanceRecords.forEach(record => {
            const sId = record.studentId;
            if (!studentStats[sId]) {
                studentStats[sId] = {
                    studentId: sId,
                    studentName: record.student?.name || '—',
                    enrollmentNo: record.student?.enrollmentNo || '—',
                    course: record.student?.course?.name || '—',
                    batch: record.student?.batch?.name || '—',
                    total: 0,
                    totalClasses: 0,
                    present: 0,
                    presentClasses: 0,
                    absent: 0,
                    absentClasses: 0
                };
            }
            studentStats[sId].total += 1;
            studentStats[sId].totalClasses += 1;
            if (record.status === 'PRESENT') {
                studentStats[sId].present += 1;
                studentStats[sId].presentClasses += 1;
            } else {
                studentStats[sId].absent += 1;
                studentStats[sId].absentClasses += 1;
            }
        });

        const report = Object.values(studentStats).map(stat => ({
            ...stat,
            percentage: stat.total > 0 ? ((stat.present / stat.total) * 100).toFixed(2) : 0,
            attendancePercentage: stat.total > 0 ? ((stat.present / stat.total) * 100).toFixed(2) : 0
        }));

        res.json(report);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/fees', async (req, res) => {
    try {
        const { batchId, status } = req.query;
        let studentWhere = {};
        if (batchId) studentWhere.batchId = batchId;
        
        const students = await prisma.student.findMany({
            where: studentWhere,
            include: { user: true, payments: true, course: true, batch: true }
        });
        
        const feeReport = students.map(student => {
            const totalFees = student.totalFees || 0;
            const totalPaid = (student.payments || []).reduce((sum, p) => sum + (p.amount || 0), 0);
            const balance = Math.max(0, totalFees - totalPaid);
            let currentStatus = balance <= 0 ? 'PAID' : (totalPaid > 0 ? 'PARTIAL' : 'PENDING');
            
            return {
                studentId: student.id,
                name: student.name,
                studentName: student.name,
                enrollmentNo: student.enrollmentNo || '',
                course: student.course?.name || '',
                batch: student.batch?.name || '',
                totalFees,
                totalPaid,
                paidFees: totalPaid,
                balance,
                remaining: balance,
                status: currentStatus
            };
        });
        
        const filtered = status ? feeReport.filter(f => f.status.toUpperCase() === status.toUpperCase()) : feeReport;
        res.json(filtered);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/tests', async (req, res) => {
    try {
        const { testId, batchId } = req.query;
        let where = {};
        if (testId) where.testId = testId;
        if (batchId) where.test = { batchId };
        
        const results = await prisma.mark.findMany({
            where,
            include: { 
                student: { select: { name: true, enrollmentNo: true } }, 
                test: { include: { subject: { select: { name: true } } } }
            }
        });
        
        const testGroups = {};
        results.forEach(r => {
            const tId = r.testId;
            if (!testGroups[tId]) {
                testGroups[tId] = {
                    testId: tId,
                    testTitle: r.test?.name || 'Unknown',
                    totalMarks: r.test?.maxMarks || 0,
                    passingMarks: r.test?.passingMarks || 0,
                    subject: r.test?.subject?.name || '',
                    students: [],
                    totalObtained: 0,
                    passedCount: 0
                };
            }
            const isAbsent = r.status === 'ABSENT';
            const passed = !isAbsent && r.marks >= testGroups[tId].passingMarks;
            testGroups[tId].students.push({
                studentId: r.studentId,
                name: r.student.name,
                enrollmentNo: r.student.enrollmentNo,
                marksObtained: r.marks,
                percentage: r.percentage,
                rank: r.rank,
                status: r.status || 'PRESENT',
                passed
            });
            testGroups[tId].totalObtained += r.marks;
            if (passed) {
                testGroups[tId].passedCount += 1;
            }
        });
        
        const report = Object.values(testGroups).map(group => ({
            ...group,
            averageMarks: group.students.length > 0 ? (group.totalObtained / group.students.length).toFixed(2) : 0,
            passRate: group.students.length > 0 ? ((group.passedCount / group.students.length) * 100).toFixed(2) : 0
        }));

        res.json(report);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/finance', async (req, res) => {
    try {
        const incomes = await prisma.income.findMany({
            orderBy: { date: 'desc' }
        });
        const expenses = await prisma.expense.findMany({
            orderBy: { date: 'desc' }
        });
        
        const totalIncome = incomes.reduce((sum, item) => sum + (item.amount || 0), 0);
        const totalExpenses = expenses.reduce((sum, item) => sum + (item.amount || 0), 0);
        
        const monthlyData = {};
        incomes.forEach(inc => {
            const month = inc.date ? String(inc.date).substring(0, 7) : new Date().toISOString().substring(0, 7);
            if (!monthlyData[month]) monthlyData[month] = { month, income: 0, expenses: 0, net: 0 };
            monthlyData[month].income += inc.amount;
        });
        expenses.forEach(exp => {
            const month = exp.date ? String(exp.date).substring(0, 7) : new Date().toISOString().substring(0, 7);
            if (!monthlyData[month]) monthlyData[month] = { month, income: 0, expenses: 0, net: 0 };
            monthlyData[month].expenses += exp.amount;
        });
        
        const monthlyBreakdown = Object.values(monthlyData).map(data => ({
            ...data,
            net: data.income - data.expenses
        })).sort((a, b) => a.month.localeCompare(b.month));
        
        res.json({
            totalIncome,
            totalExpenses,
            netProfit: totalIncome - totalExpenses,
            monthlyBreakdown,
            recentIncome: incomes.slice(0, 50).map(i => ({
                id: i.id,
                title: i.source || i.description || 'Income',
                category: i.category,
                amount: i.amount,
                date: i.date,
                payer: i.source || '',
                notes: i.description || i.remarks || '',
                paymentMethod: i.paymentMethod
            })),
            recentExpenses: expenses.slice(0, 50).map(e => ({
                id: e.id,
                title: e.vendor || e.description || 'Expense',
                category: e.category,
                amount: e.amount,
                date: e.date,
                paidTo: e.vendor || '',
                notes: e.description || e.remarks || '',
                paymentMethod: e.paymentMethod
            }))
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;
