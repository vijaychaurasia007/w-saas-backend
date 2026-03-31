import 'dotenv/config';
import express from 'express';
import cors    from 'cors';
import mongoose from 'mongoose';

// Pre-load all models so indexes are created on startup
import './models/User';
import './models/ApiKey';
import './models/Contact';
import './models/Group';
import './models/Template';
import './models/MessageLog';
import './models/ApiCallLog';
import './models/WebhookEvent';

import authRoutes      from './routes/auth';
import metaRoutes      from './routes/meta';
import apiKeyRoutes    from './routes/apiKeys';
import contactRoutes   from './routes/contacts';
import groupRoutes     from './routes/groups';
import messageRoutes   from './routes/messages';
import templateRoutes  from './routes/templates';
import analyticsRoutes from './routes/analytics';
import webhookRoutes   from './routes/webhook';

const app = express();

app.use(cors({ origin: '*', credentials: true }));
app.use(express.json());

app.use('/api/v1/auth',      authRoutes);
app.use('/api/v1/meta',      metaRoutes);
app.use('/api/v1/api-keys',  apiKeyRoutes);
app.use('/api/v1/contacts',  contactRoutes);
app.use('/api/v1/groups',    groupRoutes);
app.use('/api/v1/messages',  messageRoutes);
app.use('/api/v1/templates', templateRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/webhook',   webhookRoutes);

app.get('/api/v1/health', (_req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT ?? 5050;
const URI  = process.env.MONGODB_URI as string;

mongoose
  .connect(URI)
  .then(() => {
    console.log('✅ MongoDB connected');
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  })
  .catch((err: Error) => {
    console.error('❌ MongoDB connection error:', err.message);
    process.exit(1);
  });
