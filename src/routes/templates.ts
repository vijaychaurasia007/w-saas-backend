import { Router, Request, Response } from 'express';
import fetch from 'node-fetch';
import Template from '../models/Template';
import authMiddleware from '../middleware/auth';
import { TemplateCategory, MetaTemplateResponse } from '../types';

const GRAPH_URL = 'https://graph.facebook.com/v20.0';

const router = Router();

// GET /templates
router.get('/', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  const templates = await Template.find({ user: req.user._id }).sort({ submittedAt: -1 });
  res.json({ templates });
});

// POST /templates  — save locally + submit to Meta
router.post('/', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, language, category, components } = req.body as {
      name?:       string;
      language?:   string;
      category?:   TemplateCategory;
      components?: Record<string, unknown>[];
    };

    if (!name || !category || !components) {
      res.status(400).json({ error: 'name, category, components required' });
      return;
    }

    const { accessToken, wabaId } = req.user.meta;
    if (!accessToken || !wabaId) {
      res.status(400).json({ error: 'Meta access token and WABA ID required' });
      return;
    }

    let metaTemplateId: string | null = null;
    let status                        = 'PENDING';
    let metaError: string | null      = null;

    try {
      const resp = await fetch(`${GRAPH_URL}/${wabaId}/message_templates`, {
        method:  'POST',
        headers: {
          Authorization:  `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, language, category, components }),
      });

      const data = await resp.json() as MetaTemplateResponse;

      if (data.id) {
        metaTemplateId = data.id;
        status         = data.status ?? 'PENDING';
      } else {
        metaError = data.error?.message ?? 'Unknown error from Meta';
      }
    } catch (e: unknown) {
      metaError = (e as Error).message;
    }

    const template = await Template.create({
      user:             req.user._id,
      name,
      language:         language ?? 'en_US',
      category,
      components,
      status,
      metaTemplateId,
      rejectionReason:  metaError ?? undefined,
    });

    res.json({ template, metaError });
  } catch (err: unknown) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// POST /templates/sync — pull latest statuses from Meta
router.post('/sync', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    const { accessToken, wabaId } = req.user.meta;

    if (!accessToken || !wabaId) {
      res.status(400).json({ error: 'Meta config required' });
      return;
    }

    const resp = await fetch(
      `${GRAPH_URL}/${wabaId}/message_templates?access_token=${accessToken}`
    );
    const data = await resp.json() as {
      data?: { id: string; status: string }[];
      error?: { message: string };
    };

    if (data.error) {
      res.status(400).json({ error: data.error.message });
      return;
    }

    const updates = [];
    for (const mt of data.data ?? []) {
      const updated = await Template.findOneAndUpdate(
        { user: req.user._id, metaTemplateId: mt.id },
        { status: mt.status, updatedAt: new Date() },
        { new: true }
      );
      if (updated) updates.push(updated);
    }

    res.json({ synced: updates.length, templates: updates });
  } catch (err: unknown) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// DELETE /templates/:id
router.delete('/:id', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    const template = await Template.findOneAndDelete({
      _id:  req.params.id,
      user: req.user._id,
    });

    if (!template) {
      res.status(404).json({ error: 'Not found' });
      return;
    }

    // Best-effort delete from Meta
    const { accessToken, wabaId } = req.user.meta;
    if (template.metaTemplateId && accessToken && wabaId) {
      fetch(
        `${GRAPH_URL}/${wabaId}/message_templates?hsm_id=${template.metaTemplateId}&name=${template.name}`,
        { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } }
      ).catch(() => { /* ignore */ });
    }

    res.json({ message: 'Template deleted' });
  } catch (err: unknown) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
