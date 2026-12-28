import mongoose from 'mongoose';

const retailerSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  shopName: { type: String, required: true, trim: true, maxlength: 160 },
  ownerName: { type: String, trim: true, maxlength: 120, default: '' },
  category: { type: String, enum: ['kirana', 'grocery', 'supermarket', 'hotel', 'pharmacy', 'other'], default: 'other' },
  phone: { type: String, trim: true, default: '' },
  email: { type: String, trim: true, lowercase: true, default: '' },
  address: { type: String, trim: true, maxlength: 500, default: '' },
  mandal: { type: String, trim: true, maxlength: 120, default: '' },
  village: { type: String, trim: true, maxlength: 120, default: '' },
  consent: {
    contactAllowed: { type: Boolean, default: false },
    capturedAt: { type: Date, default: null },
    method: { type: String, enum: ['in_person', 'phone', 'online', 'not_recorded'], default: 'not_recorded' }
  },
  segment: { type: String, enum: ['new', 'active', 'high_potential', 'inactive'], default: 'new' },
  status: { type: String, enum: ['active', 'archived'], default: 'active', index: true },
  notes: { type: String, maxlength: 2000, default: '' },
  visitDate: { type: Date, default: null },
  productsObserved: { type: String, maxlength: 3000, default: '' },
  observedPrices: { type: String, maxlength: 3000, default: '' },
  estimatedDemand: { type: String, maxlength: 2000, default: '' },
  competitorNotes: { type: String, maxlength: 3000, default: '' },
  creditTermsObserved: { type: String, maxlength: 1000, default: '' },
  nextFollowUpDate: { type: Date, default: null },
  researchNotes: { type: String, maxlength: 5000, default: '' },
  voiceRecordingConsent: { type: Boolean, default: false },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });
retailerSchema.index({ businessId: 1, shopName: 1 });
retailerSchema.index({ businessId: 1, phone: 1 }, { sparse: true });
export const Retailer = mongoose.model('Retailer', retailerSchema);
