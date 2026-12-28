import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { requireRole } from '../middleware/auth.js';
import { Supplier } from '../models/Supplier.js';
import { Product } from '../models/Product.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { InventoryItem } from '../models/InventoryItem.js';
import { GoodsReceipt } from '../models/GoodsReceipt.js';
import { recordAudit } from '../services/audit.js';

export const procurementRouter = Router();
const objectId = z.string().regex(/^[a-f\\d]{24}$/i);
const poSchema = z.object({
  poNumber: z.string().trim().min(2).max(40),
  supplierId: objectId,
  expectedDeliveryDate: z.coerce.date().nullable().optional(),
  notes: z.string().max(2000).optional(),
  lines: z.array(z.object({
    productId: objectId,
    description: z.string().max(180).optional(),
    quantity: z.number().finite().positive(),
    unit: z.string().trim().min(1).max(32),
    unitCost: z.number().finite().min(0),
    taxRatePercent: z.number().min(0).max(100).nullable().optional()
  }).strict()).min(1).max(200)
}).strict();
const receiptSchema = z.object({
  receiptNumber: z.string().trim().min(2).max(60),
  warehouseCode: z.string().trim().min(1).max(40).optional(),
  receivedAt: z.coerce.date().optional(),
  notes: z.string().max(1000).optional(),
  lines: z.array(z.object({
    purchaseOrderLineId: objectId,
    quantityReceived: z.number().finite().positive()
  }).strict()).min(1).max(200)
}).strict();
const scoped = req => ({ businessId: req.auth.businessId });

procurementRouter.get('/purchase-orders', async (req, res, next) => {
  try {
    const filter = { ...scoped(req) };
    if (['draft','placed','partially_received','received','cancelled'].includes(req.query.status)) filter.status = req.query.status;
    const page = Math.max(1, Math.min(10000, Number.parseInt(req.query.page || '1', 10) || 1));
    const limit = Math.max(1, Math.min(100, Number.parseInt(req.query.limit || '25', 10) || 25));
    const [data, total] = await Promise.all([
      PurchaseOrder.find(filter).populate('supplierId', 'name verificationStatus').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      PurchaseOrder.countDocuments(filter)
    ]);
    res.json({ data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
});

procurementRouter.post('/purchase-orders', requireRole('owner','admin','manager'), async (req,res,next) => {
  try {
    const parsed = poSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code:'VALIDATION_ERROR', details:parsed.error.flatten() } });
    const supplier = await Supplier.findOne({ _id:parsed.data.supplierId, ...scoped(req), status:'active' }).lean();
    if (!supplier) return res.status(400).json({ error:{ code:'INVALID_SUPPLIER', message:'Supplier must exist in this workspace and be active' } });
    const productIds = [...new Set(parsed.data.lines.map(line => line.productId))];
    const products = await Product.find({ _id:{ $in:productIds }, ...scoped(req), status:'active' }).select('_id name baseUnit').lean();
    if (products.length !== productIds.length) return res.status(400).json({ error:{ code:'INVALID_PRODUCT', message:'Every purchase-order product must be active in this workspace' } });
    const productMap = new Map(products.map(product => [String(product._id), product]));
    const lines = parsed.data.lines.map(line => ({ ...line, description:line.description || productMap.get(line.productId).name, receivedQuantity:0 }));
    const subtotal = lines.reduce((sum,line) => sum + line.quantity * line.unitCost, 0);
    const order = await PurchaseOrder.create({ ...parsed.data, lines, subtotal, ...scoped(req), createdBy:req.auth.sub, status:'draft' });
    await recordAudit({ ...scoped(req), actorId:req.auth.sub, action:'create', entityType:'PurchaseOrder', entityId:order._id, summary:`Created draft purchase order ${order.poNumber}` });
    res.status(201).json({ data:order, note:'Draft only. No supplier notification or payment has been made.' });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ error:{ code:'DUPLICATE_PO_NUMBER', message:'Purchase order number already exists in this workspace' } });
    next(error);
  }
});

procurementRouter.post('/purchase-orders/:id/place', requireRole('owner','admin','manager'), async (req,res,next) => {
  try {
    if (!objectId.safeParse(req.params.id).success) return res.status(400).json({ error:{ code:'INVALID_ID' } });
    const order = await PurchaseOrder.findOneAndUpdate({ _id:req.params.id, ...scoped(req), status:'draft' }, { $set:{ status:'placed', placedAt:new Date() } }, { new:true, runValidators:true });
    if (!order) return res.status(409).json({ error:{ code:'INVALID_ORDER_STATE', message:'Only a draft purchase order can be placed' } });
    await recordAudit({ ...scoped(req), actorId:req.auth.sub, action:'place', entityType:'PurchaseOrder', entityId:order._id, summary:`Placed purchase order ${order.poNumber}` });
    res.json({ data:order, note:'Placed in FounderOS only; no external supplier message has been sent.' });
  } catch(error) { next(error); }
});

