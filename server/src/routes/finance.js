import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { requireWorkspace } from '../middleware/workspace.js';
import { CashbookEntry } from '../models/CashbookEntry.js';
import { recordAudit } from '../services/audit.js';
import { buildReversal, summarizeCashbook } from '../services/cashbook.js';

export const financeRouter = Router();
financeRouter.use(requireAuth, requireWorkspace);

const id = z.string().regex(/^[a-f0-9]{24}$/i);
const createSchema = z.object({
  direction: z.enum(['income', 'expense']),
  amountPaise: z.number().int().positive().safe(),
  category: z.string().trim().min(2).max(80),
  paymentMethod: z.enum(['cash', 'bank_transfer', 'upi', 'card', 'cheque', 'other']),
  occurredAt: z.coerce.date().optional(),
  reference: z.string().max(120).optional(),
  description: z.string().trim().min(3).max(500)
}).strict();

function dateFilter(query) {
  const filter = {};
  if (query.from) {
    const from = new Date(query.from);
    if (Number.isNaN(from.getTime())) return { error: 'Invalid from date' };
    filter.$gte = from;
  }
  if (query.to) {
    const to = new Date(query.to);
    if (Number.isNaN(to.getTime())) return { error: 'Invalid to date' };
    to.setHours(23, 59, 59, 999);
    filter.$lte = to;
  }
  return { filter };
}

financeRouter.get('/cashbook/summary', async (req, res, next) => {
  try {
    const dates = dateFilter(req.query);
    if (dates.error) return res.status(400).json({ error: { code: 'INVALID_DATE_RANGE', message: dates.error } });
    const match = { businessId: req.auth.businessId };
    if (Object.keys(dates.filter).length) match.occurredAt = dates.filter;
    const entries = await CashbookEntry.find(match).select('direction amountPaise').lean();
    res.json({ data: summarizeCashbook(entries), currency: 'INR', unit: 'paise' });
  } catch (error) { next(error); }
});

financeRouter.get('/cashbook', async (req, res, next) => {
  try {
    const page = Math.max(1, Math.min(10000, Number.parseInt(req.query.page || '1', 10) || 1));
    const limit = Math.max(1, Math.min(100, Number.parseInt(req.query.limit || '25', 10) || 25));
    const match = { businessId: req.auth.businessId };
    if (['income', 'expense'].includes(req.query.direction)) match.direction = req.query.direction;
    const dates = dateFilter(req.query);
    if (dates.error) return res.status(400).json({ error: { code: 'INVALID_DATE_RANGE', message: dates.error } });
    if (Object.keys(dates.filter).length) match.occurredAt = dates.filter;
    const [data, total] = await Promise.all([
      CashbookEntry.find(match).sort({ occurredAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      CashbookEntry.countDocuments(match)
    ]);
    res.json({ data, pagination: { page, limit, total, pages: Math.ceil(total / limit) }, currency: 'INR', amountUnit: 'paise' });
  } catch (error) { next(error); }
});

financeRouter.post('/cashbook', requireRole('owner', 'admin', 'manager'), async (req, res, next) => {
  try {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', details: parsed.error.flatten() } });
    const entry = await CashbookEntry.create({
      ...parsed.data,
      occurredAt: parsed.data.occurredAt || new Date(),
      ...{ businessId: req.auth.businessId, createdBy: req.auth.sub }
    });
    await recordAudit({ businessId: req.auth.businessId, actorId: req.auth.sub, action: 'create', entityType: 'CashbookEntry', entityId: entry._id, summary: `Recorded manual ${entry.direction} of ₹${(entry.amountPaise / 100).toFixed(2)}` });
    res.status(201).json({ data: entry, note: 'Manual cashbook entry recorded. It is not linked to an invoice, receivable, payable or bank statement.' });
  } catch (error) { next(error); }
});

financeRouter.post('/cashbook/:id/reverse', requireRole('owner', 'admin', 'manager'), async (req, res, next) => {
  try {
    if (!id.safeParse(req.params.id).success) return res.status(400).json({ error: { code: 'INVALID_ID' } });
    const description = z.string().trim().min(5).max(500).safeParse(req.body?.description);
    if (!description.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'A reversal explanation of 5–500 characters is required' } });
    const original = await CashbookEntry.findOne({ _id: req.params.id, businessId: req.auth.businessId }).lean();
    if (!original) return res.status(404).json({ error: { code: 'ENTRY_NOT_FOUND' } });
    if (original.source === 'reversal') return res.status(409).json({ error: { code: 'CANNOT_REVERSE_REVERSAL', message: 'A reversal entry cannot itself be reversed' } });
    const entry = await CashbookEntry.create(buildReversal(original, { businessId: req.auth.businessId, actorId: req.auth.sub, description: description.data }));
    await recordAudit({ businessId: req.auth.businessId, actorId: req.auth.sub, action: 'reverse', entityType: 'CashbookEntry', entityId: original._id, summary: `Reversed cashbook entry ${original._id}` });
    res.status(201).json({ data: entry, note: 'A compensating entry was created; the original entry remains unchanged.' });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ error: { code: 'ALREADY_REVERSED', message: 'This cashbook entry has already been reversed' } });
    next(error);
  }
});
