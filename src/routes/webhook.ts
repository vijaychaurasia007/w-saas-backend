import { Router, Request, Response } from 'express';
import User from '../models/User';
import WebhookEvent from '../models/WebhookEvent';
import authMiddleware from '../middleware/auth';

import { Types } from 'mongoose';

const router = Router();

// ─── Meta message payload shapes ─────────────────────────────────────────────

interface MetaContact {
  wa_id:   string;
  profile: { name?: string };
}

interface MetaMessage {
  id:          string;
  from:        string;
  type:        string;
  timestamp:   string;
  text?:       { body: string };
  image?:      { caption?: string };
  document?:   { filename?: string };
  video?:      { caption?: string };
  location?:   { latitude: number; longitude: number };
  interactive?: {
    button_reply?: { title: string };
    list_reply?:   { title: string };
  };
}

interface MetaStatus {
  id:           string;
  recipient_id: string;
  status:       string;
  timestamp:    string;
}

interface MetaValue {
  metadata?:  { phone_number_id?: string };
  messages?:  MetaMessage[];
  statuses?:  MetaStatus[];
  contacts?:  MetaContact[];
}

interface MetaChange {
  field: string;
  value: MetaValue;
}

interface MetaEntry {
  changes: MetaChange[];
}

interface MetaWebhookBody {
  object: string;
  entry:  MetaEntry[];
}

// ─── GET /webhook — Meta verification challenge ───────────────────────────────

router.get('/', (req: Request, res: Response): void => {
  const mode      = req.query['hub.mode']      as string | undefined;
  const token     = req.query['hub.verify_token'] as string | undefined;
  const challenge = req.query['hub.challenge']  as string | undefined;

  if (mode === 'subscribe' && token === process.env.WEBHOOK_VERIFY_TOKEN) {
    console.log('✅ Webhook verified by Meta');
    res.status(200).send(challenge);
    return;
  }

  console.warn('❌ Webhook verification failed');
  res.status(403).send('Forbidden');
});

// ─── POST /webhook — Receive events from Meta ─────────────────────────────────

router.post('/', async (req: Request, res: Response): Promise<void> => {
  res.status(200).send('EVENT_RECEIVED'); // always ACK first

  const body = req.body as MetaWebhookBody;
  if (body.object !== 'whatsapp_business_account') return;

  try {
    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        if (change.field !== 'messages') continue;

        const value         = change.value;
        const phoneNumberId = value?.metadata?.phone_number_id;

        let userId: Types.ObjectId | null = null;
        if (phoneNumberId) {
          const u = await User.findOne({ 'meta.phoneNumberId': phoneNumberId }).select('_id');
          if (u) userId = u._id;
        }

        // ── Incoming messages ──
        for (const msg of value.messages ?? []) {
          const contact  = value.contacts?.find(c => c.wa_id === msg.from);
          const fromName = contact?.profile?.name ?? null;

          let messageBody: string;
          switch (msg.type) {
            case 'text':        messageBody = msg.text?.body ?? '[Text]';                              break;
            case 'image':       messageBody = msg.image?.caption ?? '[Image]';                         break;
            case 'document':    messageBody = `[Document: ${msg.document?.filename ?? 'file'}]`;       break;
            case 'audio':       messageBody = '[Audio]';                                               break;
            case 'video':       messageBody = msg.video?.caption ?? '[Video]';                         break;
            case 'sticker':     messageBody = '[Sticker]';                                             break;
            case 'location':    messageBody = `[Location: ${msg.location?.latitude}, ${msg.location?.longitude}]`; break;
            case 'interactive': messageBody = msg.interactive?.button_reply?.title
                                           ?? msg.interactive?.list_reply?.title
                                           ?? '[Interactive]';                                          break;
            default:            messageBody = `[${msg.type}]`;
          }

          try {
            await WebhookEvent.create({
              user:        userId,
              eventType:   'message',
              from:        msg.from,
              fromName,
              messageId:   msg.id,
              messageType: msg.type,
              messageBody,
              timestamp:   msg.timestamp
                ? new Date(parseInt(msg.timestamp, 10) * 1000)
                : new Date(),
              rawPayload:  { entry, change, msg, contact },
            });
            console.log(`📩 Message from ${msg.from}: ${messageBody}`);
          } catch (e: unknown) {
            const mongoErr = e as { code?: number; message?: string };
            if (mongoErr.code !== 11000) {
              console.error('Webhook save error:', mongoErr.message);
            } else {
              console.log(`⚠️  Duplicate skipped: ${msg.id}`);
            }
          }
        }

        // ── Status updates ──
        for (const status of value.statuses ?? []) {
          try {
            await WebhookEvent.create({
              user:        userId,
              eventType:   'status_update',
              from:        status.recipient_id,
              statusFor:   status.id,
              statusValue: status.status,
              timestamp:   status.timestamp
                ? new Date(parseInt(status.timestamp, 10) * 1000)
                : new Date(),
              rawPayload:  { entry, change, status },
            });
            console.log(`📬 Status: ${status.id} → ${status.status}`);
          } catch (e: unknown) {
            console.error('Status save error:', (e as Error).message);
          }
        }
      }
    }
  } catch (err: unknown) {
    console.error('Webhook processing error:', (err as Error).message);
  }
});

// ─── GET /webhook/events — paginated event log ────────────────────────────────

router.get('/events', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    const { page = '1', limit = '30', type, from } = req.query as {
      page?:  string;
      limit?: string;
      type?:  string;
      from?:  string;
    };

    const filter: Record<string, unknown> = { user: req.user._id };
    if (type) filter['eventType'] = type;
    if (from) filter['from']      = { $regex: from, $options: 'i' };

    const total  = await WebhookEvent.countDocuments(filter);
    const events = await WebhookEvent.find(filter)
      .sort({ receivedAt: -1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));

    res.json({ events, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (err: unknown) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ─── GET /webhook/events/conversations — grouped by sender ───────────────────

router.get(
  '/events/conversations',
  authMiddleware,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const convos = await WebhookEvent.aggregate([
        { $match: { user: req.user._id, eventType: 'message' } },
        { $sort:  { receivedAt: -1 } },
        {
          $group: {
            _id:           '$from',
            fromName:      { $first: '$fromName' },
            lastMessage:   { $first: '$messageBody' },
            lastMessageAt: { $first: '$receivedAt' },
            messageCount:  { $sum: 1 },
          },
        },
        { $sort:  { lastMessageAt: -1 } },
        { $limit: 50 },
      ]);

      res.json({ conversations: convos });
    } catch (err: unknown) {
      res.status(500).json({ error: (err as Error).message });
    }
  }
);

export default router;
