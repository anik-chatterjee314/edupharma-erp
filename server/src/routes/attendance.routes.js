import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, adminOnly } from '../middleware/auth.js';
import { logAudit } from '../utils/auditLog.js';

const prisma = new PrismaClient();
const router = express.Router();

router.post('/mark', authenticate, adminOnly, async (req, res) => {
  try {
    const records = Array.isArray(req.body) ? req.body : (req.body?.records || []); 
    
    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ message: 'Expected an array of records' });
    }

    const upsertPromises = records.map(record => {
      const dateStr = record.date; // String format: '2026-10-01'
      return prisma.attendance.upsert({
        where: {
          studentId_subjectId_date: {
            studentId: record.studentId,
            subjectId: record.subjectId,
            date: dateStr
          }
        },
        update: {
          status: record.status,
          markedById: req.user.id
        },
        create: {
          studentId: record.studentId,
          subjectId: record.subjectId,
          date: dateStr,
          status: record.status,
          markedById: req.user.id
        }
      });
    });

    await Promise.all(upsertPromises);

    const sample = records[0] || {};
    await logAudit(req.user.id, 'MARK_ATTENDANCE', 'Attendance', null, {
      count: records.length,
      date: sample.date,
      subjectId: sample.subjectId,
    });

    res.json({ message: 'Attendance marked successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.get('/student/:studentId', authenticate, async (req, res) => {
  try {
    const { studentId } = req.params;
    const { subjectId, month } = req.query;

    if (req.user.role !== 'ADMIN') {
      const student = await prisma.student.findUnique({ where: { userId: req.user.id } });
      if (!student || student.id !== studentId) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    const where = { studentId };
    if (subjectId) where.subjectId = subjectId;
    if (month) {
      // date is stored as string 'YYYY-MM-DD', so filter by prefix
      where.date = { startsWith: month }; // month = '2026-10'
    }

    const records = await prisma.attendance.findMany({
      where,
      include: {
        subject: { select: { id: true, name: true } }
      },
      orderBy: { date: 'desc' }
    });

    res.json(records);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.get('/summary/:studentId', authenticate, async (req, res) => {
  try {
    const { studentId } = req.params;

    if (req.user.role !== 'ADMIN') {
      const student = await prisma.student.findUnique({ where: { userId: req.user.id } });
      if (!student || student.id !== studentId) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    const records = await prisma.attendance.findMany({
      where: { studentId },
      include: { subject: true }
    });

    const subjectMap = {};
    let totalClasses = 0;
    let totalPresent = 0;

    records.forEach(r => {
      if (!subjectMap[r.subjectId]) {
        subjectMap[r.subjectId] = {
          subjectId: r.subjectId,
          subjectName: r.subject.name,
          totalClasses: 0,
          present: 0,
          absent: 0
        };
      }
      
      subjectMap[r.subjectId].totalClasses++;
      totalClasses++;
      
      if (r.status === 'PRESENT') {
        subjectMap[r.subjectId].present++;
        totalPresent++;
      } else {
        subjectMap[r.subjectId].absent++;
      }
    });

    const subjects = Object.values(subjectMap).map(s => ({
      ...s,
      percentage: s.totalClasses ? ((s.present / s.totalClasses) * 100).toFixed(2) : 0
    }));

    const overallPercentage = totalClasses ? ((totalPresent / totalClasses) * 100).toFixed(2) : 0;

    res.json({
      subjects,
      overallPercentage,
      totalClasses,
      totalPresent
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.get('/batch/:batchId', authenticate, adminOnly, async (req, res) => {
  try {
    const { batchId } = req.params;
    const { subjectId, date } = req.query;

    if (!subjectId || !date) {
      return res.status(400).json({ message: 'subjectId and date are required' });
    }

    const records = await prisma.attendance.findMany({
      where: {
        subjectId,
        date, // String match
        student: { batchId }
      },
      include: {
        student: {
          select: { name: true, enrollmentNo: true }
        }
      }
    });

    res.json(records);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

export default router;
