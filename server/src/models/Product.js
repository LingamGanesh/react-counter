import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  sku: { type: String, trim: true, uppercase: true, maxlength: 64, default: '' },
  name: { type: String, required: true, trim: true, maxlength: 180 },
  brand: { type: String, trim: true, maxlength: 120, default: '' },
  category: { type: String, trim: true, maxlength: 120, default: 'Uncategorised' },
  baseUnit: { type: String, enum: ['piece', 'kg', 'g', 'litre', 'ml', 'box', 'pack', 'case'], default: 'piece' },
  packSpecification: { type: String, trim: true, maxlength: 120, default: '' },
  taxRatePercent: { type: Number, min: 0, max: 100, default: null },
  taxTreatment: { type: String, enum: ['unknown', 'inclusive', 'exclusive', 'exempt'], default: 'unknown' },
  status: { type: String, enum: ['active', 'archived'], default: 'active', index: true },
  notes: { type: String, maxlength: 2000, default: '' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });
productSchema.index({ businessId: 1, sku: 1 }, { unique: true, partialFilterExpression: { sku: { $gt: '' } } });
productSchema.index({ businessId: 1, name: 1 });
export const Product = mongoose.model('Product', productSchema);
