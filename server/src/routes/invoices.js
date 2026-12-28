import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { requireWorkspace } from '../middleware/workspace.js';
import { Invoice } from '../models/Invoice.js';
import { SalesOrder } from '../models/SalesOrder.js';
import { Retailer } from '../models/Retailer.js';
import { recordAudit } from '../services/audit.js';
import { buildInvoiceAmounts, rupeesToPaise } from '../services/invoices.js';

export const invoicesRouter = Router();
invoicesRouter.use(requireAuth, requireWorkspace);

const id = z.string().regex(/^[a-f0-9]{24}$/i);
const issueSchema = z.object({
  invoiceNumber: z.string().trim().min(2).max(40),
  taxTreatment: z.enum(['not_assessed', 'no_tax', 'manual_tax_amount']),
  taxAmountPaise: z.number().int().nonnegative().safe().optional(),
  dueDate: z.coerce.date().optional(),
  notes: z.string().max(1000).optional()
}).strict();

invoicesRouter.get('/invoices', async (req, res, next) => {
  try {
    const filter = { businessId: req.auth.businessId };
    if (typeof req.query.retailerId === 'string' && id.safeParse(req.query.retailerId).success) filter.retailerId = req.query.retailerId;
    const page = Math.max(1, Math.min(10000, Number.parseInt(req.query.page || '1', 10) || 1));
    const limit = Math.max(1, Math.min(100, Number.parseInt(req.query.limit || '25', 10) || 25));
    const [data, total] = await Promise.all([
      Invoice.find(filter).sort({ invoiceDate: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Invoice.countDocuments(filter)
    ]);
    res.json({ data, pagination: { page, limit, total, pages: Math.ceil(total / limit) }, currency: 'INR', amountUnit: 'paise' });
  } catch (error) { next(error); }
});

invoicesRouter.post('/invoices/from-sales-order/:salesOrderId', requireRole('owner', 'admin', 'manager'), async (req, res, next) => {
  if (!id.safeParse(req.params.salesOrderId).success) return res.status(400).json({ error: { code: 'INVALID_ID' } });
  const parsed = issueSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', details: parsed.error.flatten() } });

  const session = await mongoose.startSession();
  try {
    let issued;
    await session.withTransaction(async () => {
      const order = await SalesOrder.findOne({
        _id: req.params.salesOrderId, businessId: req.auth.businessId, status: 'fulfilled'
      }).session(session);
      if (!order) {
        const error = new Error('Only fulfilled sales orders in this workspace can be invoiced');
        error.statusCode = 409; error.code = 'SALES_ORDER_NOT_FULFILLED'; throw error;
      }
      const alreadyInvoiced = await Invoice.exists({ businessId: req.auth.businessId, salesOrderId: order._id }).session(session);
      if (alreadyInvoiced) {
        const error = new Error('This fulfilled sales order already has an invoice');
        error.statusCode = 409; error.code = 'ORDER_ALREADY_INVOICED'; throw error;
      }
      const retailer = await Retailer.findOne({ _id: order.retailerId, businessId: req.auth.businessId }).session(session).lean();
      if (!retailer) {
        const error = new Error('The retailer snapshot could not be verified in this workspace');
        error.statusCode = 409; error.code = 'RETAILER_NOT_FOUND'; throw error;
      }
      const lines = order.lines.map(line => ({
        salesOrderLineId: line._id,
        productId: line.productId,
        description: line.productName,
        sku: line.sku || '',
        quantity: line.quantity,
        unit: line.unit,
        unitPricePaise: rupeesToPaise(line.unitPrice),
        lineTotalPaise: rupeesToPaise(line.lineTotal)
      }));
      const amounts = buildInvoiceAmounts(lines, parsed.data.taxTreatment, parsed.data.taxAmountPaise ?? 0);
      const invoiceDate = new Date();
      if (parsed.data.dueDate && parsed.data.dueDate < invoiceDate) {
        const error = new Error('Due date cannot be earlier than the invoice issue date');
        error.statusCode = 400; error.code = 'INVALID_DUE_DATE'; throw error;
      }
      const [created] = await Invoice.create([{
        businessId: req.auth.businessId,
        invoiceNumber: parsed.data.invoiceNumber,
        salesOrderId: order._id,
        retailerId: retailer._id,
        retailerSnapshot: {
          shopName: retailer.shopName, ownerName: retailer.ownerName || '', address: retailer.address || '',
          mandal: retailer.mandal || '', village: retailer.village || '', phone: retailer.phone || '', email: retailer.email || ''
        },
        salesOrderNumber: order.orderNumber,
        lines,
        ...amounts,
        taxTreatment: parsed.data.taxTreatment,
        invoiceDate,
        dueDate: parsed.data.dueDate || null,
        notes: parsed.data.notes || '',
        createdBy: req.auth.sub
      }], { session });
      await recordAudit({
        businessId: req.auth.businessId, actorId: req.auth.sub, action: 'issue',
        entityType: 'Invoice', entityId: created._id,
        summary: `Issued invoice ${created.invoiceNumber} for sales order ${order.orderNumber}`, session
      });
      issued = created;
    });
    res.status(201).json({
      data: issued,
      note: 'Invoice snapshot issued. This does not record a customer payment. Tax treatment must be reviewed by the business; not_assessed is not a statutory tax invoice.'
    });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ error: { code: 'DUPLICATE_INVOICE', message: 'Invoice number or sales order already has an invoice in this workspace' } });
    next(error);
  } finally { await session.endSession(); }
});
