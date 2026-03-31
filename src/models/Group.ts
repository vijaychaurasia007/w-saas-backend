import mongoose, { Schema, Model } from 'mongoose';
import { IGroup } from '../types';

const groupSchema = new Schema<IGroup>({
  user:        { type: Schema.Types.ObjectId, ref: 'User', required: true },
  name:        { type: String, required: true, trim: true },
  description: { type: String },
  contacts:    [{ type: Schema.Types.ObjectId, ref: 'Contact' }],
  createdAt:   { type: Date, default: Date.now },
});

const Group: Model<IGroup> = mongoose.model<IGroup>('Group', groupSchema);
export default Group;
