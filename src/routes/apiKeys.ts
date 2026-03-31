import { Router, Request, Response } from 'express';
import ApiKey from '../models/ApiKey';
import authMiddleware from '../middleware/auth';
import { IApiKeyPermissions } from '../types';

const router = Router();

// GET /api-keys
router.get('/', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  const keys = await ApiKey.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ keys });
});

// POST /api-keys
router.post('/', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, permissions } = req.body as {
      name?:        string;
      permissions?: Partial<IApiKeyPermissions>;
    };

    if (!name) {
      res.status(400).json({ error: 'Name required' });
      return;
    }

    const { rawKey, hash, prefix } = ApiKey.generateKey();

    const apiKey = await ApiKey.create({
      user:        req.user._id,
      name,
      keyHash:     hash,
      keyPrefix:   prefix,
      permissions: permissions ?? {},
    });

    // Raw key returned ONLY on creation — never stored in plain text
    res.json({
      apiKey,
      rawKey,
      message: 'Save this key now — it will not be shown again.',
    });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api-keys/:id
router.put('/:id', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, permissions, isActive } = req.body as {
      name?:        string;
      permissions?: Partial<IApiKeyPermissions>;
      isActive?:    boolean;
    };

    const apiKey = await ApiKey.findOne({ _id: req.params.id, user: req.user._id });
    if (!apiKey) {
      res.status(404).json({ error: 'Not found' });
      return;
    }

    if (name)                        apiKey.name        = name;
    if (permissions)                 apiKey.permissions = { ...apiKey.permissions, ...permissions };
    if (typeof isActive === 'boolean') apiKey.isActive  = isActive;

    await apiKey.save();
    res.json({ apiKey });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api-keys/:id
router.delete('/:id', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    await ApiKey.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    res.json({ message: 'API key revoked' });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
