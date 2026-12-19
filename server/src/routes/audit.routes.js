import express from 'express';
import { authenticate, adminOnly } from '../middleware/auth.js';
import { getAuditLogs } from '../utils/auditLog.js';

const router = express.Router();

// GET /api/audit — Get audit logs (admin only)
router.get('/', authenticate, adminOnly, async (req, res) => {
  try {
    const { limit = 50, offset = 0, entity, action, userId } = req.query;
    const logs = await getAuditLogs({
      limit: parseInt(limit) || 50,
      offset: parseInt(offset) || 0,
      entity,
      action,
      userId,
    });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

export default router;
