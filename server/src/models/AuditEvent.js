import mongoose from 'mongoose';

const auditEventSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  action: { type: String, required: true, maxlength: 100 },
  entityType: { type: String, required: true, maxlength: 100 },
  entityId: { type: String, default: null },
  summary: { type: String, required: true, maxlength: 500 },
  occurredAt: { type: Date, default: Date.now, index: true }
}, { timestamps: true });

export const AuditEvent = mongoose.model('AuditEvent', auditEventSchema);
