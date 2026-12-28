import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function requireAuth(req, res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: { code: 'AUTH_REQUIRED', message: 'Sign in is required' } });
  try {
    req.auth = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
    return next();
  } catch {
    return res.status(401).json({ error: { code: 'INVALID_SESSION', message: 'Session is invalid or expired' } });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You do not have permission for this action' } });
    }
    return next();
  };
}