procurementRouter.get('/inventory', async (req,res,next) => {
  try {
    const filter = { ...scoped(req) };
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const products = await Product.find({ ...scoped(req), status:'active', name:{ $regex:req.query.q.trim().slice(0,80).replace(/[.*+?^${}()|[\\]\\\\]/g,'\\\\$&'), $options:'i' } }).select('_id').limit(100).lean();
      filter.productId = { $in:products.map(item=>item._id) };
    }
    const data = await InventoryItem.find(filter).populate('productId','name sku baseUnit category').sort({ updatedAt:-1 }).limit(500).lean();
    res.json({ data });
  } catch(error) { next(error); }
});

procurementRouter.post('/purchase-orders/:id/receipts', requireRole('owner','admin','manager'), async (req,res,next) => {
  const parsed = receiptSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error:{ code:'VALIDATION_ERROR', details:parsed.error.flatten() } });
  if (!objectId.safeParse(req.params.id).success) return res.status(400).json({ error:{ code:'INVALID_ID' } });
  const session = await mongoose.startSession();
  try {
    let receipt;
    await session.withTransaction(async () => {
      const order = await PurchaseOrder.findOne({ _id:req.params.id, ...scoped(req) }).session(session);
      if (!order || !['placed','partially_received'].includes(order.status)) {
        const error = new Error('Only placed or partially received orders can receive stock'); error.statusCode=409; error.code='INVALID_ORDER_STATE'; throw error;
      }
      const lineMap = new Map(order.lines.map(line=>[String(line._id),line]));
      const seen = new Set();
      const receiptLines = [];
      for (const input of parsed.data.lines) {
        if (seen.has(input.purchaseOrderLineId)) { const error=new Error('Duplicate purchase-order line in receipt'); error.statusCode=400; throw error; }
        seen.add(input.purchaseOrderLineId);
        const line = lineMap.get(input.purchaseOrderLineId);
        if (!line) { const error=new Error('Receipt contains a line not belonging to this purchase order'); error.statusCode=400; throw error; }
        if (line.receivedQuantity + input.quantityReceived > line.quantity + 1e-9) { const error=new Error('Received quantity cannot exceed the ordered quantity'); error.statusCode=409; error.code='OVER_RECEIPT'; throw error; }
        line.receivedQuantity += input.quantityReceived;
        receiptLines.push({ purchaseOrderLineId:line._id, productId:line.productId, quantityReceived:input.quantityReceived, unitCost:line.unitCost });
      }
      receipt = new GoodsReceipt({ ...parsed.data, lines:receiptLines, purchaseOrderId:order._id, ...scoped(req), createdBy:req.auth.sub, receivedAt:parsed.data.receivedAt || new Date() });
      await receipt.save({ session });
      for (const line of receiptLines) {
        const current = await InventoryItem.findOne({ ...scoped(req), productId:line.productId, warehouseCode:(parsed.data.warehouseCode || 'MAIN').toUpperCase() }).session(session);
        if (!current) {
          await InventoryItem.create([{ ...scoped(req), productId:line.productId, warehouseCode:(parsed.data.warehouseCode || 'MAIN').toUpperCase(), quantityOnHand:line.quantityReceived, averageUnitCost:line.unitCost, lastMovementAt:receipt.receivedAt }], { session });
        } else {
          const oldQty=current.quantityOnHand, newQty=oldQty+line.quantityReceived;
          current.averageUnitCost = newQty === 0 ? 0 : ((oldQty*current.averageUnitCost)+(line.quantityReceived*line.unitCost))/newQty;
          current.quantityOnHand = newQty;
          current.lastMovementAt = receipt.receivedAt;
          await current.save({ session });
        }
      }
      const complete = order.lines.every(line=>line.receivedQuantity >= line.quantity - 1e-9);
      order.status = complete ? 'received' : 'partially_received';
      if (complete) order.receivedAt = receipt.receivedAt;
      await order.save({ session });
    });
    await recordAudit({ ...scoped(req), actorId:req.auth.sub, action:'receive', entityType:'GoodsReceipt', entityId:receipt._id, summary:`Recorded goods receipt ${receipt.receiptNumber}` });
    res.status(201).json({ data:receipt, note:'Inventory updated from this receipt. Supplier invoice and payment are not recorded by this action.' });
  } catch(error) {
    if (error?.code === 11000) return res.status(409).json({ error:{ code:'DUPLICATE_RECEIPT', message:'Receipt number already exists in this workspace' } });
    next(error);
  } finally { await session.endSession(); }
});
