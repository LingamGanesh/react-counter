import mongoose from 'mongoose';

const businessSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  businessType: { type: String, default: 'wholesale-distribution' },
  baseCurrency: { type: String, default: 'INR', enum: ['INR'] },
  timezone: { type: String, default: 'Asia/Kolkata' },
  status: { type: String, enum: ['active', 'archived'], default: 'active', index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

export const Business = mongoose.model('Business', businessSchema);
