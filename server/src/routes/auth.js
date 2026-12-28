import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Business } from '../models/Business.js';
import { Membership } from '../models/Membership.js';

export const authRouter = Router();
authRouter.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: { code: 'AUTH_RATE_LIMIT', message: 'Too many authentication attempts. Try again later.' } } }));

const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128),
  businessName: z.string().trim().min(2).max(160)
});
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128)
});

function issueToken(user, businessId, role) {
  return jwt.sign(
    { sub: user.id, businessId: String(businessId), role },
    env.JWT_ACCESS_SECRET,
    { algorithm: 'HS256', expiresIn: env.JWT_ACCESS_TTL }
  );
}

authRouter.post('/register', async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', details: parsed.error.flatten() } });
    const { name, email, password, businessName } = parsed.data;
    const normalizedEmail = email.toLowerCase();
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ error: { code: 'EMAIL_IN_USE', message: 'An account with this email already exists' } });
    }
    const passwordHash = await User.hashPassword(password);
    const user = await User.create({ name, email: normalizedEmail, passwordHash });
    const business = await Business.create({ name: businessName, createdBy: user._id });
    await Membership.create({ businessId: business._id, userId: user._id, role: 'owner' });
    const token = issueToken(user, business._id, 'owner');
    return res.status(201).json({
      data: {
        accessToken: token,
        user: { id: user.id, name: user.name, email: user.email },
        business: { id: business.id, name: business.name },
        role: 'owner'
      }
    });
  } catch (error) {
    return next(error);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', details: parsed.error.flatten() } });
    const user = await User.findOne({ email: parsed.data.email.toLowerCase() }).select('+passwordHash');
    if (!user || user.status !== 'active' || !(await user.verifyPassword(parsed.data.password))) {
      return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect' } });
    }
    const membership = await Membership.findOne({ userId: user._id, status: 'active' }).populate('businessId', 'name status');
    if (!membership || !membership.businessId || membership.businessId.status !== 'active') {
      return res.status(403).json({ error: { code: 'NO_ACTIVE_WORKSPACE', message: 'No active business workspace is assigned to this account' } });
    }
    const token = issueToken(user, membership.businessId._id, membership.role);
    return res.json({
      data: {
        accessToken: token,
        user: { id: user.id, name: user.name, email: user.email },
        business: { id: membership.businessId.id, name: membership.businessId.name },
        role: membership.role
      }
    });
  } catch (error) {
    return next(error);
  }
});
