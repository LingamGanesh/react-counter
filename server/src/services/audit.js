import { AuditEvent } from '../models/AuditEvent.js';

export async function recordAudit({ businessId, actorId, action, entityType, entityId = null, summary, session = null }) {
  const event = { businessId, actorId, action, entityType, entityId: entityId ? String(entityId) : null, summary };
  if (session) {
    const [created] = await AuditEvent.create([event], { session });
    return created;
  }
  return AuditEvent.create(event);
}
