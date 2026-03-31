import { Router, Request, Response } from 'express';
import Group from '../models/Group';
import authMiddleware from '../middleware/auth';


const router = Router();

// GET /groups
router.get('/', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  const groups = await Group.find({ user: req.user._id })
    .populate('contacts')
    .sort({ name: 1 });
  res.json({ groups });
});

// POST /groups
router.post('/', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, description, contacts } = req.body as {
      name?:        string;
      description?: string;
      contacts?:    string[];
    };

    if (!name) {
      res.status(400).json({ error: 'Name required' });
      return;
    }

    const group = await Group.create({
      user: req.user._id,
      name,
      description,
      contacts: contacts ?? [],
    });

    res.json({ group });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /groups/:id
router.put('/:id', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    const group = await Group.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      req.body,
      { new: true }
    ).populate('contacts');

    if (!group) {
      res.status(404).json({ error: 'Not found' });
      return;
    }

    res.json({ group });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /groups/:id
router.delete('/:id', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    await Group.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    res.json({ message: 'Group deleted' });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
