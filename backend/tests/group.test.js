import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  validateEmail,
  validateGroupInput,
  validateGroupUpdate
} from '../src/utils/groupValidators.js';

describe('Group validation', () => {
  it('accepts a valid group and normalizes its fields', () => {
    expect(
      validateGroupInput({
        name: '  Weekend Trip ',
        description: '  Travel expenses  '
      })
    ).toEqual({
      name: 'Weekend Trip',
      description: 'Travel expenses'
    });
  });

  it('rejects an empty group name', () => {
    expect(() => validateGroupInput({ name: '  ' })).toThrow(
      'Group name is required'
    );
  });

  it('supports partial group updates', () => {
    expect(validateGroupUpdate({ description: ' Updated description ' })).toEqual({
      description: 'Updated description'
    });
  });

  it('rejects group updates with no supported fields', () => {
    expect(() => validateGroupUpdate({})).toThrow(
      'At least one of name or description is required'
    );
  });

  it('normalizes valid member emails', () => {
    expect(validateEmail(' MEMBER@Example.com ')).toBe('member@example.com');
  });

  it('rejects invalid member emails', () => {
    expect(() => validateEmail('not-an-email')).toThrow(
      'A valid email is required'
    );
  });

  it('rejects unauthenticated group access', async () => {
    const createResponse = await request(createApp())
      .post('/api/groups')
      .send({ name: 'Test Group' });
    expect(createResponse.status).toBe(401);

    const detailsResponse = await request(createApp()).get(
      '/api/groups/507f1f77bcf86cd799439011'
    );
    expect(detailsResponse.status).toBe(401);
  });

  it('rejects unauthenticated user lookup', async () => {
    const response = await request(createApp())
      .get('/api/users/search')
      .query({ email: 'member@example.com' });

    expect(response.status).toBe(401);
  });
});
