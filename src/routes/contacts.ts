import { Router, Request, Response } from 'express';
import Contact from '../models/Contact';
import authMiddleware from '../middleware/auth';


const router = Router();

// GET /contacts
router.get('/', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  const contacts = await Contact.find({ user: req.user._id }).sort({ name: 1 });
  res.json({ contacts });
});

// POST /contacts
router.post('/', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, phone, email, tags, notes } = req.body as {
      name?:   string;
      phone?:  string;
      email?:  string;
      tags?:   string[];
      notes?:  string;
    };

    if (!name || !phone) {
      res.status(400).json({ error: 'Name and phone required' });
      return;
    }

    const contact = await Contact.create({
      user: req.user._id,
      name,
      phone,
      email,
      tags,
      notes,
    });

    res.json({ contact });
  } catch (err: unknown) {
    if ((err as { code?: number }).code === 11000) {
      res.status(400).json({ error: 'Phone already exists' });
      return;
    }
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /contacts/:id
router.put('/:id', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    const contact = await Contact.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      req.body,
      { new: true }
    );
    if (!contact) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.json({ contact });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /contacts/:id
router.delete('/:id', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    await Contact.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    res.json({ message: 'Contact deleted' });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
