import mongoose from 'mongoose';

const membershipSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  role: { type: String, enum: ['owner', 'admin', 'manager', 'sales', 'finance', 'viewer'], default: 'viewer' },
  status: { type: String, enum: ['active', 'revoked'], default: 'active' }
}, { timestamps: true });
membershipSchema.index({ businessId: 1, userId: 1 }, { unique: true });

export const Membership = mongoose.model('Membership', membershipSchema);
