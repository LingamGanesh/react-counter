import mongoose from 'mongoose';

const supplierSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 160 },
  contactPerson: { type: String, trim: true, maxlength: 120, default: '' },
  phone: { type: String, trim: true, default: '' },
  email: { type: String, trim: true, lowercase: true, default: '' },
  address: { type: String, trim: true, maxlength: 500, default: '' },
  productCategories: [{ type: String, trim: true, maxlength: 80 }],
  verificationStatus: { type: String, enum: ['unverified', 'documents_pending', 'verified', 'rejected'], default: 'unverified' },
  paymentTerms: { type: String, trim: true, maxlength: 250, default: '' },
  deliveryTerms: { type: String, trim: true, maxlength: 250, default: '' },
  status: { type: String, enum: ['active', 'archived'], default: 'active', index: true },
  notes: { type: String, maxlength: 2000, default: '' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });
supplierSchema.index({ businessId: 1, name: 1 });
export const Supplier = mongoose.model('Supplier', supplierSchema);
