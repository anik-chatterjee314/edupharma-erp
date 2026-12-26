import express from 'express';
import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { authenticate, adminOnly } from '../middleware/auth.js';
import { uploadPhoto } from '../middleware/upload.js';
import { logAudit } from '../utils/auditLog.js';
import { persistUploadedFile, deleteStoredFile, isRemoteUrl } from '../utils/storage.js';

const prisma = new PrismaClient();
const router = express.Router();

router.get('/', authenticate, adminOnly, async (req, res) => {
  try {
    const { search, batch, course, status, page = '1', limit = '50' } = req.query;
    
    const where = {};
    if (batch) where.batchId = batch;
    if (course) where.courseId = course;
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { enrollmentNo: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } }
      ];
    }

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;

    const [students, total] = await Promise.all([
      prisma.student.findMany({
        where,
        include: {
          user: {
            select: { id: true, email: true, isActive: true, role: true }
          },
          course: true,
          batch: true
        },
        skip,
        take: limitNum,
        orderBy: { name: 'asc' }
      }),
      prisma.student.count({ where })
    ]);

    res.json({
      data: students,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.get('/me', authenticate, async (req, res) => {
  try {
    const student = await prisma.student.findUnique({
      where: { userId: req.user.id },
      include: {
        course: true,
        batch: true,
        user: { select: { id: true, email: true } }
      }
    });

    if (!student) {
      return res.status(404).json({ message: 'Student profile not found' });
    }

    res.json(student);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.get('/:id', authenticate, adminOnly, async (req, res) => {
  try {
    const student = await prisma.student.findUnique({
      where: { id: req.params.id },
      include: {
        user: { select: { id: true, email: true, isActive: true } },
        course: true,
        batch: true
      }
    });

    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    res.json(student);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/', authenticate, adminOnly, async (req, res) => {
  try {
    const {
      name, email, phone, courseId, batchId, totalFees,
      parentName, parentPhone, address, dob, academicYear, enrollmentNo: customEnrollmentNo
    } = req.body;

    const batch = await prisma.batch.findUnique({ where: { id: batchId } });
    if (!batch) return res.status(400).json({ message: 'Batch not found' });

    // Generate enrollment no
    let enrollmentNo = customEnrollmentNo;
    if (!enrollmentNo) {
      const batchNameStripped = batch.name.replace(/-/g, '').substring(0, 10).toUpperCase();
      
      // Get last student in batch to generate sequence
      const lastStudent = await prisma.student.findFirst({
        where: { batchId },
        orderBy: { enrollmentNo: 'desc' }
      });
      
      let seq = '001';
      if (lastStudent && lastStudent.enrollmentNo) {
        const lastSeq = parseInt(lastStudent.enrollmentNo.slice(-3));
        if (!isNaN(lastSeq)) {
          seq = String(lastSeq + 1).padStart(3, '0');
        }
      }
      
      enrollmentNo = `EP${batchNameStripped}${seq}`;
    }

    const result = await prisma.$transaction(async (tx) => {
      // Create user WITHOUT password — student will set it via setup-password page
      const user = await tx.user.create({
        data: {
          email: email.toLowerCase().trim(),
          password: null,
          passwordSet: false,
          role: 'STUDENT',
          isActive: true
        }
      });

      const student = await tx.student.create({
        data: {
          userId: user.id,
          name,
          email: email.toLowerCase().trim(),
          enrollmentNo,
          phone,
          parentName: parentName || '',
          parentPhone: parentPhone || '',
          address: address || '',
          dob: dob || '',
          courseId,
          batchId,
          academicYear: academicYear || '2025-26',
          totalFees: totalFees ? Number(totalFees) : 0,
          status: 'ACTIVE'
        },
        include: {
          user: { select: { id: true, email: true } },
          batch: true,
          course: true
        }
      });

      return student;
    });

    await logAudit(req.user.id, 'CREATE', 'Student', result.id, { name: result.name, email: result.email, enrollmentNo: result.enrollmentNo });
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

const handlePhotoUpload = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No photo uploaded' });
    }

    const student = await prisma.student.findUnique({ where: { userId: req.user.id } });
    if (!student) {
      return res.status(404).json({ message: 'Student profile not found' });
    }

    const stored = await persistUploadedFile(req.file, 'edupharma/photos', 'image');
    const photoUrl = isRemoteUrl(stored.storedPath)
      ? stored.storedPath
      : `/uploads/photos/${path.basename(stored.storedPath)}`;

    // Clean up old photo if replaced
    if (student.profilePhoto && student.profilePhoto !== photoUrl) {
      if (isRemoteUrl(student.profilePhoto)) {
        await deleteStoredFile(student.profilePhoto);
      } else if (student.profilePhoto.startsWith('/uploads/')) {
        const oldPath = path.resolve(process.cwd(), student.profilePhoto.replace(/^\//, ''));
        if (fs.existsSync(oldPath)) { try { fs.unlinkSync(oldPath); } catch {} }
      }
    }

    const updatedStudent = await prisma.student.update({
      where: { userId: req.user.id },
      data: { profilePhoto: photoUrl }
    });

    res.json(updatedStudent);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

router.put('/me/photo', authenticate, uploadPhoto, handlePhotoUpload);
router.post('/me/photo', authenticate, uploadPhoto, handlePhotoUpload);

router.put('/:id', authenticate, adminOnly, async (req, res) => {
  try {
    const {
      phone, courseId, batchId, totalFees, name, email,
      parentName, parentPhone, address, dob, academicYear, status
    } = req.body;
    
    const student = await prisma.student.findUnique({ where: { id: req.params.id } });
    if (!student) return res.status(404).json({ message: 'Student not found' });

    const result = await prisma.$transaction(async (tx) => {
      if (email) {
        await tx.user.update({
          where: { id: student.userId },
          data: {
            email: email.toLowerCase().trim()
          }
        });
      }

      const updatedStudent = await tx.student.update({
        where: { id: req.params.id },
        data: {
          ...(name && { name }),
          ...(email && { email: email.toLowerCase().trim() }),
          ...(phone && { phone }),
          ...(courseId && { courseId }),
          ...(batchId && { batchId }),
          ...(totalFees !== undefined && { totalFees: Number(totalFees) }),
          ...(parentName !== undefined && { parentName }),
          ...(parentPhone !== undefined && { parentPhone }),
          ...(address !== undefined && { address }),
          ...(dob !== undefined && { dob }),
          ...(academicYear !== undefined && { academicYear }),
          ...(status && { status })
        },
        include: {
          user: { select: { id: true, email: true } },
          batch: true,
          course: true
        }
      });
      return updatedStudent;
    });

    await logAudit(req.user.id, 'UPDATE', 'Student', result.id, { name: result.name, email: result.email });
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.patch('/:id/status', authenticate, adminOnly, async (req, res) => {
  try {
    const student = await prisma.student.findUnique({ where: { id: req.params.id } });
    if (!student) return res.status(404).json({ message: 'Student not found' });

    const newStatus = student.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const newUserStatus = newStatus === 'ACTIVE';

    const result = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: student.userId },
        data: { isActive: newUserStatus }
      });

      const updatedStudent = await tx.student.update({
        where: { id: req.params.id },
        data: { status: newStatus },
        include: { user: { select: { id: true, email: true, isActive: true } } }
      });

      return updatedStudent;
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/:id/reset-password', authenticate, adminOnly, async (req, res) => {
  try {
    const student = await prisma.student.findUnique({ where: { id: req.params.id } });
    if (!student) return res.status(404).json({ message: 'Student not found' });

    await prisma.user.update({
      where: { id: student.userId },
      data: { password: null, passwordSet: false }
    });

    await logAudit(req.user.id, 'RESET_PASSWORD', 'Student', student.id, { name: student.name, email: student.email });

    res.json({
      message: `Password reset for ${student.name}. They can now set a new password at /setup-password using ${student.email}.`
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.delete('/:id', authenticate, adminOnly, async (req, res) => {
  try {
    const student = await prisma.student.findUnique({
      where: { id: req.params.id },
      include: { documents: { select: { filePath: true } } }
    });
    if (!student) return res.status(404).json({ message: 'Student not found' });

    // Delete uploaded document files (Cloudinary or local disk)
    for (const doc of student.documents || []) {
      await deleteStoredFile(doc.filePath);
    }

    // Delete profile photo (Cloudinary or local disk)
    if (student.profilePhoto) {
      if (isRemoteUrl(student.profilePhoto)) {
        await deleteStoredFile(student.profilePhoto);
      } else if (student.profilePhoto.startsWith('/uploads/')) {
        const photoPath = path.resolve(process.cwd(), student.profilePhoto.replace(/^\//, ''));
        if (fs.existsSync(photoPath)) {
          try { fs.unlinkSync(photoPath); } catch {}
        }
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.auditLog.deleteMany({ where: { userId: student.userId } });
      await tx.student.delete({ where: { id: student.id } });
      await tx.user.delete({ where: { id: student.userId } });
    });

    await logAudit(req.user.id, 'DELETE', 'Student', student.id, {
      name: student.name,
      email: student.email,
      enrollmentNo: student.enrollmentNo,
    });

    res.json({ message: `Student "${student.name}" permanently deleted.` });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to delete student' });
  }
});

export default router;
