import mongoose from 'mongoose';

const cashbookEntrySchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  direction: { type: String, enum: ['income', 'expense'], required: true },
  amountPaise: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  category: { type: String, required: true, trim: true, maxlength: 80 },
  paymentMethod: { type: String, enum: ['cash', 'bank_transfer', 'upi', 'card', 'cheque', 'other'], required: true },
  occurredAt: { type: Date, required: true, default: Date.now },
  reference: { type: String, trim: true, maxlength: 120, default: '' },
  description: { type: String, required: true, trim: true, maxlength: 500 },
  source: { type: String, enum: ['manual', 'reversal'], default: 'manual' },
  reversalOf: { type: mongoose.Schema.Types.ObjectId, ref: 'CashbookEntry', default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

cashbookEntrySchema.index({ businessId: 1, occurredAt: -1 });
cashbookEntrySchema.index({ businessId: 1, reversalOf: 1 }, { unique: true, partialFilterExpression: { reversalOf: { $type: 'objectId' } } });
cashbookEntrySchema.pre('save', function preventMutation(next) {
  if (!this.isNew) return next(new Error('Cashbook entries are immutable; create a reversal instead.'));
  next();
});
for (const operation of ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'deleteOne', 'deleteMany', 'findOneAndDelete']) {
  cashbookEntrySchema.pre(operation, function preventQueryMutation(next) {
    next(new Error('Cashbook entries are immutable; create a reversal instead.'));
  });
}

export const CashbookEntry = mongoose.model('CashbookEntry', cashbookEntrySchema);
