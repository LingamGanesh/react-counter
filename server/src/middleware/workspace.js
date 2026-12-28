import mongoose from 'mongoose';
import { Membership } from '../models/Membership.js';
import { Business } from '../models/Business.js';

export async function requireWorkspace(req, res, next) {
  try {
    const { businessId, sub: userId } = req.auth || {};
    if (!mongoose.isValidObjectId(businessId) || !mongoose.isValidObjectId(userId)) {
      return res.status(401).json({ error: { code: 'INVALID_SESSION', message: 'Session workspace is invalid' } });
    }
    const membership = await Membership.findOne({
      businessId, userId, status: 'active'
    }).select('role').lean();
    if (!membership) {
      return res.status(403).json({ error: { code: 'WORKSPACE_ACCESS_REVOKED', message: 'Your access to this workspace is no longer active' } });
    }
    const business = await Business.findOne({ _id: businessId, status: 'active' }).select('_id').lean();
    if (!business) {
      return res.status(403).json({ error: { code: 'WORKSPACE_INACTIVE', message: 'This business workspace is inactive' } });
    }
    req.auth.role = membership.role;
    return next();
  } catch (error) {
    return next(error);
  }
}
