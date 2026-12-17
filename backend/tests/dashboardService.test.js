import { describe, expect, it } from 'vitest';
import { summarizeDashboard } from '../src/services/dashboardService.js';

const user = '507f1f77bcf86cd799439011';
const other = '507f1f77bcf86cd799439012';
const first = '507f1f77bcf86cd799439013';
const second = '507f1f77bcf86cd799439014';
const members = [
  { userId: { _id: user, name: 'User' } },
  { userId: { _id: other, name: 'Other' } }
];

describe('dashboard summary', () => {
  it('sums debts and credits separately across groups after settlements', () => {
    const groups = [{ _id: first, name: 'First', members }, { _id: second, name: 'Second', members }];
    const expenses = [
      { _id: 'e1', groupId: first, title: 'Meal', paidBy: user, amountPaise: 10000, expenseDate: new Date('2026-12-17'), participants: [{ userId: user, amountPaise: 5000 }, { userId: other, amountPaise: 5000 }] },
      { _id: 'e2', groupId: second, title: 'Trip', paidBy: other, amountPaise: 6000, expenseDate: new Date('2026-12-16'), participants: [{ userId: user, amountPaise: 3000 }, { userId: other, amountPaise: 3000 }] }
    ];
    const settlements = [{
      _id: 's1', groupId: first, fromUser: other, toUser: user, amountPaise: 2000,
      settlementDate: new Date('2026-12-17'), createdBy: user, idempotencyKey: 'settlement-test-key-0001'
    }];
    const summary = summarizeDashboard(user, groups, expenses, settlements);
    expect(summary.totalOwesPaise).toBe(3000);
    expect(summary.totalOwedPaise).toBe(3000);
    expect(summary.groupCount).toBe(2);
    expect(summary.recentExpenses[0]).toMatchObject({ title: 'Meal', groupName: 'First', paidBy: 'User' });
    expect(summary.recentSettlements[0]).toMatchObject({ fromUser: 'Other', toUser: 'User' });
  });

  it('returns an empty summary for a user without groups', () => {
    expect(summarizeDashboard(user, [], [], [])).toEqual({
      totalOwesPaise: 0, totalOwedPaise: 0, groupCount: 0,
      groups: [], recentExpenses: [], recentSettlements: []
    });
  });

  it('rejects invalid stored expense dates', () => {
    const groups = [{ _id: first, name: 'First', members }];
    expect(() => summarizeDashboard(user, groups, [{ groupId: first, expenseDate: new Date('invalid') }], []))
      .toThrow('Financial data is inconsistent: invalid expense date');
  });
});
