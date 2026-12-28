import mongoose from 'mongoose';

const goodsReceiptLineSchema = new mongoose.Schema({
  purchaseOrderLineId: { type: mongoose.Schema.Types.ObjectId, required: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  quantityReceived: { type: Number, required: true, min: 0.000001 },
  unitCost: { type: Number, required: true, min: 0 }
}, { _id: false });

const goodsReceiptSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  purchaseOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'PurchaseOrder', required: true },
  receiptNumber: { type: String, required: true, trim: true, uppercase: true, maxlength: 60 },
  warehouseCode: { type: String, trim: true, uppercase: true, maxlength: 40, default: 'MAIN' },
  receivedAt: { type: Date, required: true, default: Date.now },
  lines: { type: [goodsReceiptLineSchema], validate: value => value.length > 0 },
  notes: { type: String, maxlength: 1000, default: '' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

goodsReceiptSchema.index({ businessId: 1, receiptNumber: 1 }, { unique: true });
export const GoodsReceipt = mongoose.model('GoodsReceipt', goodsReceiptSchema);
