import mongoose from 'mongoose';

const invoiceLineSchema = new mongoose.Schema({
  salesOrderLineId: { type: mongoose.Schema.Types.ObjectId, required: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  description: { type: String, required: true, trim: true, maxlength: 180 },
  sku: { type: String, trim: true, maxlength: 64, default: '' },
  quantity: { type: Number, required: true, min: 0.000001 },
  unit: { type: String, required: true, trim: true, maxlength: 32 },
  unitPricePaise: { type: Number, required: true, min: 0 },
  lineTotalPaise: { type: Number, required: true, min: 0 }
}, { _id: false });

const invoiceSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  invoiceNumber: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
  salesOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'SalesOrder', required: true },
  retailerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Retailer', required: true },
  retailerSnapshot: {
    shopName: { type: String, required: true, maxlength: 160 },
    ownerName: { type: String, maxlength: 120, default: '' },
    address: { type: String, maxlength: 500, default: '' },
    mandal: { type: String, maxlength: 120, default: '' },
    village: { type: String, maxlength: 120, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' }
  },
  salesOrderNumber: { type: String, required: true, maxlength: 40 },
  lines: { type: [invoiceLineSchema], required: true, validate: value => value.length > 0 },
  subtotalPaise: { type: Number, required: true, min: 0 },
  taxTreatment: { type: String, enum: ['not_assessed', 'no_tax', 'manual_tax_amount'], required: true },
  taxAmountPaise: { type: Number, required: true, min: 0, default: 0 },
  totalPaise: { type: Number, required: true, min: 0 },
  currency: { type: String, enum: ['INR'], default: 'INR' },
  invoiceDate: { type: Date, required: true, default: Date.now },
  dueDate: { type: Date, default: null },
  notes: { type: String, maxlength: 1000, default: '' },
  status: { type: String, enum: ['issued'], default: 'issued', immutable: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

invoiceSchema.index({ businessId: 1, invoiceNumber: 1 }, { unique: true });
invoiceSchema.index({ businessId: 1, salesOrderId: 1 }, { unique: true });
invoiceSchema.index({ businessId: 1, retailerId: 1, invoiceDate: -1 });
export const Invoice = mongoose.model('Invoice', invoiceSchema);
