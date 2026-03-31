import { Router, Request, Response } from 'express';
import fetch from 'node-fetch';
import User from '../models/User';
import authMiddleware from '../middleware/auth';


const router = Router();

// GET /meta/config
router.get('/config', authMiddleware, (req: Request, res: Response): void => {
  res.json({ meta: req.user.meta });
});

// PUT /meta/config
router.put('/config', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    const { accessToken, phoneNumberId, wabaId } = req.body as {
      accessToken?:   string;
      phoneNumberId?: string;
      wabaId?:        string;
    };

    const user = await User.findById(req.user._id);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    if (accessToken   !== undefined) user.meta.accessToken   = accessToken;
    if (phoneNumberId !== undefined) user.meta.phoneNumberId = phoneNumberId;
    if (wabaId        !== undefined) user.meta.wabaId        = wabaId;

    user.meta.isConfigured = !!(
      user.meta.accessToken &&
      user.meta.phoneNumberId &&
      user.meta.wabaId
    );

    await user.save();
    res.json({ meta: user.meta, message: 'Meta configuration updated' });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /meta/verify
router.post('/verify', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    const { accessToken, phoneNumberId } = req.body as {
      accessToken?:   string;
      phoneNumberId?: string;
    };

    const resp = await fetch(
      `https://graph.facebook.com/v20.0/${phoneNumberId}?access_token=${accessToken}`
    );
    const data = await resp.json() as { error?: { message: string }; [key: string]: unknown };

    if (data.error) {
      res.status(400).json({ error: data.error.message, valid: false });
      return;
    }

    res.json({ valid: true, phoneData: data });
  } catch {
    res.status(500).json({ error: 'Failed to verify with Meta' });
  }
});

export default router;
