import { Request } from 'express';
import { Document, Types } from 'mongoose';

// ─── Meta Config ────────────────────────────────────────────────────────────

export interface IMetaConfig {
  accessToken: string;
  phoneNumberId: string;
  wabaId: string;
  isConfigured: boolean;
}

// ─── User ────────────────────────────────────────────────────────────────────

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  password: string;
  role: 'user';
  meta: IMetaConfig;
  createdAt: Date;
  comparePassword(candidate: string): Promise<boolean>;
}

// ─── API Key ─────────────────────────────────────────────────────────────────

export interface IApiKeyPermissions {
  sendMessage: boolean;
  sendTemplate: boolean;
  manageContacts: boolean;
  manageGroups: boolean;
  viewAnalytics: boolean;
  manageTemplates: boolean;
}

export interface IApiKey extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  name: string;
  keyHash: string;
  keyPrefix: string;
  permissions: IApiKeyPermissions;
  isActive: boolean;
  lastUsed?: Date;
  callCount: number;
  createdAt: Date;
}

export interface IApiKeyModel {
  generateKey(): { rawKey: string; hash: string; prefix: string };
  verifyKey(rawKey: string): string;
}

// ─── Contact ─────────────────────────────────────────────────────────────────

export interface IContact extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  name: string;
  phone: string;
  email?: string;
  tags?: string[];
  notes?: string;
  createdAt: Date;
}

// ─── Group ───────────────────────────────────────────────────────────────────

export interface IGroup extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  name: string;
  description?: string;
  contacts: Types.ObjectId[] | IContact[];
  createdAt: Date;
}

// ─── Template ────────────────────────────────────────────────────────────────

export type TemplateCategory = 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';
export type TemplateStatus   = 'PENDING' | 'APPROVED' | 'REJECTED' | 'DISABLED';

export interface ITemplate extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  name: string;
  language: string;
  category: TemplateCategory;
  components: Record<string, unknown>[];
  status: TemplateStatus;
  metaTemplateId?: string;
  rejectionReason?: string;
  submittedAt: Date;
  updatedAt: Date;
}

// ─── Message Log ─────────────────────────────────────────────────────────────

export type MessageType    = 'single' | 'group' | 'template' | 'api';
export type ChannelType    = 'dashboard' | 'api';
export type MessageStatus  = 'sent' | 'failed' | 'partial';

export interface IMessageLog extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  type: MessageType;
  channel: ChannelType;
  apiKey?: Types.ObjectId;
  to: string[];
  groupId?: Types.ObjectId;
  templateName?: string;
  messageBody?: string;
  status: MessageStatus;
  metaResponse?: unknown;
  errorDetails?: string;
  sentAt: Date;
}

// ─── API Call Log ─────────────────────────────────────────────────────────────

export interface IApiCallLog extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  apiKey?: Types.ObjectId;
  endpoint: string;
  method: string;
  statusCode?: number;
  channel: ChannelType;
  ipAddress?: string;
  userAgent?: string;
  requestBody?: unknown;
  responseBody?: unknown;
  duration?: number;
  calledAt: Date;
}

// ─── Webhook Event ────────────────────────────────────────────────────────────

export type WebhookEventType = 'message' | 'status_update' | 'unknown';

export interface IWebhookEvent extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId | null;
  eventType: WebhookEventType;
  from?: string;
  fromName?: string;
  messageId?: string;
  messageType?: string;
  messageBody?: string;
  timestamp?: Date;
  statusFor?: string;
  statusValue?: string;
  rawPayload: unknown;
  receivedAt: Date;
}

// ─── Express Request Extensions ───────────────────────────────────────────────
// We use intersection types so handlers can be cast to RequestHandler without
// TypeScript complaining about missing properties on the base Request type.

export type AuthRequest    = Request & { user: IUser };
export type ApiKeyRequest  = Request & { user: IUser; apiKey: IApiKey };

// ─── WhatsApp API responses ───────────────────────────────────────────────────

export interface MetaMessageResponse {
  messaging_product?: string;
  contacts?: { input: string; wa_id: string }[];
  messages?: { id: string }[];
  error?: {
    message: string;
    type: string;
    code: number;
    fbtrace_id: string;
  };
}

export interface MetaTemplateResponse {
  id?: string;
  status?: string;
  error?: {
    message: string;
    type: string;
    code: number;
  };
}

// ─── JWT Payload ──────────────────────────────────────────────────────────────

export interface JwtPayload {
  id: string;
}
