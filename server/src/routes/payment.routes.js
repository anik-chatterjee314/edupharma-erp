import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, adminOnly } from '../middleware/auth.js';
import { logAudit } from '../utils/auditLog.js';

const prisma = new PrismaClient();
const router = express.Router();

router.get('/', authenticate, adminOnly, async (req, res) => {
  try {
    const { studentId, startDate, endDate, paymentMode, page = '1', limit = '50' } = req.query;
    
    const where = {};
    if (studentId) where.studentId = studentId;
    if (paymentMode) where.paymentMode = paymentMode;
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = startDate;
      if (endDate) where.date.lte = endDate;
    }

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        include: {
          student: {
            select: { name: true, enrollmentNo: true, email: true, courseId: true, batchId: true }
          }
        },
        orderBy: { date: 'desc' },
        skip,
        take: limitNum
      }),
      prisma.payment.count({ where })
    ]);

    res.json({
      data: payments,
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.get('/student/:studentId', authenticate, async (req, res) => {
  try {
    const { studentId } = req.params;
    
    if (req.user.role !== 'ADMIN') {
      const student = await prisma.student.findUnique({ where: { userId: req.user.id } });
      if (!student || student.id !== studentId) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    const payments = await prisma.payment.findMany({
      where: { studentId },
      include: {
        student: {
          select: { name: true, enrollmentNo: true, email: true }
        }
      },
      orderBy: { date: 'desc' }
    });

    res.json(payments);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.get('/summary', authenticate, adminOnly, async (req, res) => {
  try {
    const aggregate = await prisma.payment.aggregate({
      _sum: { amount: true }
    });
    const totalCollected = aggregate._sum.amount || 0;

    const students = await prisma.student.findMany({
      include: { payments: true }
    });

    let pendingFees = 0;
    let overdueCount = 0;

    students.forEach(student => {
      const paid = student.payments.reduce((sum, p) => sum + p.amount, 0);
      const balance = student.totalFees - paid;
      if (balance > 0) {
        pendingFees += balance;
        overdueCount++;
      }
    });

    // Real monthly collection from payments (last 12 months)
    const allPayments = await prisma.payment.findMany({
      select: { date: true, amount: true }
    });
    const monthMap = {};
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    allPayments.forEach(p => {
      const d = new Date(p.date);
      const key = `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
      monthMap[key] = (monthMap[key] || 0) + p.amount;
    });
    const monthlyCollection = Object.entries(monthMap).map(([month, amount]) => ({ month, amount })).slice(-12);

    res.json({ totalCollected, pendingFees, overdueCount, monthlyCollection });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/', authenticate, adminOnly, async (req, res) => {
  try {
    const { studentId, amount, paymentMode, remarks, date } = req.body;
    
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: { payments: true, feeSchedules: true }
    });

    if (!student) return res.status(404).json({ message: 'Student not found' });

    // --- Penalty Calculation ---
    let penalty = 0;
    const settings = await prisma.academySettings.findFirst();
    if (settings) {
      // Find earliest overdue fee schedule
      const today = new Date();
      const overdueSchedule = student.feeSchedules
        .filter(fs => fs.status !== 'PAID')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

      if (overdueSchedule) {
        const dueDate = new Date(overdueSchedule.dueDate);
        const graceDays = settings.gracePeriod || 7;
        const graceDeadline = new Date(dueDate);
        graceDeadline.setDate(graceDeadline.getDate() + graceDays);

        if (today > graceDeadline) {
          const daysOverdue = Math.floor((today - graceDeadline) / (1000 * 60 * 60 * 24));
          
          if (settings.penaltyType === 'fixed') {
            penalty = settings.penaltyAmount || 0;
          } else if (settings.penaltyType === 'percentage') {
            const previousPaidTemp = student.payments.reduce((sum, p) => sum + p.amount, 0);
            const balanceTemp = student.totalFees - previousPaidTemp;
            penalty = (balanceTemp * (settings.penaltyAmount || 0)) / 100;
          } else {
            // 'daily' (default)
            penalty = daysOverdue * (settings.penaltyAmount || 50);
          }

          // Cap at maxPenalty
          if (settings.maxPenalty && penalty > settings.maxPenalty) {
            penalty = settings.maxPenalty;
          }
        }
      }
    }

    const receiptNo = `REC-${Date.now()}`;
    const previousPaid = student.payments.reduce((sum, p) => sum + p.amount, 0);
    const remainingBalance = student.totalFees - (previousPaid + amount);

    const payment = await prisma.payment.create({
      data: {
        studentId,
        amount,
        paymentMode: paymentMode || 'Cash',
        remarks: remarks || '',
        date: date || new Date().toISOString().split('T')[0],
        receiptNo,
        remainingBalance,
        penalty,
        generatedById: req.user.id
      }
    });

    // Update fee schedule status if fully paid
    if (remainingBalance <= 0) {
      const pendingSchedules = student.feeSchedules.filter(fs => fs.status !== 'PAID');
      for (const fs of pendingSchedules) {
        await prisma.feeSchedule.update({
          where: { id: fs.id },
          data: { status: 'PAID' }
        });
      }
    }

    await logAudit(req.user.id, 'CREATE', 'Payment', payment.id, { receiptNo: payment.receiptNo, amount: payment.amount, penalty, studentId: payment.studentId });
    res.status(201).json(payment);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.put('/:id', authenticate, adminOnly, async (req, res) => {
  try {
    const { amount, paymentMode, remarks, date } = req.body;
    const payment = await prisma.payment.update({
      where: { id: req.params.id },
      data: {
        ...(amount && { amount }),
        ...(paymentMode && { paymentMode }),
        ...(remarks && { remarks }),
        ...(date && { date: new Date(date) })
      }
    });
    res.json(payment);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.delete('/:id', authenticate, adminOnly, async (req, res) => {
  try {
    await prisma.payment.delete({ where: { id: req.params.id } });
    res.json({ message: 'Payment deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.get('/:id/receipt', authenticate, async (req, res) => {
  try {
    const payment = await prisma.payment.findUnique({
      where: { id: req.params.id },
      include: {
        student: {
          include: {
            course: true,
            batch: true
          }
        }
      }
    });

    if (!payment) return res.status(404).json({ message: 'Payment not found' });

    if (req.user.role !== 'ADMIN') {
      const student = await prisma.student.findUnique({ where: { userId: req.user.id } });
      if (!student || student.id !== payment.studentId) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    res.json(payment);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

export default router;
