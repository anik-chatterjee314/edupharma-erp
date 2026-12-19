import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, adminOnly } from '../middleware/auth.js';
import { logAudit } from '../utils/auditLog.js';

const prisma = new PrismaClient();
const router = express.Router();

router.use(authenticate, adminOnly);

// Income
router.get('/income', async (req, res) => {
    try {
        const { category, startDate, endDate } = req.query;
        let where = {};
        if (category) where.category = category;
        if (startDate && endDate) {
            where.date = {
                gte: startDate,
                lte: endDate
            };
        }
        const income = await prisma.income.findMany({ where, orderBy: { date: 'desc' } });
        res.json(income);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.post('/income', async (req, res) => {
    try {
        const { amount, date, source, category, description, paymentMethod, referenceNo, remarks } = req.body;
        const income = await prisma.income.create({
            data: {
                amount: parseFloat(amount),
                date: date,
                source: source || "",
                category,
                description: description || "",
                paymentMethod: paymentMethod || "Cash",
                referenceNo: referenceNo || "",
                remarks: remarks || "",
                createdById: req.user.id
            }
        });
        await logAudit(req.user.id, 'CREATE', 'Income', income.id, { amount: income.amount, category: income.category, source: income.source });
        res.status(201).json(income);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.put('/income/:id', async (req, res) => {
    try {
        const { amount, date, source, category, description, paymentMethod, referenceNo, remarks } = req.body;
        const income = await prisma.income.update({
            where: { id: req.params.id },
            data: {
                amount: amount ? parseFloat(amount) : undefined,
                date: date ? date : undefined,
                source,
                category,
                description,
                paymentMethod,
                referenceNo,
                remarks
            }
        });
        await logAudit(req.user.id, 'UPDATE', 'Income', income.id, { amount: income.amount, category: income.category });
        res.json(income);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.delete('/income/:id', async (req, res) => {
    try {
        await prisma.income.delete({ where: { id: req.params.id } });
        await logAudit(req.user.id, 'DELETE', 'Income', req.params.id, {});
        res.json({ message: 'Income record deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Expenses
router.get('/expenses', async (req, res) => {
    try {
        const { category, startDate, endDate } = req.query;
        let where = {};
        if (category) where.category = category;
        if (startDate && endDate) {
            where.date = {
                gte: startDate,
                lte: endDate
            };
        }
        const expenses = await prisma.expense.findMany({ where, orderBy: { date: 'desc' } });
        res.json(expenses);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.post('/expenses', async (req, res) => {
    try {
        const { amount, date, vendor, category, description, paymentMethod, referenceNo, remarks } = req.body;
        const expense = await prisma.expense.create({
            data: {
                amount: parseFloat(amount),
                date: date,
                vendor: vendor || "",
                category,
                description: description || "",
                paymentMethod: paymentMethod || "Cash",
                referenceNo: referenceNo || "",
                remarks: remarks || "",
                createdById: req.user.id
            }
        });
        await logAudit(req.user.id, 'CREATE', 'Expense', expense.id, { amount: expense.amount, category: expense.category, vendor: expense.vendor });
        res.status(201).json(expense);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.put('/expenses/:id', async (req, res) => {
    try {
        const { amount, date, vendor, category, description, paymentMethod, referenceNo, remarks } = req.body;
        const expense = await prisma.expense.update({
            where: { id: req.params.id },
            data: {
                amount: amount ? parseFloat(amount) : undefined,
                date: date ? date : undefined,
                vendor,
                category,
                description,
                paymentMethod,
                referenceNo,
                remarks
            }
        });
        await logAudit(req.user.id, 'UPDATE', 'Expense', expense.id, { amount: expense.amount, category: expense.category });
        res.json(expense);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.delete('/expenses/:id', async (req, res) => {
    try {
        await prisma.expense.delete({ where: { id: req.params.id } });
        await logAudit(req.user.id, 'DELETE', 'Expense', req.params.id, {});
        res.json({ message: 'Expense record deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Summary
router.get('/summary', async (req, res) => {
    try {
        const incomes = await prisma.income.findMany();
        const expenses = await prisma.expense.findMany();
        
        const totalIncome = incomes.reduce((sum, item) => sum + item.amount, 0);
        const totalExpenses = expenses.reduce((sum, item) => sum + item.amount, 0);
        
        const now = new Date();
        const currentMonthIncomes = incomes.filter(i => {
            const d = new Date(i.date);
            return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        });
        const currentMonthExpenses = expenses.filter(e => {
            const d = new Date(e.date);
            return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        });
        
        const currentMonthIncome = currentMonthIncomes.reduce((sum, item) => sum + item.amount, 0);
        const currentMonthExpenseTotal = currentMonthExpenses.reduce((sum, item) => sum + item.amount, 0);
        
        res.json({
            totalIncome,
            totalExpenses,
            netProfit: totalIncome - totalExpenses,
            currentMonthIncome,
            currentMonthExpenses: currentMonthExpenseTotal
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/pnl', async (req, res) => {
    try {
        const incomes = await prisma.income.findMany();
        const expenses = await prisma.expense.findMany();
        
        const monthlyData = {};
        
        incomes.forEach(inc => {
            const month = new Date(inc.date).toISOString().substring(0, 7);
            if (!monthlyData[month]) monthlyData[month] = { month, income: 0, expenses: 0, net: 0 };
            monthlyData[month].income += inc.amount;
        });
        
        expenses.forEach(exp => {
            const month = new Date(exp.date).toISOString().substring(0, 7);
            if (!monthlyData[month]) monthlyData[month] = { month, income: 0, expenses: 0, net: 0 };
            monthlyData[month].expenses += exp.amount;
        });
        
        const pnl = Object.values(monthlyData).map(data => ({
            ...data,
            net: data.income - data.expenses
        })).sort((a, b) => a.month.localeCompare(b.month));
        
        res.json(pnl);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;
