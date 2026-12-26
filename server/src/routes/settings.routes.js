import express from 'express';
import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import { authenticate, adminOnly } from '../middleware/auth.js';
import { logAudit } from '../utils/auditLog.js';
import { sendTestEmail } from '../utils/mailer.js';

const prisma = new PrismaClient();
const router = express.Router();

const sanitizeSettings = (settings) => {
    if (!settings) return settings;
    const { smtpPass, ...rest } = settings;
    return {
        ...rest,
        smtpPass: '',
        smtpPassSet: Boolean(smtpPass || process.env.SMTP_PASS),
    };
};

router.get('/', authenticate, adminOnly, async (req, res) => {
    try {
        let settings = await prisma.academySettings.findFirst();
        if (!settings) {
            settings = await prisma.academySettings.create({
                data: {
                    name: 'EduPharma Academy',
                    email: 'contact@edupharma.com',
                    phone: '0000000000'
                }
            });
        }
        res.json(sanitizeSettings(settings));
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

router.put('/', authenticate, adminOnly, async (req, res) => {
    try {
        const data = { ...req.body };
        // Never leak synthetic field back to Prisma
        delete data.smtpPassSet;
        delete data.id;
        // Preserve existing SMTP password if field left blank
        if (data.smtpPass === '' || data.smtpPass === undefined || data.smtpPass === null) {
            delete data.smtpPass;
        }
        if (data.smtpPort !== undefined) {
            data.smtpPort = Number(data.smtpPort) || 587;
        }
        if (data.smtpSecure !== undefined) {
            data.smtpSecure = Boolean(data.smtpSecure);
        }

        let settings = await prisma.academySettings.findFirst();
        if (settings) {
            settings = await prisma.academySettings.update({
                where: { id: settings.id },
                data
            });
        } else {
            settings = await prisma.academySettings.create({ data });
        }
        await logAudit(req.user.id, 'UPDATE', 'AcademySettings', settings.id, { name: settings.name, updatedEmailSettings: Boolean(req.body.smtpHost || req.body.smtpUser) });
        res.json(sanitizeSettings(settings));
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

router.post('/test-email', authenticate, adminOnly, async (req, res) => {
    try {
        const to = (req.body?.to || req.user.email || '').trim();
        if (!to) {
            return res.status(400).json({ message: 'Please enter a recipient email address.' });
        }
        await sendTestEmail({ to });
        res.json({ message: `Test email sent successfully to ${to}! Check your inbox.` });
    } catch (error) {
        res.status(500).json({ message: error.message || 'Failed to send test email. Check your Gmail & 16-char App Password.' });
    }
});

router.get('/courses', authenticate, async (req, res) => {
    try {
        const courses = await prisma.course.findMany();
        res.json(courses);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/batches', authenticate, async (req, res) => {
    try {
        const batches = await prisma.batch.findMany();
        res.json(batches);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/subjects', authenticate, async (req, res) => {
    try {
        const subjects = await prisma.subject.findMany();
        res.json(subjects);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.post('/courses', authenticate, adminOnly, async (req, res) => {
    try {
        const { name, fullName, duration } = req.body;
        const course = await prisma.course.create({
            data: { name, fullName, duration }
        });
        await logAudit(req.user.id, 'CREATE', 'Course', course.id, { name: course.name });
        res.status(201).json(course);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.post('/batches', authenticate, adminOnly, async (req, res) => {
    try {
        const { name, year, section } = req.body;
        const batch = await prisma.batch.create({
            data: { name, year, section }
        });
        await logAudit(req.user.id, 'CREATE', 'Batch', batch.id, { name: batch.name });
        res.status(201).json(batch);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.post('/subjects', authenticate, adminOnly, async (req, res) => {
    try {
        const { name, code } = req.body;
        const subject = await prisma.subject.create({
            data: { name, code }
        });
        await logAudit(req.user.id, 'CREATE', 'Subject', subject.id, { name: subject.name });
        res.status(201).json(subject);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete course
router.delete('/courses/:id', authenticate, adminOnly, async (req, res) => {
    try {
        const count = await prisma.student.count({ where: { courseId: req.params.id } });
        if (count > 0) {
            return res.status(400).json({ message: 'Cannot delete course with enrolled students' });
        }
        const materialCount = await prisma.studyMaterial.count({ where: { courseId: req.params.id } });
        if (materialCount > 0) {
            return res.status(400).json({ message: 'Cannot delete course that has study materials attached' });
        }
        await prisma.course.delete({ where: { id: req.params.id } });
        await logAudit(req.user.id, 'DELETE', 'Course', req.params.id, {});
        res.json({ message: 'Course deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message || 'Failed to delete course' });
    }
});

// Delete batch
router.delete('/batches/:id', authenticate, adminOnly, async (req, res) => {
    try {
        const count = await prisma.student.count({ where: { batchId: req.params.id } });
        if (count > 0) {
            return res.status(400).json({ message: 'Cannot delete batch with enrolled students' });
        }
        const testCount = await prisma.test.count({ where: { batchId: req.params.id } });
        const materialCount = await prisma.studyMaterial.count({ where: { batchId: req.params.id } });
        if (testCount > 0 || materialCount > 0) {
            return res.status(400).json({ message: 'Cannot delete batch with existing tests or study materials' });
        }
        await prisma.batch.delete({ where: { id: req.params.id } });
        await logAudit(req.user.id, 'DELETE', 'Batch', req.params.id, {});
        res.json({ message: 'Batch deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message || 'Failed to delete batch' });
    }
});

// Delete subject (supports ?force=true to cascade delete linked tests, attendance, and materials)
router.delete('/subjects/:id', authenticate, adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        const force = req.query.force === 'true';

        const subject = await prisma.subject.findUnique({ where: { id } });
        if (!subject) {
            return res.status(404).json({ message: 'Subject not found' });
        }

        const [testCount, attendanceCount, materialCount] = await Promise.all([
            prisma.test.count({ where: { subjectId: id } }),
            prisma.attendance.count({ where: { subjectId: id } }),
            prisma.studyMaterial.count({ where: { subjectId: id } }),
        ]);

        const totalLinked = testCount + attendanceCount + materialCount;
        if (totalLinked > 0 && !force) {
            return res.status(409).json({
                message: `This subject is linked to ${testCount} test(s), ${attendanceCount} attendance record(s), and ${materialCount} study material(s).`,
                requiresForce: true,
                counts: { tests: testCount, attendance: attendanceCount, materials: materialCount },
            });
        }

        // Remove linked study material files from disk if force deleting
        if (materialCount > 0) {
            const materials = await prisma.studyMaterial.findMany({
                where: { subjectId: id },
                select: { filePath: true },
            });
            for (const mat of materials) {
                if (mat.filePath) {
                    const abs = path.resolve(mat.filePath);
                    if (fs.existsSync(abs)) {
                        try { fs.unlinkSync(abs); } catch {}
                    }
                }
            }
        }

        await prisma.$transaction(async (tx) => {
            await tx.attendance.deleteMany({ where: { subjectId: id } });
            const tests = await tx.test.findMany({ where: { subjectId: id }, select: { id: true } });
            const testIds = tests.map(t => t.id);
            if (testIds.length > 0) {
                await tx.mark.deleteMany({ where: { testId: { in: testIds } } });
                await tx.test.deleteMany({ where: { id: { in: testIds } } });
            }
            await tx.studyMaterial.deleteMany({ where: { subjectId: id } });
            await tx.subject.delete({ where: { id } });
        });

        await logAudit(req.user.id, 'DELETE', 'Subject', id, {
            name: subject.name,
            forced: force,
            deletedTests: testCount,
            deletedAttendance: attendanceCount,
            deletedMaterials: materialCount,
        });

        res.json({ message: `Subject "${subject.name}" deleted successfully` });
    } catch (error) {
        res.status(500).json({ message: error.message || 'Failed to delete subject' });
    }
});

export default router;
