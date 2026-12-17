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
});
