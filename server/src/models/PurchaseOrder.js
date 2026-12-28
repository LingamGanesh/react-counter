import mongoose from 'mongoose';

const purchaseOrderLineSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  description: { type: String, trim: true, maxlength: 180, default: '' },
  quantity: { type: Number, required: true, min: 0.000001 },
  receivedQuantity: { type: Number, min: 0, default: 0 },
  unit: { type: String, required: true, trim: true, maxlength: 32 },
  unitCost: { type: Number, required: true, min: 0 },
  taxRatePercent: { type: Number, min: 0, max: 100, default: null }
}, { _id: true });

const purchaseOrderSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  poNumber: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
  supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
  status: { type: String, enum: ['draft', 'placed', 'partially_received', 'received', 'cancelled'], default: 'draft', index: true },
  lines: { type: [purchaseOrderLineSchema], validate: value => value.length > 0 },
  currency: { type: String, enum: ['INR'], default: 'INR' },
  expectedDeliveryDate: { type: Date, default: null },
  notes: { type: String, maxlength: 2000, default: '' },
  subtotal: { type: Number, required: true, min: 0 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  placedAt: { type: Date, default: null },
  receivedAt: { type: Date, default: null }
}, { timestamps: true });

purchaseOrderSchema.index({ businessId: 1, poNumber: 1 }, { unique: true });
purchaseOrderSchema.index({ businessId: 1, supplierId: 1, status: 1, createdAt: -1 });
export const PurchaseOrder = mongoose.model('PurchaseOrder', purchaseOrderSchema);
