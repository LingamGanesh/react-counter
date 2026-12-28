import mongoose from 'mongoose';

const salesOrderLineSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  productName: { type: String, required: true, trim: true, maxlength: 180 },
  sku: { type: String, trim: true, maxlength: 64, default: '' },
  quantity: { type: Number, required: true, min: 0.000001 },
  unit: { type: String, required: true, trim: true, maxlength: 32 },
  unitPrice: { type: Number, required: true, min: 0 },
  lineTotal: { type: Number, required: true, min: 0 }
}, { _id: true });

const salesOrderSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  orderNumber: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
  retailerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Retailer', required: true },
  status: { type: String, enum: ['draft', 'pending_approval', 'approved', 'rejected', 'fulfilled', 'cancelled'], default: 'draft', index: true },
  lines: { type: [salesOrderLineSchema], validate: value => value.length > 0 },
  subtotal: { type: Number, required: true, min: 0 },
  notes: { type: String, maxlength: 2000, default: '' },
  rejectionReason: { type: String, maxlength: 500, default: '' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  submittedAt: { type: Date, default: null },
  approvedAt: { type: Date, default: null },
  fulfilledAt: { type: Date, default: null },
  cancelledAt: { type: Date, default: null }
}, { timestamps: true });

salesOrderSchema.index({ businessId: 1, orderNumber: 1 }, { unique: true });
salesOrderSchema.index({ businessId: 1, retailerId: 1, status: 1, createdAt: -1 });
export const SalesOrder = mongoose.model('SalesOrder', salesOrderSchema);
