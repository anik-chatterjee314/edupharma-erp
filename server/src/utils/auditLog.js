import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Creates an audit log entry.
 * Call this from route handlers after successful write operations.
 * 
 * @param {string} userId - ID of the user performing the action
 * @param {string} action - CREATE, UPDATE, DELETE, STATUS_CHANGE
 * @param {string} entity - Model name (Student, Payment, etc.)
 * @param {string|null} entityId - ID of the affected record
 * @param {object|string} details - Changed fields or description
 */
export async function logAudit(userId, action, entity, entityId = null, details = '') {
  try {
    const detailStr = typeof details === 'object' ? JSON.stringify(details) : details;
    await prisma.auditLog.create({
      data: {
        userId,
        action,
        entity,
        entityId,
        details: detailStr,
      }
    });
  } catch (err) {
    // Don't let audit logging failures break the main operation
    console.error('Audit log error:', err.message);
  }
}

/**
 * Get audit logs (admin only)
 */
export async function getAuditLogs(filters = {}) {
  const { limit = 50, offset = 0, entity, action, userId } = filters;
  const where = {};
  if (entity) where.entity = entity;
  if (action) where.action = action;
  if (userId) where.userId = userId;

  return prisma.auditLog.findMany({
    where,
    include: { user: { select: { id: true, email: true, role: true } } },
    orderBy: { createdAt: 'desc' },
    take: limit,
    skip: offset,
  });
}
