import mongoose, { Schema, Model } from 'mongoose';
import { IMessageLog } from '../types';

const messageLogSchema = new Schema<IMessageLog>({
  user:         { type: Schema.Types.ObjectId, ref: 'User', required: true },
  type:         { type: String, enum: ['single', 'group', 'template', 'api'], required: true },
  channel:      { type: String, enum: ['dashboard', 'api'], default: 'dashboard' },
  apiKey:       { type: Schema.Types.ObjectId, ref: 'ApiKey' },
  to:           [{ type: String }],
  groupId:      { type: Schema.Types.ObjectId, ref: 'Group' },
  templateName: { type: String },
  messageBody:  { type: String },
  status:       { type: String, enum: ['sent', 'failed', 'partial'], default: 'sent' },
  metaResponse: { type: Schema.Types.Mixed },
  errorDetails: { type: String },
  sentAt:       { type: Date, default: Date.now },
});

const MessageLog: Model<IMessageLog> = mongoose.model<IMessageLog>('MessageLog', messageLogSchema);
export default MessageLog;
