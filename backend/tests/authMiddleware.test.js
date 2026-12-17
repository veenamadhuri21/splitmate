import { describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import {
  signAuthToken
} from '../src/middleware/authMiddleware.js';

describe('Authentication token utilities', () => {
  it('creates a seven-day token for a user id', () => {
    process.env.JWT_SECRET = 'test-secret-value-at-least-32-characters';
    const token = signAuthToken('507f1f77bcf86cd799439011');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    expect(decoded.sub).toBe('507f1f77bcf86cd799439011');
  });

  it('rejects token creation without a JWT secret', () => {
    delete process.env.JWT_SECRET;
    expect(() => signAuthToken('507f1f77bcf86cd799439011')).toThrow(
      'JWT_SECRET is required'
    );
  });
});
