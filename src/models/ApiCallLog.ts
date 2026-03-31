import mongoose, { Schema, Model } from 'mongoose';
import { IApiCallLog } from '../types';

const apiCallLogSchema = new Schema<IApiCallLog>({
  user:         { type: Schema.Types.ObjectId, ref: 'User', required: true },
  apiKey:       { type: Schema.Types.ObjectId, ref: 'ApiKey' },
  endpoint:     { type: String, required: true },
  method:       { type: String, required: true },
  statusCode:   { type: Number },
  channel:      { type: String, enum: ['dashboard', 'api'], default: 'api' },
  ipAddress:    { type: String },
  userAgent:    { type: String },
  requestBody:  { type: Schema.Types.Mixed },
  responseBody: { type: Schema.Types.Mixed },
  duration:     { type: Number },
  calledAt:     { type: Date, default: Date.now },
});

const ApiCallLog: Model<IApiCallLog> = mongoose.model<IApiCallLog>('ApiCallLog', apiCallLogSchema);
export default ApiCallLog;
