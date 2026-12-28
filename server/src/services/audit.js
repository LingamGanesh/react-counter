import { AuditEvent } from '../models/AuditEvent.js';

export async function recordAudit({ businessId, actorId, action, entityType, entityId = null, summary }) {
  return AuditEvent.create({ businessId, actorId, action, entityType, entityId: entityId ? String(entityId) : null, summary });
}
