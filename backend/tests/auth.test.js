import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { validateRegistrationInput } from '../src/utils/validators.js';

describe('Authentication foundation', () => {
  it('rejects an incomplete registration request', async () => {
    const response = await request(createApp())
      .post('/api/auth/register')
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it('rejects an incomplete login request', async () => {
    const response = await request(createApp())
      .post('/api/auth/login')
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it('logs out without exposing an authentication cookie', async () => {
    const response = await request(createApp()).post('/api/auth/logout');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.headers['set-cookie'][0]).toContain('token=');
  });

  it('requires authentication for the current-user endpoint', async () => {
    const response = await request(createApp()).get('/api/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it('normalizes valid registration fields', () => {
    expect(
      validateRegistrationInput({
        name: '  Test User ',
        email: ' TEST@Example.com ',
        password: 'securepass'
      })
    ).toEqual({
      name: 'Test User',
      email: 'test@example.com',
      password: 'securepass'
    });
  });
});
