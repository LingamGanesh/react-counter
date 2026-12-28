import mongoose from 'mongoose';

const inventoryItemSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  warehouseCode: { type: String, trim: true, uppercase: true, maxlength: 40, default: 'MAIN' },
  quantityOnHand: { type: Number, min: 0, default: 0 },
  quantityReserved: { type: Number, min: 0, default: 0 },
  averageUnitCost: { type: Number, min: 0, default: 0 },
  lastMovementAt: { type: Date, default: null }
}, { timestamps: true });

inventoryItemSchema.index({ businessId: 1, productId: 1, warehouseCode: 1 }, { unique: true });
export const InventoryItem = mongoose.model('InventoryItem', inventoryItemSchema);
