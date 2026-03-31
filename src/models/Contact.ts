import mongoose, { Schema, Model } from 'mongoose';
import { IContact } from '../types';

const contactSchema = new Schema<IContact>({
  user:      { type: Schema.Types.ObjectId, ref: 'User', required: true },
  name:      { type: String, required: true, trim: true },
  phone:     { type: String, required: true, trim: true },
  email:     { type: String, trim: true },
  tags:      [{ type: String }],
  notes:     { type: String },
  createdAt: { type: Date, default: Date.now },
});

contactSchema.index({ user: 1, phone: 1 }, { unique: true });

const Contact: Model<IContact> = mongoose.model<IContact>('Contact', contactSchema);
export default Contact;
