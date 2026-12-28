import express, { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { requireWorkspace } from '../middleware/workspace.js';
import { Retailer } from '../models/Retailer.js';
import { Supplier } from '../models/Supplier.js';
import { Product } from '../models/Product.js';
import { SupplierQuotation } from '../models/SupplierQuotation.js';
import { recordAudit } from '../services/audit.js';
import { calculateOffer } from '../services/offerCalculator.js';
import { RetailerVoiceMemo } from '../models/RetailerVoiceMemo.js';

export const businessRouter = Router();
businessRouter.use(requireAuth, requireWorkspace);

const idSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid record id');
const retailerSchema = z.object({
  shopName: z.string().trim().min(2).max(160),
  ownerName: z.string().trim().max(120).optional(),
  category: z.enum(['kirana', 'grocery', 'supermarket', 'hotel', 'pharmacy', 'other']).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email().max(254).optional().or(z.literal('')),
  address: z.string().trim().max(500).optional(),
  mandal: z.string().trim().max(120).optional(),
  village: z.string().trim().max(120).optional(),
  consent: z.object({
    contactAllowed: z.boolean(),
    method: z.enum(['in_person', 'phone', 'online', 'not_recorded']).optional(),
    capturedAt: z.coerce.date().optional()
  }).optional(),
  segment: z.enum(['new', 'active', 'high_potential', 'inactive']).optional(),
  notes: z.string().max(2000).optional(),
  visitDate: z.coerce.date().nullable().optional(),
  productsObserved: z.string().max(3000).optional(),
  observedPrices: z.string().max(3000).optional(),
  estimatedDemand: z.string().max(2000).optional(),
  competitorNotes: z.string().max(3000).optional(),
  creditTermsObserved: z.string().max(1000).optional(),
  nextFollowUpDate: z.coerce.date().nullable().optional(),
  researchNotes: z.string().max(5000).optional(),
  voiceRecordingConsent: z.boolean().optional()
}).strict();
const supplierSchema = z.object({
  name: z.string().trim().min(2).max(160),
  contactPerson: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email().max(254).optional().or(z.literal('')),
  address: z.string().trim().max(500).optional(),
  productCategories: z.array(z.string().trim().min(1).max(80)).max(40).optional(),
  paymentTerms: z.string().trim().max(250).optional(),
  deliveryTerms: z.string().trim().max(250).optional(),
  notes: z.string().max(2000).optional()
}).strict();
const productSchema = z.object({
  sku: z.string().trim().max(64).optional(),
  name: z.string().trim().min(2).max(180),
  brand: z.string().trim().max(120).optional(),
  category: z.string().trim().max(120).optional(),
  baseUnit: z.enum(['piece', 'kg', 'g', 'litre', 'ml', 'box', 'pack', 'case']).optional(),
  packSpecification: z.string().trim().max(120).optional(),
  taxRatePercent: z.number().min(0).max(100).nullable().optional(),
  taxTreatment: z.enum(['unknown', 'inclusive', 'exclusive', 'exempt']).optional(),
  notes: z.string().max(2000).optional()
}).strict();
const quotationSchema = z.object({
  supplierId: idSchema,
  productId: idSchema,
  unitPrice: z.number().finite().min(0),
  quotedQuantity: z.number().finite().positive(),
  minimumOrderQuantity: z.number().finite().positive().optional(),
  unit: z.string().trim().min(1).max(32),
  taxTreatment: z.enum(['unknown', 'inclusive', 'exclusive', 'exempt']).optional(),
  freightIncluded: z.enum(['yes', 'no', 'unknown']).optional(),
  validityUntil: z.coerce.date().nullable().optional(),
  paymentTerms: z.string().max(250).optional(),
  deliveryTerms: z.string().max(250).optional(),
  sourceDescription: z.string().trim().min(3).max(500),
  collectedAt: z.coerce.date(),
  notes: z.string().max(1000).optional()
}).strict();

function scope(req) {
  return { businessId: req.auth.businessId };
}
function handleError(error, next) {
  if (error?.code === 11000) {
    const conflict = new Error('A record with this unique value already exists in this business');
    conflict.statusCode = 409;
    conflict.code = 'DUPLICATE_RECORD';
    return next(conflict);
  }
  return next(error);
}
function mountCrud(path, Model, schema, label, searchableFields) {
  businessRouter.get(path, async (req, res, next) => {
    try {
      const filter = { ...scope(req), status: req.query.status === 'archived' ? 'archived' : 'active' };
      if (typeof req.query.q === 'string' && req.query.q.trim()) {
        const term = req.query.q.trim().slice(0, 80);
        filter.$or = searchableFields.map((field) => ({ [field]: { $regex: term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }));
      }
      const page = Math.max(1, Math.min(10000, Number.parseInt(req.query.page || '1', 10) || 1));
      const limit = Math.max(1, Math.min(100, Number.parseInt(req.query.limit || '25', 10) || 25));
      const [items, total] = await Promise.all([
        Model.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
        Model.countDocuments(filter)
      ]);
      res.json({ data: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
    } catch (error) { next(error); }
  });

  const writeRoles = label === 'Retailer' ? ['owner', 'admin', 'manager', 'sales'] : ['owner', 'admin', 'manager'];
  businessRouter.post(path, requireRole(...writeRoles), async (req, res, next) => {
    try {
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', details: parsed.error.flatten() } });
      const item = await Model.create({ ...parsed.data, ...scope(req), createdBy: req.auth.sub });
      await recordAudit({ ...scope(req), actorId: req.auth.sub, action: 'create', entityType: label, entityId: item._id, summary: `Created ${label.toLowerCase()} record` });
      res.status(201).json({ data: item });
    } catch (error) { handleError(error, next); }
  });

  businessRouter.patch(`${path}/:id`, requireRole(...writeRoles), async (req, res, next) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      if (!id.success) return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid record id' } });
      const parsed = schema.partial().safeParse(req.body);
      if (!parsed.success || Object.keys(req.body || {}).length === 0) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', details: parsed.success ? 'At least one field is required' : parsed.error.flatten() } });
      }
      const item = await Model.findOneAndUpdate({ _id: id.data, ...scope(req), status: 'active' }, { $set: parsed.data }, { new: true, runValidators: true });
      if (!item) return res.status(404).json({ error: { code: 'NOT_FOUND', message: `${label} not found` } });
      await recordAudit({ ...scope(req), actorId: req.auth.sub, action: 'update', entityType: label, entityId: item._id, summary: `Updated ${label.toLowerCase()} record` });
      res.json({ data: item });
    } catch (error) { handleError(error, next); }
  });

  businessRouter.delete(`${path}/:id`, requireRole('owner', 'admin'), async (req, res, next) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      if (!id.success) return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid record id' } });
      const item = await Model.findOneAndUpdate({ _id: id.data, ...scope(req), status: 'active' }, { $set: { status: 'archived' } }, { new: true });
      if (!item) return res.status(404).json({ error: { code: 'NOT_FOUND', message: `${label} not found` } });
      await recordAudit({ ...scope(req), actorId: req.auth.sub, action: 'archive', entityType: label, entityId: item._id, summary: `Archived ${label.toLowerCase()} record` });
      res.json({ data: { id: item.id, status: item.status } });
    } catch (error) { next(error); }
  });
}

