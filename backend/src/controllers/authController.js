import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { createAuthCookie, signAuthToken } from '../middleware/authMiddleware.js';
import { normalizeEmail, validateRegistrationInput } from '../utils/validators.js';

function publicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email
  };
}

export async function register(req, res, next) {
  try {
    const input = validateRegistrationInput(req.body || {});
    const existingUser = await User.findOne({ email: input.email });
    if (existingUser) {
      throw Object.assign(new Error('An account with this email already exists'), {
        statusCode: 409
      });
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await User.create({
      name: input.name,
      email: input.email,
      passwordHash
    });
    const token = signAuthToken(user._id);

    res.cookie('token', token, createAuthCookie(token));
    res.status(201).json({
      success: true,
      data: publicUser(user)
    });
  } catch (error) {
    if (error.code === 11000) {
      error.statusCode = 409;
      error.message = 'An account with this email already exists';
    }
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;

    if (!email || typeof password !== 'string') {
      throw Object.assign(new Error('Email and password are required'), { statusCode: 400 });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      throw Object.assign(new Error('Invalid email or password'), { statusCode: 401 });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw Object.assign(new Error('Invalid email or password'), { statusCode: 401 });
    }

    const token = signAuthToken(user._id);
    res.cookie('token', token, createAuthCookie(token));
    res.status(200).json({
      success: true,
      data: publicUser(user)
    });
  } catch (error) {
    next(error);
  }
}

export function logout(req, res) {
  res.clearCookie('token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/'
  });
  res.status(200).json({
    success: true,
    message: 'Logged out successfully'
  });
}

export function getCurrentUser(req, res) {
  res.status(200).json({
    success: true,
    data: publicUser(req.user)
  });
}
