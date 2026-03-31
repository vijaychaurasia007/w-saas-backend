import mongoose, { Schema, Model } from 'mongoose';
import crypto from 'crypto';
import { IApiKey, IApiKeyModel } from '../types';

// Combine document interface with static methods
type ApiKeyModel = Model<IApiKey> & IApiKeyModel;

const apiKeySchema = new Schema<IApiKey>({
  user:      { type: Schema.Types.ObjectId, ref: 'User', required: true },
  name:      { type: String, required: true },
  keyHash:   { type: String, required: true },
  keyPrefix: { type: String, required: true },
  permissions: {
    sendMessage:     { type: Boolean, default: true },
    sendTemplate:    { type: Boolean, default: true },
    manageContacts:  { type: Boolean, default: false },
    manageGroups:    { type: Boolean, default: false },
    viewAnalytics:   { type: Boolean, default: false },
    manageTemplates: { type: Boolean, default: false },
  },
  isActive:  { type: Boolean, default: true },
  lastUsed:  { type: Date },
  callCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
});

// Static: generate a new raw API key + its SHA-256 hash
apiKeySchema.statics.generateKey = function (): { rawKey: string; hash: string; prefix: string } {
  const rawKey = 'wsa_' + crypto.randomBytes(32).toString('hex');
  const hash   = crypto.createHash('sha256').update(rawKey).digest('hex');
  const prefix = rawKey.substring(0, 12);
  return { rawKey, hash, prefix };
};

// Static: hash an incoming key for lookup
apiKeySchema.statics.verifyKey = function (rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
};

const ApiKey = mongoose.model<IApiKey, ApiKeyModel>('ApiKey', apiKeySchema);
export default ApiKey;