mountCrud('/retailers', Retailer, retailerSchema, 'Retailer', ['shopName', 'ownerName', 'phone', 'village', 'mandal']);
mountCrud('/suppliers', Supplier, supplierSchema, 'Supplier', ['name', 'contactPerson', 'phone']);
mountCrud('/products', Product, productSchema, 'Product', ['name', 'sku', 'brand', 'category']);


const voiceMimeTypes = new Set(['audio/webm', 'audio/webm;codecs=opus', 'audio/ogg', 'audio/mp4', 'audio/wav']);
businessRouter.get('/retailers/:id/voice-memos', async (req, res, next) => {
  try {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid retailer id' } });
    const retailer = await Retailer.findOne({ _id: id.data, ...scope(req), status: 'active' }).select('_id').lean();
    if (!retailer) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Retailer not found' } });
    const items = await RetailerVoiceMemo.find({ retailerId: retailer._id, ...scope(req) })
      .select('-audio').sort({ createdAt: -1 }).limit(100).lean();
    res.json({ data: items });
  } catch (error) { next(error); }
});

businessRouter.post('/retailers/:id/voice-memos',
  requireRole('owner', 'admin', 'manager', 'sales'),
  express.raw({ type: ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav'], limit: '5mb' }),
  async (req, res, next) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      if (!id.success) return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid retailer id' } });
      const retailer = await Retailer.findOne({ _id: id.data, ...scope(req), status: 'active' }).select('_id shopName').lean();
      if (!retailer) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Retailer not found' } });
      const mimeType = String(req.get('content-type') || '').split(';')[0].toLowerCase();
      if (!voiceMimeTypes.has(mimeType) || !Buffer.isBuffer(req.body) || req.body.length < 1) {
        return res.status(400).json({ error: { code: 'INVALID_AUDIO', message: 'Upload a supported, non-empty audio recording.' } });
      }
      if (req.body.length > 5 * 1024 * 1024) return res.status(413).json({ error: { code: 'AUDIO_TOO_LARGE', message: 'Recording must be 5 MB or smaller.' } });
      if (!retailer.voiceRecordingConsent) return res.status(403).json({ error: { code: 'RECORDING_CONSENT_REQUIRED', message: 'Confirm that the people being recorded have been informed and have given permission before saving audio.' } });
      const memo = await RetailerVoiceMemo.create({
        businessId: req.auth.businessId, retailerId: retailer._id, createdBy: req.auth.sub,
        mimeType, audio: req.body, sizeBytes: req.body.length
      });
      await recordAudit({ ...scope(req), actorId: req.auth.sub, action: 'create', entityType: 'RetailerVoiceMemo', entityId: memo._id, summary: `Saved voice recording for ${retailer.shopName}` });
      res.status(201).json({ data: { _id: memo._id, mimeType: memo.mimeType, sizeBytes: memo.sizeBytes, createdAt: memo.createdAt } });
    } catch (error) { next(error); }
  }
);

