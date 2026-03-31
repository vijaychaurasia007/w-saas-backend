import { Router, Request, Response } from 'express';
import MessageLog from '../models/MessageLog';
import ApiCallLog from '../models/ApiCallLog';
import ApiKey from '../models/ApiKey';
import authMiddleware from '../middleware/auth';


const router = Router();

// GET /analytics/overview
router.get('/overview', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user._id;

    const [totalMessages, totalApiCalls, apiKeyCount, recentLogs] = await Promise.all([
      MessageLog.countDocuments({ user: userId }),
      ApiCallLog.countDocuments({ user: userId }),
      ApiKey.countDocuments({ user: userId, isActive: true }),
      MessageLog.find({ user: userId })
        .sort({ sentAt: -1 })
        .limit(10)
        .populate('groupId', 'name')
        .populate('apiKey',  'name keyPrefix'),
    ]);

    const messagesByType = await MessageLog.aggregate([
      { $match: { user: userId } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]);

    const messagesByChannel = await MessageLog.aggregate([
      { $match: { user: userId } },
      { $group: { _id: '$channel', count: { $sum: 1 } } },
    ]);

    const sevenDaysAgo  = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const dailyActivity = await MessageLog.aggregate([
      { $match: { user: userId, sentAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id:   { $dateToString: { format: '%Y-%m-%d', date: '$sentAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.json({
      totalMessages,
      totalApiCalls,
      apiKeyCount,
      messagesByType,
      messagesByChannel,
      dailyActivity,
      recentLogs,
    });
  } catch (err: unknown) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// GET /analytics/api-calls
router.get('/api-calls', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    const { page = '1', limit = '20' } = req.query as { page?: string; limit?: string };

    const total = await ApiCallLog.countDocuments({ user: req.user._id });
    const logs  = await ApiCallLog.find({ user: req.user._id })
      .sort({ calledAt: -1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit))
      .populate('apiKey', 'name keyPrefix');

    res.json({
      logs,
      total,
      page:  Number(page),
      pages: Math.ceil(total / Number(limit)),
    });
  } catch (err: unknown) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
