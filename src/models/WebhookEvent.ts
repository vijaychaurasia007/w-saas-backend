import mongoose, { Schema, Model } from 'mongoose';
import { IWebhookEvent } from '../types';

const webhookEventSchema = new Schema<IWebhookEvent>({
  user:         { type: Schema.Types.ObjectId, ref: 'User', default: null },
  eventType:    { type: String, enum: ['message', 'status_update', 'unknown'], default: 'unknown' },
  from:         { type: String },
  fromName:     { type: String },
  messageId:    { type: String },
  messageType:  { type: String },
  messageBody:  { type: String },
  timestamp:    { type: Date },
  statusFor:    { type: String },
  statusValue:  { type: String },
  rawPayload:   { type: Schema.Types.Mixed, required: true },
  receivedAt:   { type: Date, default: Date.now },
});

webhookEventSchema.index({ user: 1, from: 1, receivedAt: -1 });
webhookEventSchema.index({ messageId: 1 }, { unique: true, sparse: true });

const WebhookEvent: Model<IWebhookEvent> = mongoose.model<IWebhookEvent>('WebhookEvent', webhookEventSchema);
export default WebhookEvent;