businessRouter.get('/retailers/:id/voice-memos/:memoId', async (req, res, next) => {
  try {
    const retailerId = idSchema.safeParse(req.params.id);
    const memoId = idSchema.safeParse(req.params.memoId);
    if (!retailerId.success || !memoId.success) return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid recording id' } });
    const memo = await RetailerVoiceMemo.findOne({ _id: memoId.data, retailerId: retailerId.data, ...scope(req) }).lean();
    if (!memo) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Recording not found' } });
    res.json({ data: { mimeType: memo.mimeType, audioBase64: memo.audio.toString('base64') } });
  } catch (error) { next(error); }
});

businessRouter.get('/supplier-quotations', async (req, res, next) => {
  try {
    const items = await SupplierQuotation.find({ ...scope(req) })
      .populate('supplierId', 'name verificationStatus')
      .populate('productId', 'name sku baseUnit')
      .sort({ collectedAt: -1 }).limit(200).lean();
    res.json({ data: items });
  } catch (error) { next(error); }
});

businessRouter.post('/supplier-quotations', requireRole('owner', 'admin', 'manager'), async (req, res, next) => {
  try {
    const parsed = quotationSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', details: parsed.error.flatten() } });
    const [supplier, product] = await Promise.all([
      Supplier.findOne({ _id: parsed.data.supplierId, ...scope(req), status: 'active' }),
      Product.findOne({ _id: parsed.data.productId, ...scope(req), status: 'active' })
    ]);
    if (!supplier || !product) return res.status(400).json({ error: { code: 'INVALID_REFERENCE', message: 'Supplier and product must exist in the current business workspace' } });
    const quotation = await SupplierQuotation.create({ ...parsed.data, ...scope(req) });
    await recordAudit({ ...scope(req), actorId: req.auth.sub, action: 'create', entityType: 'SupplierQuotation', entityId: quotation._id, summary: 'Added supplier quotation as unverified evidence' });
    res.status(201).json({ data: quotation, note: 'Quotation is unverified until independently checked.' });
  } catch (error) { next(error); }
});


const offerCalculationSchema = z.object({
  supplierUnitCost: z.number().finite().min(0),
  sellingUnitPrice: z.number().finite().min(0),
  quantity: z.number().int().positive(),
  minimumOrderQuantity: z.number().int().positive().optional(),
  freightTotal: z.number().finite().min(0).optional(),
  handlingTotal: z.number().finite().min(0).optional(),
  packagingPerUnit: z.number().finite().min(0).optional(),
  otherVariableCostPerUnit: z.number().finite().min(0).optional(),
  commissionType: z.enum(['none', 'percent', 'fixed_per_unit']).optional(),
  commissionValue: z.number().finite().min(0).optional(),
  fixedCampaignCost: z.number().finite().min(0).optional(),
  taxRatePercent: z.number().min(0).max(100).nullable().optional(),
  sellingTaxTreatment: z.enum(['unknown', 'inclusive', 'exclusive', 'exempt']),
  supplierCostTaxTreatment: z.enum(['unknown', 'inclusive', 'exclusive', 'exempt']),
  comparableRetailerPrice: z.number().finite().min(0).nullable().optional(),
  supplierPaymentDueBeforeDispatch: z.boolean().optional(),
  expectedRetailerCollectionDays: z.number().int().min(0).nullable().optional()
}).strict();

businessRouter.post('/offers/calculate', (req, res) => {
  const parsed = offerCalculationSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', details: parsed.error.flatten() } });
  const result = calculateOffer(parsed.data);
  res.json({ data: result, note: 'This is a calculation preview based only on entered assumptions. It is not a verified supplier quote or tax determination.' });
});
