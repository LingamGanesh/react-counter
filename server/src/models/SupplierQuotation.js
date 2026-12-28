import mongoose from 'mongoose';

const supplierQuotationSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  unitPrice: { type: Number, required: true, min: 0 },
  currency: { type: String, enum: ['INR'], default: 'INR' },
  quotedQuantity: { type: Number, required: true, min: 1 },
  minimumOrderQuantity: { type: Number, min: 1, default: 1 },
  unit: { type: String, required: true, trim: true, maxlength: 32 },
  taxTreatment: { type: String, enum: ['unknown', 'inclusive', 'exclusive', 'exempt'], default: 'unknown' },
  freightIncluded: { type: String, enum: ['yes', 'no', 'unknown'], default: 'unknown' },
  validityUntil: { type: Date, default: null },
  paymentTerms: { type: String, trim: true, maxlength: 250, default: '' },
  deliveryTerms: { type: String, trim: true, maxlength: 250, default: '' },
  sourceDescription: { type: String, required: true, trim: true, maxlength: 500 },
  collectedAt: { type: Date, required: true },
  verificationStatus: { type: String, enum: ['unverified', 'verified', 'expired', 'rejected'], default: 'unverified' },
  verifiedAt: { type: Date, default: null },
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  notes: { type: String, maxlength: 1000, default: '' }
}, { timestamps: true });
supplierQuotationSchema.index({ businessId: 1, supplierId: 1, productId: 1, collectedAt: -1 });
export const SupplierQuotation = mongoose.model('SupplierQuotation', supplierQuotationSchema);
