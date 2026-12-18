import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { signAuthToken } from '../src/middleware/authMiddleware.js';
import User from '../src/models/User.js';
import Group from '../src/models/Group.js';
import Expense from '../src/models/Expense.js';
import Settlement from '../src/models/Settlement.js';

const integration = process.env.MONGO_TEST_URI ? describe : describe.skip;

integration('settlement transaction API (dedicated replica set)', () => {
  let users;
  let group;
  let expense;
  let app;
  const cookie = (user) => `token=${signAuthToken(user._id)}`;
  const settlement = (key, amountPaise = 3000) => ({
    fromUser: String(users[1]._id),
    toUser: String(users[0]._id),
    amountPaise,
    settlementDate: '2026-12-17',
    note: '',
    idempotencyKey: key
  });

  beforeAll(async () => {
    process.env.JWT_SECRET = 'integration-test-secret-not-for-production';
    await mongoose.connect(process.env.MONGO_TEST_URI);
    await Settlement.createIndexes();
    app = createApp();
  });

  beforeEach(async () => {
    users = await Promise.all(['owner', 'debtor', 'outsider', 'recorder', 'unused'].map((name) => {
      const id = new mongoose.Types.ObjectId();
      return User.create({ _id: id, name, email: `${id}@example.invalid`, passwordHash: 'test-hash' });
    }));
    group = await Group.create({
      name: 'Settlement test',
      createdBy: users[0]._id,
      members: [
        { userId: users[0]._id, role: 'owner' },
        { userId: users[1]._id, role: 'member' },
        { userId: users[3]._id, role: 'member' },
        { userId: users[4]._id, role: 'member' }
      ]
    });
    expense = await Expense.create({
      groupId: group._id, title: 'Lunch', amountPaise: 10000, paidBy: users[0]._id,
      participants: [{ userId: users[0]._id, amountPaise: 5000 }, { userId: users[1]._id, amountPaise: 5000 }],
      splitType: 'equal', expenseDate: new Date('2026-12-17T00:00:00.000Z'), createdBy: users[0]._id
    });
  });

  afterEach(async () => {
    if (group) {
      await Settlement.collection.deleteMany({ groupId: group._id });
      await Expense.deleteMany({ groupId: group._id });
      await Group.deleteOne({ _id: group._id });
    }
    if (users) await User.deleteMany({ _id: { $in: users.map((user) => user._id) } });
  });

  afterAll(async () => { await mongoose.disconnect(); });

  it('records partial settlements, replays identical keys, and rejects changed requests', async () => {
    const path = `/api/groups/${group._id}/settlements`;
    const body = settlement('settlement-key-test-0001');
    const created = await request(app).post(path).set('Cookie', cookie(users[0])).send(body);
    expect(created.status).toBe(201);
    const retry = await request(app).post(path).set('Cookie', cookie(users[0])).send(body);
    expect(retry.status).toBe(200);
    expect(retry.body.data._id).toBe(created.body.data._id);
    expect((await request(app).post(path).set('Cookie', cookie(users[0])).send({ ...body, amountPaise: 2000 })).status).toBe(409);
    expect((await request(app).post(path).set('Cookie', cookie(users[0])).send({ ...body, amountPaise: 0 })).status).toBe(409);
    const history = await request(app).get(path).set('Cookie', cookie(users[0]));
    expect(history.body.data).toHaveLength(1);
    const balances = await request(app).get(`/api/groups/${group._id}/balances`).set('Cookie', cookie(users[0]));
    expect(balances.body.data.balances.map((entry) => entry.balancePaise)).toEqual([2000, -2000, 0, 0]);
    const dashboard = await request(app).get('/api/dashboard/summary').set('Cookie', cookie(users[0]));
    expect(dashboard.status).toBe(200);
    expect(dashboard.body.data).toMatchObject({ totalOwesPaise: 0, totalOwedPaise: 2000, groupCount: 1 });
    expect(dashboard.body.data.recentSettlements).toHaveLength(1);
    expect((await request(app).get(path).set('Cookie', cookie(users[2]))).status).toBe(403);
  });

  it('serializes competing settlements and blocks financial history removal and expense edits', async () => {
    const path = `/api/groups/${group._id}/settlements`;
    const results = await Promise.all([
      request(app).post(path).set('Cookie', cookie(users[0])).send(settlement('settlement-key-test-0002', 4000)),
      request(app).post(path).set('Cookie', cookie(users[0])).send(settlement('settlement-key-test-0003', 4000))
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 400]);
    expect(await Settlement.countDocuments({ groupId: group._id })).toBe(1);
    expect((await request(app).patch(`/api/expenses/${expense._id}`).set('Cookie', cookie(users[0])).send({ title: 'Changed' })).status).toBe(409);
    expect((await request(app).delete(`/api/expenses/${expense._id}`).set('Cookie', cookie(users[0]))).status).toBe(409);
    const unchanged = await Expense.findById(expense._id).lean();
    expect(unchanged.title).toBe('Lunch');
    expect(unchanged.amountPaise).toBe(10000);
    const preservedSettlement = await Settlement.findOne({ groupId: group._id }).lean();
    expect(preservedSettlement.amountPaise).toBe(4000);
    expect(preservedSettlement.idempotencyKey).toMatch(/^settlement-key-test-000[23]$/);
    expect((await request(app).delete(`/api/groups/${group._id}/members/${users[1]._id}`).set('Cookie', cookie(users[0]))).status).toBe(409);
    expect((await request(app).post(path).set('Cookie', cookie(users[3])).send(settlement('settlement-key-test-0004', 1000))).status).toBe(201);
    expect((await request(app).delete(`/api/groups/${group._id}/members/${users[3]._id}`).set('Cookie', cookie(users[0]))).status).toBe(409);
    expect((await request(app).delete(`/api/groups/${group._id}/members/${users[4]._id}`).set('Cookie', cookie(users[0]))).status).toBe(200);
  });

  it('allows valid edits before settlement and rejects invalid users and concurrent duplicate keys', async () => {
    const updated = await request(app).patch(`/api/expenses/${expense._id}`)
      .set('Cookie', cookie(users[0])).send({ title: 'Updated lunch' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.title).toBe('Updated lunch');
    const path = `/api/groups/${group._id}/settlements`;
    const body = settlement('settlement-key-test-0005', 2000);
    expect((await request(app).post(path).set('Cookie', cookie(users[0])).send({ ...body, fromUser: String(users[2]._id) })).status).toBe(400);
    expect((await request(app).post(path).set('Cookie', cookie(users[0])).send({ ...body, toUser: String(users[2]._id) })).status).toBe(400);
    const retries = await Promise.all([
      request(app).post(path).set('Cookie', cookie(users[0])).send(body),
      request(app).post(path).set('Cookie', cookie(users[0])).send(body)
    ]);
    expect(retries.map((result) => result.status).sort()).toEqual([200, 201]);
    expect(retries[0].body.data._id).toBe(retries[1].body.data._id);
    expect(await Settlement.countDocuments({ groupId: group._id })).toBe(1);
  });

  it('allows expense deletion before settlement and prevents non-owner member removal', async () => {
    expect((await request(app).delete(`/api/groups/${group._id}/members/${users[4]._id}`)
      .set('Cookie', cookie(users[1]))).status).toBe(403);
    expect((await request(app).delete(`/api/expenses/${expense._id}`)
      .set('Cookie', cookie(users[0]))).status).toBe(200);
    expect((await request(app).delete(`/api/groups/${group._id}/members/${users[1]._id}`)
      .set('Cookie', cookie(users[0]))).status).toBe(200);
  });

  it('serializes an expense edit against the first settlement', async () => {
    const [edit, recorded] = await Promise.all([
      request(app).patch(`/api/expenses/${expense._id}`)
        .set('Cookie', cookie(users[0])).send({ title: 'Edited concurrently' }),
      request(app).post(`/api/groups/${group._id}/settlements`)
        .set('Cookie', cookie(users[0])).send(settlement('settlement-key-test-0006', 5000))
    ]);
    expect(recorded.status).toBe(201);
    expect([200, 409]).toContain(edit.status);
    const stored = await Expense.findById(expense._id).lean();
    expect(stored.title).toBe(edit.status === 200 ? 'Edited concurrently' : 'Lunch');
  });

  it('keeps creator identity separate from payer and allows only the creator to modify', async () => {
    const created = await request(app).post(`/api/groups/${group._id}/expenses`)
      .set('Cookie', cookie(users[3])).send({
        title: 'Recorded for owner', amountPaise: 100, paidBy: String(users[0]._id),
        createdBy: String(users[0]._id), splitType: 'equal', expenseDate: '2026-12-17',
        participants: [{ userId: String(users[0]._id) }, { userId: String(users[1]._id) }]
      });
    expect(created.status).toBe(201);
    expect(created.body.data.createdBy).toBe(String(users[3]._id));
    const path = `/api/expenses/${created.body.data._id}`;
    expect((await request(app).get(path).set('Cookie', cookie(users[0]))).status).toBe(200);
    expect((await request(app).patch(path).set('Cookie', cookie(users[0])).send({ title: 'Not allowed' })).status).toBe(403);
    expect((await request(app).delete(path).set('Cookie', cookie(users[0]))).status).toBe(403);
    expect((await request(app).patch(path).set('Cookie', cookie(users[3])).send({ title: 'Updated by creator' })).status).toBe(200);
    expect((await request(app).delete(path).set('Cookie', cookie(users[3]))).status).toBe(200);
    expect(await Expense.findById(created.body.data._id)).toBeNull();
    expect(await Expense.findById(expense._id)).not.toBeNull();
  });

  it('persists edited amounts, payers, added and removed participants, balances and suggestions', async () => {
    const path = `/api/expenses/${expense._id}`;
    const first = await request(app).patch(path).set('Cookie', cookie(users[0])).send({
      amountPaise: 120001, paidBy: String(users[1]._id),
      participants: [users[0], users[1], users[3]].map((user) => ({ userId: String(user._id) }))
    });
    expect(first.status).toBe(200);
    expect(first.body.data.participants.map((item) => item.amountPaise)).toEqual([40001, 40000, 40000]);
    let balances = await request(app).get(`/api/groups/${group._id}/balances`).set('Cookie', cookie(users[0]));
    expect(balances.body.data.totalExpensesPaise).toBe(120001);
    expect(balances.body.data.balances.map((item) => item.balancePaise)).toEqual([-40001, 80001, -40000, 0]);

    const second = await request(app).patch(path).set('Cookie', cookie(users[0])).send({
      participants: [users[0], users[1]].map((user) => ({ userId: String(user._id) }))
    });
    expect(second.status).toBe(200);
    const stored = await Expense.findById(expense._id).lean();
    expect(stored.participants.map((item) => String(item.userId))).toEqual([String(users[0]._id), String(users[1]._id)]);
    expect(stored.participants.map((item) => item.amountPaise)).toEqual([60001, 60000]);
    expect(String(stored.paidBy)).toBe(String(users[1]._id));
    expect(String(stored.createdBy)).toBe(String(users[0]._id));
    balances = await request(app).get(`/api/groups/${group._id}/balances`).set('Cookie', cookie(users[0]));
    expect(balances.body.data.balances.map((item) => item.balancePaise)).toEqual([-60001, 60001, 0, 0]);
    expect(balances.body.data.balances.reduce((sum, item) => sum + item.balancePaise, 0)).toBe(0);
    const suggestions = await request(app).get(`/api/groups/${group._id}/suggestions`).set('Cookie', cookie(users[0]));
    expect(suggestions.body.data.suggestions).toEqual([{
      fromUser: String(users[0]._id), toUser: String(users[1]._id), amountPaise: 60001
    }]);
    const history = await request(app).get(`/api/groups/${group._id}/expenses`).set('Cookie', cookie(users[0]));
    expect(history.body.data).toHaveLength(1);
    expect(history.body.data[0].amountPaise).toBe(120001);
  });

  it('supports exact and percentage edits without retaining old split fields', async () => {
    const path = `/api/expenses/${expense._id}`;
    const exact = await request(app).patch(path).set('Cookie', cookie(users[0])).send({
      splitType: 'exact',
      participants: [
        { userId: String(users[0]._id), amountPaise: 2500 },
        { userId: String(users[1]._id), amountPaise: 7500 }
      ]
    });
    expect(exact.status).toBe(200);
    expect(exact.body.data.participants.map((item) => item.amountPaise)).toEqual([2500, 7500]);
    const percentage = await request(app).patch(path).set('Cookie', cookie(users[0])).send({
      splitType: 'percentage',
      participants: [
        { userId: String(users[0]._id), percentageBasisPoints: 2000 },
        { userId: String(users[1]._id), percentageBasisPoints: 8000 }
      ]
    });
    expect(percentage.status).toBe(200);
    const equal = await request(app).patch(path).set('Cookie', cookie(users[0])).send({
      splitType: 'equal', participants: [{ userId: String(users[1]._id) }]
    });
    expect(equal.status).toBe(200);
    const stored = await Expense.findById(expense._id).lean();
    expect(stored.participants).toHaveLength(1);
    expect(stored.participants[0].amountPaise).toBe(10000);
    expect(stored.participants[0].percentageBasisPoints).toBeUndefined();
  });

  it.each([
    ['zero amount', () => ({ amountPaise: 0 })],
    ['negative amount', () => ({ amountPaise: -1 })],
    ['fractional paise', () => ({ amountPaise: 1.5 })],
    ['unsafe amount', () => ({ amountPaise: Number.MAX_SAFE_INTEGER + 1 })],
    ['no participants', () => ({ participants: [] })],
    ['invalid payer', () => ({ paidBy: String(users[2]._id) })],
    ['invalid participant', () => ({ participants: [{ userId: String(users[2]._id) }] })],
    ['mismatched exact split', () => ({
      splitType: 'exact', participants: [{ userId: String(users[0]._id), amountPaise: 1 }]
    })],
    ['negative exact share', () => ({
      splitType: 'exact', participants: [{ userId: String(users[0]._id), amountPaise: -1 }]
    })]
  ])('rejects %s without changing the saved expense', async (label, changes) => {
    const response = await request(app).patch(`/api/expenses/${expense._id}`)
      .set('Cookie', cookie(users[0])).send(changes());
    expect(response.status).toBe(400);
    const stored = await Expense.findById(expense._id).lean();
    expect(stored.amountPaise).toBe(10000);
    expect(stored.splitType).toBe('equal');
    expect(stored.participants.map((item) => item.amountPaise)).toEqual([5000, 5000]);
  });

  it('deletes only the selected expense and recalculates totals and suggestions', async () => {
    const otherExpense = await Expense.create({
      groupId: group._id, title: 'Keep me', amountPaise: 600, paidBy: users[1]._id,
      participants: [{ userId: users[0]._id, amountPaise: 300 }, { userId: users[1]._id, amountPaise: 300 }],
      splitType: 'equal', expenseDate: new Date('2026-12-17'), createdBy: users[1]._id
    });
    expect((await request(app).delete(`/api/expenses/${expense._id}`).set('Cookie', cookie(users[0]))).status).toBe(200);
    expect(await Expense.findById(expense._id)).toBeNull();
    expect(await Expense.findById(otherExpense._id)).not.toBeNull();
    const suggestions = await request(app).get(`/api/groups/${group._id}/suggestions`).set('Cookie', cookie(users[0]));
    expect(suggestions.body.data.totalExpensesPaise).toBe(600);
    expect(suggestions.body.data.balances.map((item) => item.balancePaise)).toEqual([-300, 300, 0, 0]);
    expect(suggestions.body.data.suggestions).toEqual([{
      fromUser: String(users[0]._id), toUser: String(users[1]._id), amountPaise: 300
    }]);
    const history = await request(app).get(`/api/groups/${group._id}/expenses`).set('Cookie', cookie(users[0]));
    expect(history.body.data.map((item) => item._id)).toEqual([String(otherExpense._id)]);
  });
});
