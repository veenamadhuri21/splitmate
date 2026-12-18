import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const mocks = vi.hoisted(() => ({
  findGroup: vi.fn(),
  findExpense: vi.fn(),
  findExpenses: vi.fn(),
  createExpense: vi.fn(),
  findEditable: vi.fn(),
  hasSettlement: vi.fn()
}));

vi.mock('../src/middleware/authMiddleware.js', () => ({
  requireAuth: (req, res, next) => {
    if (!req.get('x-test-user')) return res.status(401).json({ success: false });
    req.user = { _id: req.get('x-test-user') };
    next();
  },
  createAuthCookie: vi.fn(),
  signAuthToken: vi.fn()
}));
vi.mock('../src/models/Group.js', () => ({
  default: { findById: mocks.findGroup }
}));
vi.mock('../src/models/Expense.js', () => ({
  default: Object.assign(class {
    constructor(data) { Object.assign(this, data); this._id = '507f1f77bcf86cd799439013'; }
    async save() { mocks.createExpense({ title: this.title, description: this.description, amountPaise: this.amountPaise, paidBy: this.paidBy, participants: this.participants, splitType: this.splitType, expenseDate: this.expenseDate, groupId: this.groupId, createdBy: this.createdBy }); }
    $session() {}
    async populate() {}
  }, { findById: mocks.findExpense, find: mocks.findExpenses, findOne: mocks.findEditable })
}));
vi.mock('../src/models/Settlement.js', () => ({
  default: { exists: mocks.hasSettlement }
}));
vi.mock('../src/services/groupTransaction.js', () => ({
  withGroupTransaction: async (groupId, userId, work) => work({
    _id: groupId, members: [{ userId: { _id: '507f1f77bcf86cd799439011' } }]
  }, {}),
  withSnapshot: async (work) => work({})
}));
vi.mock('../src/services/balanceService.js', () => ({
  getCurrentBalances: vi.fn().mockResolvedValue({ balances: [] }),
  calculateBalances: vi.fn()
}));

import { createApp } from '../src/app.js';

const groupId = '507f1f77bcf86cd799439010';
const ownerId = '507f1f77bcf86cd799439011';
const otherId = '507f1f77bcf86cd799439012';
const expenseId = '507f1f77bcf86cd799439013';
const input = {
  title: 'Lunch', amountPaise: 100, paidBy: ownerId,
  participants: [{ userId: ownerId }], splitType: 'equal', expenseDate: '2026-12-17'
};

function groupQuery(group) {
  return { populate: vi.fn().mockReturnThis(), then: (resolve, reject) => Promise.resolve(group).then(resolve, reject) };
}

