import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export function createAuthCookie(token) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/'
  };
}

export function signAuthToken(userId) {
  if (!process.env.JWT_SECRET) {
    throw Object.assign(new Error('JWT_SECRET is required'), { statusCode: 500 });
  }

  return jwt.sign({ sub: String(userId) }, process.env.JWT_SECRET, {
    expiresIn: '7d'
  });
}

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.token;
    if (!token) {
      throw Object.assign(new Error('Authentication required'), { statusCode: 401 });
    }

    if (!process.env.JWT_SECRET) {
      throw Object.assign(new Error('JWT_SECRET is required'), { statusCode: 500 });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.sub).select('-passwordHash');
    if (!user) {
      throw Object.assign(new Error('Authentication required'), { statusCode: 401 });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      error.statusCode = 401;
      error.message = 'Authentication required';
    }
    next(error);
  }
}
