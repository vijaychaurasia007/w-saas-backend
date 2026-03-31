import { Request, Response, NextFunction, RequestHandler } from 'express';
import ApiKey from '../models/ApiKey';
import ApiCallLog from '../models/ApiCallLog';
import User from '../models/User';
import { IApiKeyPermissions } from '../types';

const apiKeyMiddleware = (requiredPermission?: keyof IApiKeyPermissions): RequestHandler => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const start = Date.now();
    const rawKey = req.headers['x-api-key'] as string | undefined;

    if (!rawKey) {
      res.status(401).json({ error: 'API key required' });
      return;
    }

    try {
      const keyHash = ApiKey.verifyKey(rawKey);
      const apiKey = await ApiKey.findOne({ keyHash, isActive: true });

      if (!apiKey) {
        res.status(401).json({ error: 'Invalid or inactive API key' });
        return;
      }

      if (requiredPermission && !apiKey.permissions[requiredPermission]) {
        res.status(403).json({ error: `Missing permission: ${requiredPermission}` });
        return;
      }

      const user = await User.findById(apiKey.user).select('-password');
      if (!user) {
        res.status(401).json({ error: 'User not found' });
        return;
      }

      req.user   = user;
      req.apiKey = apiKey;

      // Update usage stats
      apiKey.lastUsed   = new Date();
      apiKey.callCount += 1;
      await apiKey.save();

      // Log the call after response finishes
      res.on('finish', () => {
        ApiCallLog.create({
          user:        user._id,
          apiKey:      apiKey._id,
          endpoint:    req.originalUrl,
          method:      req.method,
          statusCode:  res.statusCode,
          channel:     'api',
          ipAddress:   req.ip,
          userAgent:   req.headers['user-agent'],
          requestBody: req.body,
          duration:    Date.now() - start,
        }).catch((err: Error) => console.error('ApiCallLog error:', err.message));
      });

      next();
    } catch (err) {
      console.error('API key middleware error:', err);
      res.status(500).json({ error: 'Server error' });
    }
  };
};

export default apiKeyMiddleware;