describe('expense API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findGroup.mockReturnValue(groupQuery({ _id: groupId, members: [{ userId: { _id: ownerId } }] }));
    mocks.findExpense.mockResolvedValue({
      _id: expenseId, groupId, title: 'Lunch', createdBy: ownerId,
      populate: vi.fn().mockResolvedValue(undefined)
    });
    mocks.findEditable.mockReturnValue({ session: vi.fn().mockResolvedValue({ _id: expenseId, createdBy: ownerId }) });
    mocks.hasSettlement.mockReturnValue({ session: vi.fn().mockResolvedValue(true) });
  });

  it('creates an expense with server-calculated allocations', async () => {
    const response = await request(createApp()).post(`/api/groups/${groupId}/expenses`)
      .set('x-test-user', ownerId).send(input);
    expect(response.status).toBe(201);
    expect(mocks.createExpense).toHaveBeenCalledWith(expect.objectContaining({
      groupId, createdBy: ownerId, participants: [{ userId: ownerId, amountPaise: 100 }]
    }));
  });

  it('lists group expenses and gets an authorized expense', async () => {
    mocks.findExpenses.mockReturnValue({
      populate: vi.fn().mockReturnThis(),
      sort: vi.fn().mockResolvedValue([{ title: 'Lunch' }])
    });
    const list = await request(createApp()).get(`/api/groups/${groupId}/expenses`).set('x-test-user', ownerId);
    expect(list.status).toBe(200);
    expect(mocks.findExpenses).toHaveBeenCalledWith({ groupId });
    const details = await request(createApp()).get(`/api/expenses/${expenseId}`).set('x-test-user', ownerId);
    expect(details.status).toBe(200);
    expect(details.body.data.title).toBe('Lunch');
  });

  it('rejects update and deletion after a settlement', async () => {
    const app = createApp();
    expect((await request(app).patch(`/api/expenses/${expenseId}`).set('x-test-user', ownerId).send(input)).status).toBe(409);
    expect((await request(app).delete(`/api/expenses/${expenseId}`).set('x-test-user', ownerId)).status).toBe(409);
  });

  it('rejects unauthenticated and non-member requests including expense IDs', async () => {
    const app = createApp();
    expect((await request(app).get(`/api/groups/${groupId}/expenses`)).status).toBe(401);
    expect((await request(app).post(`/api/groups/${groupId}/expenses`).set('x-test-user', otherId).send(input)).status).toBe(403);
    expect((await request(app).get(`/api/expenses/${expenseId}`).set('x-test-user', otherId)).status).toBe(403);
    expect((await request(app).patch(`/api/expenses/${expenseId}`).set('x-test-user', otherId).send(input)).status).toBe(403);
    expect((await request(app).delete(`/api/expenses/${expenseId}`).set('x-test-user', otherId)).status).toBe(403);
  });

  it('previews allocations without saving and rejects invalid expense IDs', async () => {
    const app = createApp();
    const preview = await request(app).post(`/api/groups/${groupId}/expenses/preview`).set('x-test-user', ownerId).send(input);
    expect(preview.status).toBe(200);
    expect(preview.body.data).toEqual([{ userId: ownerId, amountPaise: 100 }]);
    expect(mocks.createExpense).not.toHaveBeenCalled();
    expect((await request(app).get('/api/expenses/not-an-id').set('x-test-user', ownerId)).status).toBe(400);
  });

  it('rejects invalid payers and participants before storing', async () => {
    const app = createApp();
    expect((await request(app).post(`/api/groups/${groupId}/expenses`).set('x-test-user', ownerId).send({ ...input, paidBy: otherId })).status).toBe(400);
    expect((await request(app).post(`/api/groups/${groupId}/expenses`).set('x-test-user', ownerId).send({ ...input, participants: [{ userId: otherId }] })).status).toBe(400);
    expect(mocks.createExpense).not.toHaveBeenCalled();
  });

  it('ignores a frontend creator ID when creating an expense', async () => {
    const response = await request(createApp()).post(`/api/groups/${groupId}/expenses`)
      .set('x-test-user', ownerId).send({ ...input, createdBy: otherId });
    expect(response.status).toBe(201);
    expect(mocks.createExpense).toHaveBeenCalledWith(expect.objectContaining({ createdBy: ownerId }));
  });

  it.each(['patch', 'delete'])('rejects a non-creator group member on %s but permits viewing', async (method) => {
    mocks.findGroup.mockReturnValue(groupQuery({
      _id: groupId, members: [{ userId: { _id: ownerId } }, { userId: { _id: otherId } }]
    }));
    const app = createApp();
    expect((await request(app).get(`/api/expenses/${expenseId}`).set('x-test-user', otherId)).status).toBe(200);
    const response = await request(app)[method](`/api/expenses/${expenseId}`).set('x-test-user', otherId).send(input);
    expect(response.status).toBe(403);
    expect(response.body.message).toMatch('Only the expense creator');
    expect(mocks.findEditable).not.toHaveBeenCalled();
  });

  it.each(['patch', 'delete'])('rejects unauthenticated %s and returns 404 for a missing expense', async (method) => {
    const app = createApp();
    expect((await request(app)[method](`/api/expenses/${expenseId}`).send(input)).status).toBe(401);
    mocks.findExpense.mockResolvedValue(null);
    expect((await request(app)[method](`/api/expenses/${expenseId}`).set('x-test-user', ownerId).send(input)).status).toBe(404);
  });

  it('does not infer legacy ownership from the payer', async () => {
    mocks.findExpense.mockResolvedValue({ _id: expenseId, groupId, paidBy: ownerId });
    const response = await request(createApp()).patch(`/api/expenses/${expenseId}`).set('x-test-user', ownerId).send(input);
    expect(response.status).toBe(403);
  });

  it.each(['createdBy', 'groupId', '_id'])('rejects changing protected field %s', async (field) => {
    const response = await request(createApp()).patch(`/api/expenses/${expenseId}`)
      .set('x-test-user', ownerId).send({ [field]: otherId });
    expect(response.status).toBe(400);
    expect(mocks.findEditable).not.toHaveBeenCalled();
  });

  it('rechecks ownership on the expense loaded inside the transaction', async () => {
    mocks.findEditable.mockReturnValue({ session: vi.fn().mockResolvedValue({ _id: expenseId, createdBy: otherId }) });
    expect((await request(createApp()).delete(`/api/expenses/${expenseId}`).set('x-test-user', ownerId)).status).toBe(403);
  });

  it('lets the creator edit and replaces participant allocations using the existing split service', async () => {
    const item = {
      ...input, _id: expenseId, groupId, createdBy: ownerId,
      expenseDate: new Date('2026-12-17'),
      participants: [{ userId: ownerId, amountPaise: 100 }],
      save: vi.fn().mockResolvedValue(undefined), $session: vi.fn(), populate: vi.fn().mockResolvedValue(undefined)
    };
    mocks.findEditable.mockReturnValue({ session: vi.fn().mockResolvedValue(item) });
    mocks.hasSettlement.mockReturnValue({ session: vi.fn().mockResolvedValue(false) });
    const response = await request(createApp()).patch(`/api/expenses/${expenseId}`)
      .set('x-test-user', ownerId).send({ amountPaise: 201 });
    expect(response.status).toBe(200);
    expect(response.body.data.participants).toEqual([{ userId: ownerId, amountPaise: 201 }]);
    expect(response.body.data.createdBy).toBe(ownerId);
    expect(item.save).toHaveBeenCalledWith({ session: {} });
  });

  it('returns a database failure instead of reporting a successful update', async () => {
    const item = {
      ...input, _id: expenseId, groupId, createdBy: ownerId,
      expenseDate: new Date('2026-12-17'),
      participants: [{ userId: ownerId, amountPaise: 100 }],
      save: vi.fn().mockRejectedValue(new Error('Database write failed'))
    };
    mocks.findEditable.mockReturnValue({ session: vi.fn().mockResolvedValue(item) });
    mocks.hasSettlement.mockReturnValue({ session: vi.fn().mockResolvedValue(false) });
    const response = await request(createApp()).patch(`/api/expenses/${expenseId}`)
      .set('x-test-user', ownerId).send({ title: 'Updated lunch' });
    expect(response.status).toBe(500);
    expect(response.body.success).toBe(false);
  });

  it('lets the creator delete before settlements and handles a concurrent missing expense', async () => {
    const item = { _id: expenseId, createdBy: ownerId, deleteOne: vi.fn().mockResolvedValue(undefined) };
    mocks.findEditable.mockReturnValue({ session: vi.fn().mockResolvedValue(item) });
    mocks.hasSettlement.mockReturnValue({ session: vi.fn().mockResolvedValue(false) });
    const app = createApp();
    expect((await request(app).delete(`/api/expenses/${expenseId}`).set('x-test-user', ownerId)).status).toBe(200);
    expect(item.deleteOne).toHaveBeenCalledWith({ session: {} });
    mocks.findEditable.mockReturnValue({ session: vi.fn().mockResolvedValue(null) });
    expect((await request(app).delete(`/api/expenses/${expenseId}`).set('x-test-user', ownerId)).status).toBe(404);
  });
});
