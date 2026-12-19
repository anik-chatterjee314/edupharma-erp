import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, adminOnly } from '../middleware/auth.js';
import { logAudit } from '../utils/auditLog.js';

const prisma = new PrismaClient();
const router = express.Router();

router.get('/', authenticate, adminOnly, async (req, res) => {
    try {
        const { type, priority, status } = req.query;
        let where = {};
        if (type) where.type = type;
        if (priority) where.priority = priority;
        if (status) where.status = status;

        const reminders = await prisma.reminder.findMany({
            where,
            include: { student: true },
            orderBy: { dueDate: 'asc' }
        });
        
        const now = new Date();
        const computedReminders = reminders.map(r => ({
            ...r,
            isOverdue: new Date(r.dueDate) < now && r.status === 'PENDING'
        }));
        
        res.json(computedReminders);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.post('/', authenticate, adminOnly, async (req, res) => {
    try {
        const { title, notes, type, priority, dueDate, studentId } = req.body;
        const reminder = await prisma.reminder.create({
            data: {
                title,
                notes,
                type,
                priority,
                dueDate: dueDate,
                studentId: studentId ? studentId : null
            }
        });
        await logAudit(req.user.id, 'CREATE', 'Reminder', reminder.id, { title: reminder.title, type: reminder.type });
        res.status(201).json(reminder);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.put('/:id', authenticate, adminOnly, async (req, res) => {
    try {
        const { title, notes, type, priority, dueDate, status, studentId } = req.body;
        const reminder = await prisma.reminder.update({
            where: { id: req.params.id },
            data: {
                title,
                notes,
                type,
                priority,
                dueDate: dueDate ? dueDate : undefined,
                status,
                studentId: studentId ? studentId : undefined
            }
        });
        await logAudit(req.user.id, 'UPDATE', 'Reminder', reminder.id, { title: reminder.title, status: reminder.status });
        res.json(reminder);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.delete('/:id', authenticate, adminOnly, async (req, res) => {
    try {
        await prisma.reminder.delete({ where: { id: req.params.id } });
        await logAudit(req.user.id, 'DELETE', 'Reminder', req.params.id, {});
        res.json({ message: 'Reminder deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;
