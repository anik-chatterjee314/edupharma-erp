import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, adminOnly } from '../middleware/auth.js';
import { uploadMaterial } from '../middleware/upload.js';
import { logAudit } from '../utils/auditLog.js';
import { persistUploadedFile, deleteStoredFile, streamStoredFile } from '../utils/storage.js';

const prisma = new PrismaClient();
const router = express.Router();

router.get('/', authenticate, async (req, res) => {
    try {
        const { subjectId, batchId, courseId, category, search } = req.query;
        let where = {};
        
        if (req.user.role === 'STUDENT') {
            const student = await prisma.student.findUnique({ where: { userId: req.user.id } });
            if (!student) return res.status(404).json({ message: 'Student not found' });
            where = {
                batchId: student.batchId,
                courseId: student.courseId
            };
        } else {
            if (subjectId) where.subjectId = subjectId;
            if (batchId) where.batchId = batchId;
            if (courseId) where.courseId = courseId;
            if (category) where.category = category;
        }

        if (search) {
            where.OR = [
                { title: { contains: search } },
                { topic: { contains: search } }
            ];
        }

        const materials = await prisma.studyMaterial.findMany({
            where,
            include: { subject: true, batch: true, course: true },
            orderBy: { createdAt: 'desc' }
        });
        res.json(materials);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.post('/', authenticate, adminOnly, uploadMaterial, async (req, res) => {
    try {
        const { title, subjectId, topic, category, description, batchId, courseId } = req.body;
        const file = req.file;
        
        if (!file) return res.status(400).json({ message: 'File is required' });

        const resourceType = file.mimetype?.startsWith('image/') ? 'image' : 'raw';
        const stored = await persistUploadedFile(file, 'edupharma/materials', resourceType);

        const material = await prisma.studyMaterial.create({
            data: {
                title,
                topic: topic || '',
                category: category || 'Notes',
                description: description || '',
                subjectId: subjectId || null,
                batchId: batchId || null,
                courseId: courseId || null,
                filePath: stored.storedPath,
                fileType: stored.fileType,
                fileSize: stored.fileSize,
                uploadedById: req.user.id
            },
            include: { subject: true, batch: true, course: true }
        });

        await logAudit(req.user.id, 'CREATE', 'StudyMaterial', material.id, { title: material.title, category: material.category });

        res.status(201).json(material);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.put('/:id', authenticate, adminOnly, async (req, res) => {
    try {
        const { title, subjectId, topic, category, description, batchId, courseId } = req.body;
        const material = await prisma.studyMaterial.update({
            where: { id: req.params.id },
            data: {
                title,
                topic,
                category,
                description,
                subjectId: subjectId || null,
                batchId: batchId || null,
                courseId: courseId || null
            }
        });
        await logAudit(req.user.id, 'UPDATE', 'StudyMaterial', material.id, { title: material.title });
        res.json(material);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.delete('/:id', authenticate, adminOnly, async (req, res) => {
    try {
        const material = await prisma.studyMaterial.findUnique({ where: { id: req.params.id } });
        if (!material) return res.status(404).json({ message: 'Material not found' });
        
        await deleteStoredFile(material.filePath);

        await prisma.studyMaterial.delete({ where: { id: req.params.id } });
        await logAudit(req.user.id, 'DELETE', 'StudyMaterial', req.params.id, { title: material.title });
        res.json({ message: 'Material deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/:id/download', authenticate, async (req, res) => {
    try {
        const material = await prisma.studyMaterial.findUnique({ where: { id: req.params.id } });
        if (!material) return res.status(404).json({ message: 'Material not found' });
        
        await streamStoredFile({
            res,
            filePath: material.filePath,
            fileName: material.title || 'material',
            fileType: material.fileType,
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;
