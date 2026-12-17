import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const mocks = vi.hoisted(() => ({ findGroup: vi.fn(), findExpenses: vi.fn(), group: null }));
vi.mock('../src/middleware/authMiddleware.js', () => ({
  requireAuth: (req, res, next) => {
    if (!req.get('x-test-user')) return res.status(401).json({ success: false });
    req.user = { _id: req.get('x-test-user') };
    next();
  },
  createAuthCookie: vi.fn(),
  signAuthToken: vi.fn()
}));
vi.mock('../src/models/Group.js', () => ({ default: { findById: mocks.findGroup } }));
vi.mock('../src/models/Expense.js', () => ({ default: { find: mocks.findExpenses } }));
vi.mock('../src/models/Settlement.js', () => ({
  default: { find: () => ({ session: () => ({ lean: async () => [] }) }) }
}));
vi.mock('../src/services/groupTransaction.js', () => ({
  withGroupTransaction: async (groupId, userId, work) => work(mocks.group, {}),
  withSnapshot: async (work) => work({})
}));

import { createApp } from '../src/app.js';

const groupId = '507f1f77bcf86cd799439010';
const payer = '507f1f77bcf86cd799439011';
const participant = '507f1f77bcf86cd799439012';
const outsider = '507f1f77bcf86cd799439013';

describe('balance API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const group = {
      _id: groupId,
      members: [{ userId: { _id: payer, name: 'Payer' } }, { userId: { _id: participant, name: 'Member' } }]
    };
    mocks.group = group;
    mocks.findGroup.mockReturnValue({
      populate: vi.fn().mockReturnThis(),
      then: (resolve, reject) => Promise.resolve(group).then(resolve, reject)
    });
    mocks.findExpenses.mockReturnValue({
      session: () => ({ lean: vi.fn().mockResolvedValue([{
        paidBy: payer,
        amountPaise: 100,
        participants: [{ userId: payer, amountPaise: 50 }, { userId: participant, amountPaise: 50 }]
      }]) })
    });
  });

  it('returns balances and total from stored expenses for a member', async () => {
    const response = await request(createApp()).get(`/api/groups/${groupId}/balances`).set('x-test-user', payer);
    expect(response.status).toBe(200);
    expect(mocks.findExpenses).toHaveBeenCalledWith({ groupId });
    expect(response.body.data).toEqual({
      calculationScope: 'expenses_and_settlements',
      totalExpensesPaise: 100,
      balances: [
        { userId: payer, name: 'Payer', balancePaise: 50 },
        { userId: participant, name: 'Member', balancePaise: -50 }
      ]
    });
  });

  it('returns suggestions based on the same expense balances', async () => {
    const response = await request(createApp()).get(`/api/groups/${groupId}/suggestions`).set('x-test-user', payer);
    expect(response.status).toBe(200);
    expect(response.body.data.calculationScope).toBe('expenses_and_settlements');
    expect(response.body.data.suggestions).toEqual([{ fromUser: participant, toUser: payer, amountPaise: 50 }]);
  });

  it('rejects unauthenticated, non-member, and invalid group requests', async () => {
    const app = createApp();
    expect((await request(app).get(`/api/groups/${groupId}/balances`)).status).toBe(401);
    expect((await request(app).get(`/api/groups/${groupId}/balances`).set('x-test-user', outsider)).status).toBe(403);
    expect((await request(app).get(`/api/groups/${groupId}/suggestions`).set('x-test-user', outsider)).status).toBe(403);
    expect((await request(app).get('/api/groups/not-an-id/balances').set('x-test-user', payer)).status).toBe(400);
    expect(mocks.findExpenses).not.toHaveBeenCalled();
  });

  it('reports inconsistent stored allocations', async () => {
    mocks.findExpenses.mockReturnValue({
      session: () => ({ lean: vi.fn().mockResolvedValue([{
        paidBy: payer, amountPaise: 100, participants: [{ userId: participant, amountPaise: 99 }]
      }]) })
    });
    const response = await request(createApp()).get(`/api/groups/${groupId}/balances`).set('x-test-user', payer);
    expect(response.status).toBe(422);
    expect(response.body.message).toMatch(/allocations/);
  });
});
