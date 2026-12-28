import mongoose from 'mongoose';

const retailerVoiceMemoSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  retailerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Retailer', required: true, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  mimeType: { type: String, enum: ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav'], required: true },
  sizeBytes: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 },
  audio: { type: Buffer, required: true }
}, { timestamps: true });
retailerVoiceMemoSchema.index({ businessId: 1, retailerId: 1, createdAt: -1 });
export const RetailerVoiceMemo = mongoose.model('RetailerVoiceMemo', retailerVoiceMemoSchema);
