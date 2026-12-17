import rateLimit from 'express-rate-limit';
import User from '../models/User.js';
import { validateEmail } from '../utils/groupValidators.js';

export const userSearchLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many user search requests'
  }
});

export async function searchUser(req, res, next) {
  try {
    if (!req.query.email) {
      throw Object.assign(new Error('Email query parameter is required'), {
        statusCode: 400
      });
    }

    const email = validateEmail(req.query.email);
    const user = await User.findOne({ email }).select('_id name email');

    res.status(200).json({
      success: true,
      data: user
        ? {
            id: String(user._id),
            name: user.name,
            email: user.email
          }
        : null
    });
  } catch (error) {
    next(error);
  }
}
