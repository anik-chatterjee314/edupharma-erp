import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, adminOnly } from '../middleware/auth.js';
import { logAudit } from '../utils/auditLog.js';

const prisma = new PrismaClient();
const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  try {
    const { batchId, subjectId } = req.query;
    
    // Students can see published tests for their batch with their own marks
    if (req.user.role === 'STUDENT') {
      const student = await prisma.student.findUnique({ where: { userId: req.user.id } });
      if (!student) return res.status(404).json({ message: 'Student not found' });
      
      const tests = await prisma.test.findMany({
        where: {
          batchId: student.batchId,
          published: true
        },
        include: {
          subject: { select: { id: true, name: true } },
          batch: { select: { id: true, name: true } },
          marks: {
            where: { studentId: student.id }
          }
        },
        orderBy: { date: 'desc' }
      });
      return res.json(tests);
    }

    // Admin sees all tests (with optional filters) and marks included
    const where = {};
    if (batchId) where.batchId = batchId;
    if (subjectId) where.subjectId = subjectId;

    const tests = await prisma.test.findMany({
      where,
      include: {
        subject: { select: { id: true, name: true } },
        batch: { select: { id: true, name: true } },
        marks: {
          include: {
            student: { select: { id: true, name: true, enrollmentNo: true } }
          }
        }
      },
      orderBy: { date: 'desc' }
    });

    res.json(tests);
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

    const marks = await prisma.mark.findMany({
      where: {
        studentId,
        test: { published: true }
      },
      include: {
        test: {
          include: {
            subject: { select: { name: true } }
          }
        }
      },
      orderBy: { test: { date: 'desc' } }
    });

    res.json(marks);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/', authenticate, adminOnly, async (req, res) => {
  try {
    const { name, subjectId, batchId, date, maxMarks, passingMarks, published } = req.body;

    const test = await prisma.test.create({
      data: {
        name,
        subjectId,
        batchId,
        date,
        maxMarks: Number(maxMarks) || 100,
        passingMarks: Number(passingMarks) || 40,
        published: Boolean(published),
        createdById: req.user.id
      },
      include: {
        subject: { select: { id: true, name: true } },
        batch: { select: { id: true, name: true } }
      }
    });

    await logAudit(req.user.id, 'CREATE', 'Test', test.id, { name: test.name, subjectId: test.subjectId, batchId: test.batchId });

    res.status(201).json(test);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.put('/:id', authenticate, adminOnly, async (req, res) => {
  try {
    const { name, subjectId, batchId, date, maxMarks, passingMarks } = req.body;

    const test = await prisma.test.update({
      where: { id: req.params.id },
      data: {
        ...(name && { name }),
        ...(subjectId && { subjectId }),
        ...(batchId && { batchId }),
        ...(date && { date }),
        ...(maxMarks !== undefined && { maxMarks: Number(maxMarks) }),
        ...(passingMarks !== undefined && { passingMarks: Number(passingMarks) })
      },
      include: {
        subject: { select: { id: true, name: true } },
        batch: { select: { id: true, name: true } }
      }
    });

    await logAudit(req.user.id, 'UPDATE', 'Test', test.id, { name: test.name, date: test.date });

    res.json(test);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.patch('/:id/publish', authenticate, adminOnly, async (req, res) => {
  try {
    const test = await prisma.test.findUnique({ where: { id: req.params.id } });
    if (!test) return res.status(404).json({ message: 'Test not found' });

    const updated = await prisma.test.update({
      where: { id: req.params.id },
      data: { published: !test.published },
      include: {
        subject: { select: { id: true, name: true } },
        batch: { select: { id: true, name: true } }
      }
    });

    await logAudit(req.user.id, 'PUBLISH', 'Test', updated.id, { published: updated.published });

    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/:id/marks', authenticate, adminOnly, async (req, res) => {
  try {
    const { id: testId } = req.params;
    const rawMarks = Array.isArray(req.body) ? req.body : (Array.isArray(req.body?.marks) ? req.body.marks : []);
    if (!rawMarks.length) return res.status(400).json({ message: 'No marks data provided' });
    const marksData = rawMarks;

    const test = await prisma.test.findUnique({ where: { id: testId } });
    if (!test) return res.status(404).json({ message: 'Test not found' });

    // Upsert marks
    const upsertPromises = marksData.map(m => {
      const val = parseFloat(m.marks) || 0;
      const percentage = test.maxMarks > 0 ? Math.round(((val / test.maxMarks) * 100) * 100) / 100 : 0;
      const isAbsent = Boolean(m.isAbsent || m.status === 'ABSENT');
      return prisma.mark.upsert({
        where: {
          testId_studentId: {
            testId,
            studentId: m.studentId
          }
        },
        update: {
          status: isAbsent ? 'ABSENT' : 'PRESENT',
          marks: Math.round(val),
          percentage
        },
        create: {
          testId,
          studentId: m.studentId,
          status: isAbsent ? 'ABSENT' : 'PRESENT',
          marks: Math.round(val),
          percentage
        }
      });
    });

    await Promise.all(upsertPromises);

    // Calculate ranks for students who are PRESENT
    const allMarks = await prisma.mark.findMany({
      where: { testId, status: 'PRESENT' },
      orderBy: { marks: 'desc' }
    });

    let currentRank = 1;
    let prevMarks = null;
    let itemsAtRank = 0;

    const rankUpdates = allMarks.map((m) => {
      if (prevMarks !== null && m.marks < prevMarks) {
        currentRank += itemsAtRank;
        itemsAtRank = 1;
      } else {
        itemsAtRank++;
      }
      prevMarks = m.marks;

      return prisma.mark.update({
        where: { id: m.id },
        data: { rank: currentRank }
      });
    });

    await Promise.all(rankUpdates);

    // Reset rank to null for ABSENT students
    await prisma.mark.updateMany({
      where: { testId, status: 'ABSENT' },
      data: { rank: null }
    });

    await logAudit(req.user.id, 'CREATE', 'Mark', testId, { count: marksData.length, testName: test.name });

    res.json({ message: 'Marks saved and ranks calculated' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.get('/:id/results', authenticate, adminOnly, async (req, res) => {
  try {
    const test = await prisma.test.findUnique({
      where: { id: req.params.id },
      include: {
        subject: { select: { id: true, name: true } },
        batch: { select: { id: true, name: true } },
        marks: {
          include: {
            student: {
              select: { id: true, name: true, enrollmentNo: true }
            }
          },
          orderBy: { rank: 'asc' }
        }
      }
    });

    if (!test) return res.status(404).json({ message: 'Test not found' });

    res.json(test);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.delete('/:id', authenticate, adminOnly, async (req, res) => {
  try {
    const { id } = req.params;
    const test = await prisma.test.findUnique({ where: { id } });
    if (!test) return res.status(404).json({ message: 'Test not found' });

    // Delete marks first
    await prisma.mark.deleteMany({ where: { testId: id } });
    await prisma.test.delete({ where: { id } });

    await logAudit(req.user.id, 'DELETE', 'Test', id, { name: test.name });

    res.json({ message: 'Test deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

export default router;
