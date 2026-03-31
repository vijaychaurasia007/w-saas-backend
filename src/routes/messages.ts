import { Router, Request, Response } from 'express';
import Group from '../models/Group';
import MessageLog from '../models/MessageLog';
import ApiCallLog from '../models/ApiCallLog';
import authMiddleware from '../middleware/auth';
import apiKeyMiddleware from '../middleware/apiKeyAuth';
import { sendTextMessage, sendTemplateMessage } from '../utils/whatsapp';
import { IUser, IContact } from '../types';

const router = Router();

// Helper: ensure Meta credentials are present
function requireMeta(user: IUser): string | null {
  if (!user.meta.accessToken || !user.meta.phoneNumberId) {
    return 'Meta configuration incomplete. Please configure your access token and phone number ID.';
  }
  return null;
}

// ─── Dashboard routes (JWT auth) ─────────────────────────────────────────────

// POST /messages/single
router.post('/single', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  const { to, message } = req.body as { to?: string; message?: string };

  if (!to || !message) {
    res.status(400).json({ error: 'to and message required' });
    return;
  }

  const metaErr = requireMeta(req.user);
  if (metaErr) { res.status(400).json({ error: metaErr }); return; }

  try {
    const result = await sendTextMessage(
      req.user.meta.accessToken,
      req.user.meta.phoneNumberId,
      to,
      message
    );

    const log = await MessageLog.create({
      user:         req.user._id,
      type:         'single',
      channel:      'dashboard',
      to:           [to],
      messageBody:  message,
      status:       result.error ? 'failed' : 'sent',
      metaResponse: result,
      errorDetails: result.error?.message,
    });

    await ApiCallLog.create({
      user:        req.user._id,
      endpoint:    '/api/v1/messages/single',
      method:      'POST',
      statusCode:  result.error ? 400 : 200,
      channel:     'dashboard',
      requestBody: { to, message },
    });

    res.json({ success: !result.error, result, log });
  } catch (err: unknown) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// POST /messages/group
router.post('/group', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  const { groupId, message } = req.body as { groupId?: string; message?: string };

  if (!groupId || !message) {
    res.status(400).json({ error: 'groupId and message required' });
    return;
  }

  const metaErr = requireMeta(req.user);
  if (metaErr) { res.status(400).json({ error: metaErr }); return; }

  try {
    const group = await Group.findOne({ _id: groupId, user: req.user._id }).populate<{
      contacts: IContact[];
    }>('contacts');

    if (!group) { res.status(404).json({ error: 'Group not found' }); return; }

    const results: { contact: string; phone: string; result: unknown }[] = [];

    for (const contact of group.contacts as IContact[]) {
      const result = await sendTextMessage(
        req.user.meta.accessToken,
        req.user.meta.phoneNumberId,
        contact.phone,
        message
      );
      results.push({ contact: contact.name, phone: contact.phone, result });
    }

    const failed   = results.filter(r => (r.result as { error?: unknown }).error).length;
    const status   = failed === 0 ? 'sent' : failed === results.length ? 'failed' : 'partial';
    const contacts = group.contacts as IContact[];

    const log = await MessageLog.create({
      user:         req.user._id,
      type:         'group',
      channel:      'dashboard',
      groupId,
      to:           contacts.map(c => c.phone),
      messageBody:  message,
      status,
      metaResponse: results,
    });

    await ApiCallLog.create({
      user:        req.user._id,
      endpoint:    '/api/v1/messages/group',
      method:      'POST',
      statusCode:  200,
      channel:     'dashboard',
      requestBody: { groupId, message },
    });

    res.json({ success: true, results, total: results.length, failed, log });
  } catch (err: unknown) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// POST /messages/template  (single number, defaults to hello_world)
router.post('/template', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  const {
    to,
    templateName = 'hello_world',
    language     = 'en_US',
    components,
  } = req.body as {
    to?:           string;
    templateName?: string;
    language?:     string;
    components?:   unknown[];
  };

  if (!to) { res.status(400).json({ error: 'to is required' }); return; }

  const metaErr = requireMeta(req.user);
  if (metaErr) { res.status(400).json({ error: metaErr }); return; }

  try {
    const result = await sendTemplateMessage(
      req.user.meta.accessToken,
      req.user.meta.phoneNumberId,
      to,
      templateName,
      language,
      components
    );

    await MessageLog.create({
      user:         req.user._id,
      type:         'template',
      channel:      'dashboard',
      to:           [to],
      templateName,
      status:       result.error ? 'failed' : 'sent',
      metaResponse: result,
      errorDetails: result.error?.message,
    });

    await ApiCallLog.create({
      user:        req.user._id,
      endpoint:    '/api/v1/messages/template',
      method:      'POST',
      statusCode:  result.error ? 400 : 200,
      channel:     'dashboard',
      requestBody: { to, templateName },
    });

    res.json({ success: !result.error, result });
  } catch (err: unknown) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// POST /messages/group-template  (template to entire group)
router.post('/group-template', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  const {
    groupId,
    templateName = 'hello_world',
    language     = 'en_US',
    components,
  } = req.body as {
    groupId?:      string;
    templateName?: string;
    language?:     string;
    components?:   unknown[];
  };

  if (!groupId) { res.status(400).json({ error: 'groupId is required' }); return; }

  const metaErr = requireMeta(req.user);
  if (metaErr) { res.status(400).json({ error: metaErr }); return; }

  try {
    const group = await Group.findOne({ _id: groupId, user: req.user._id }).populate<{
      contacts: IContact[];
    }>('contacts');

    if (!group) { res.status(404).json({ error: 'Group not found' }); return; }

    const contacts = group.contacts as IContact[];
    const results: { contact: string; phone: string; success: boolean; result: unknown }[] = [];

    for (const contact of contacts) {
      const result = await sendTemplateMessage(
        req.user.meta.accessToken,
        req.user.meta.phoneNumberId,
        contact.phone,
        templateName,
        language,
        components
      );
      results.push({ contact: contact.name, phone: contact.phone, success: !result.error, result });
    }

    const failed = results.filter(r => !r.success).length;
    const status = failed === 0 ? 'sent' : failed === results.length ? 'failed' : 'partial';

    await MessageLog.create({
      user:         req.user._id,
      type:         'template',
      channel:      'dashboard',
      groupId,
      to:           contacts.map(c => c.phone),
      templateName,
      status,
      metaResponse: results,
    });

    await ApiCallLog.create({
      user:        req.user._id,
      endpoint:    '/api/v1/messages/group-template',
      method:      'POST',
      statusCode:  200,
      channel:     'dashboard',
      requestBody: { groupId, templateName },
    });

    res.json({ success: true, results, total: results.length, failed, templateName, groupName: group.name });
  } catch (err: unknown) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ─── External API routes (API key auth) ──────────────────────────────────────

// POST /messages/api/send
router.post(
  '/api/send',
  apiKeyMiddleware('sendMessage'),
  async (req: Request, res: Response): Promise<void> => {
    const { to, message } = req.body as { to?: string; message?: string };

    if (!to || !message) {
      res.status(400).json({ error: 'to and message required' });
      return;
    }

    const metaErr = requireMeta(req.user);
    if (metaErr) { res.status(400).json({ error: metaErr }); return; }

    try {
      const result = await sendTextMessage(
        req.user.meta.accessToken,
        req.user.meta.phoneNumberId,
        to,
        message
      );

      await MessageLog.create({
        user:         req.user._id,
        apiKey:       req.apiKey._id,
        type:         'api',
        channel:      'api',
        to:           [to],
        messageBody:  message,
        status:       result.error ? 'failed' : 'sent',
        metaResponse: result,
      });

      res.json({ success: !result.error, result });
    } catch (err: unknown) {
      res.status(500).json({ error: (err as Error).message });
    }
  }
);

// POST /messages/api/send-template
router.post(
  '/api/send-template',
  apiKeyMiddleware('sendTemplate'),
  async (req: Request, res: Response): Promise<void> => {
    const { to, templateName, language, components } = req.body as {
      to?:           string;
      templateName?: string;
      language?:     string;
      components?:   unknown[];
    };

    if (!to || !templateName) {
      res.status(400).json({ error: 'to and templateName required' });
      return;
    }

    const metaErr = requireMeta(req.user);
    if (metaErr) { res.status(400).json({ error: metaErr }); return; }

    try {
      const result = await sendTemplateMessage(
        req.user.meta.accessToken,
        req.user.meta.phoneNumberId,
        to,
        templateName,
        language,
        components
      );

      await MessageLog.create({
        user:         req.user._id,
        apiKey:       req.apiKey._id,
        type:         'template',
        channel:      'api',
        to:           [to],
        templateName,
        status:       result.error ? 'failed' : 'sent',
        metaResponse: result,
      });

      res.json({ success: !result.error, result });
    } catch (err: unknown) {
      res.status(500).json({ error: (err as Error).message });
    }
  }
);

// POST /messages/api/send-template-group
router.post(
  '/api/send-template-group',
  apiKeyMiddleware('sendTemplate'),
  async (req: Request, res: Response): Promise<void> => {
    const {
      groupId,
      templateName = 'hello_world',
      language     = 'en_US',
      components,
    } = req.body as {
      groupId?:      string;
      templateName?: string;
      language?:     string;
      components?:   unknown[];
    };

    if (!groupId) { res.status(400).json({ error: 'groupId is required' }); return; }

    const metaErr = requireMeta(req.user);
    if (metaErr) { res.status(400).json({ error: metaErr }); return; }

    try {
      const group = await Group.findOne({ _id: groupId, user: req.user._id }).populate<{
        contacts: IContact[];
      }>('contacts');

      if (!group) { res.status(404).json({ error: 'Group not found' }); return; }

      const contacts = group.contacts as IContact[];
      const results: { contact: string; phone: string; success: boolean; result: unknown }[] = [];

      for (const contact of contacts) {
        const result = await sendTemplateMessage(
          req.user.meta.accessToken,
          req.user.meta.phoneNumberId,
          contact.phone,
          templateName,
          language,
          components
        );
        results.push({ contact: contact.name, phone: contact.phone, success: !result.error, result });
      }

      const failed = results.filter(r => !r.success).length;

      await MessageLog.create({
        user:         req.user._id,
        apiKey:       req.apiKey._id,
        type:         'template',
        channel:      'api',
        groupId,
        to:           contacts.map(c => c.phone),
        templateName,
        status:       failed === 0 ? 'sent' : failed === results.length ? 'failed' : 'partial',
        metaResponse: results,
      });

      res.json({ success: true, results, total: results.length, failed, templateName });
    } catch (err: unknown) {
      res.status(500).json({ error: (err as Error).message });
    }
  }
);

// GET /messages/history
router.get('/history', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  const { page = '1', limit = '20', type, channel } = req.query as {
    page?:    string;
    limit?:   string;
    type?:    string;
    channel?: string;
  };

  const filter: Record<string, unknown> = { user: req.user._id };
  if (type)    filter['type']    = type;
  if (channel) filter['channel'] = channel;

  const total = await MessageLog.countDocuments(filter);
  const logs  = await MessageLog.find(filter)
    .sort({ sentAt: -1 })
    .skip((Number(page) - 1) * Number(limit))
    .limit(Number(limit))
    .populate('groupId', 'name')
    .populate('apiKey',  'name keyPrefix');

  res.json({ logs, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
});

export default router;
