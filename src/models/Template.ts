import mongoose, { Schema, Model } from 'mongoose';
import { ITemplate } from '../types';

const templateSchema = new Schema<ITemplate>({
  user:             { type: Schema.Types.ObjectId, ref: 'User', required: true },
  name:             { type: String, required: true },
  language:         { type: String, required: true, default: 'en_US' },
  category:         { type: String, enum: ['MARKETING', 'UTILITY', 'AUTHENTICATION'], required: true },
  components:       [{ type: Schema.Types.Mixed }],
  status:           { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED', 'DISABLED'], default: 'PENDING' },
  metaTemplateId:   { type: String },
  rejectionReason:  { type: String },
  submittedAt:      { type: Date, default: Date.now },
  updatedAt:        { type: Date, default: Date.now },
});

const Template: Model<ITemplate> = mongoose.model<ITemplate>('Template', templateSchema);
export default Template;
