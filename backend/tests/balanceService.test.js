import { describe, expect, it } from 'vitest';
import { calculateExpenseBalances } from '../src/services/balanceService.js';
import { simplifyDebts } from '../src/services/settlementService.js';

const ids = [
  '507f1f77bcf86cd799439011',
  '507f1f77bcf86cd799439012',
  '507f1f77bcf86cd799439013',
  '507f1f77bcf86cd799439014'
];
const members = ids.map((userId) => ({ userId }));

function expense(paidBy, amountPaise, shares) {
  return {
    paidBy,
    amountPaise,
    participants: shares.map(([userId, amount]) => ({ userId, amountPaise: amount }))
  };
}

describe('expense-only balances', () => {
  it('calculates one expense and includes members without shares', () => {
    const data = calculateExpenseBalances(members, [
      expense(ids[0], 90000, [[ids[0], 30000], [ids[1], 30000], [ids[2], 30000]])
    ]);
    expect(data.balances.map((item) => item.balancePaise)).toEqual([60000, -30000, -30000, 0]);
    expect(data.totalExpensesPaise).toBe(90000);
    expect(data.calculationScope).toBe('expenses_only');
    expect(data.balances.reduce((sum, item) => sum + item.balancePaise, 0)).toBe(0);
  });

  it('combines multiple payers and returns zero balances for equal positions', () => {
    const data = calculateExpenseBalances(members, [
      expense(ids[0], 100, [[ids[0], 50], [ids[1], 50]]),
      expense(ids[1], 100, [[ids[0], 50], [ids[1], 50]])
    ]);
    expect(data.balances.map((item) => item.balancePaise)).toEqual([0, 0, 0, 0]);
    expect(data.totalExpensesPaise).toBe(200);
  });

  it('rejects invalid financial records and group membership', () => {
    const valid = expense(ids[0], 100, [[ids[1], 100]]);
    expect(() => calculateExpenseBalances(members, [{ ...valid, amountPaise: 1.5 }])).toThrow('invalid expense amount');
    expect(() => calculateExpenseBalances(members, [{ ...valid, amountPaise: Number.MAX_SAFE_INTEGER + 1 }])).toThrow('invalid expense amount');
    expect(() => calculateExpenseBalances(members, [expense(ids[0], 100, [[ids[1], 99]])])).toThrow('allocations');
    expect(() => calculateExpenseBalances(members, [expense(ids[0], 100, [[ids[1], -1], [ids[2], 101]])])).toThrow('invalid expense allocation');
    expect(() => calculateExpenseBalances(members, [expense(ids[0], 100, [[ids[1], 50], [ids[1], 50]])])).toThrow('duplicate');
    expect(() => calculateExpenseBalances(members, [expense('507f1f77bcf86cd799439099', 100, [[ids[1], 100]])])).toThrow('payer');
    expect(() => calculateExpenseBalances(members, [expense(ids[0], 100, [['507f1f77bcf86cd799439099', 100]])])).toThrow('participant');
    expect(() => calculateExpenseBalances([members[0], members[0]], [])).toThrow('duplicate group member');
    expect(() => calculateExpenseBalances([{ userId: null }], [])).toThrow('missing user reference');
  });

  it('rejects totals outside the safe integer range', () => {
    expect(() => calculateExpenseBalances(members, [
      expense(ids[0], Number.MAX_SAFE_INTEGER, [[ids[0], Number.MAX_SAFE_INTEGER]]),
      expense(ids[1], 1, [[ids[1], 1]])
    ])).toThrow('safe integer range');
  });
});

describe('greedy debt simplification', () => {
  it('matches multiple debtors and creditors deterministically without mutation', () => {
    const balances = [
      { userId: ids[3], balancePaise: -30 },
      { userId: ids[1], balancePaise: 20 },
      { userId: ids[2], balancePaise: -40 },
      { userId: ids[0], balancePaise: 50 }
    ];
    const original = structuredClone(balances);
    const expected = [
      { fromUser: ids[2], toUser: ids[0], amountPaise: 40 },
      { fromUser: ids[3], toUser: ids[0], amountPaise: 10 },
      { fromUser: ids[3], toUser: ids[1], amountPaise: 20 }
    ];
    expect(simplifyDebts(balances)).toEqual(expected);
    expect(simplifyDebts([...balances].reverse())).toEqual(expected);
    expect(balances).toEqual(original);
  });

  it('handles zero balances and rejects invalid or unbalanced input', () => {
    expect(simplifyDebts([{ userId: ids[0], balancePaise: 0 }])).toEqual([]);
    expect(() => simplifyDebts([{ userId: ids[0], balancePaise: 1 }])).toThrow('sum to zero');
    expect(() => simplifyDebts([{ userId: ids[0], balancePaise: 0.1 }])).toThrow('Invalid');
    expect(() => simplifyDebts([{ userId: ids[0], balancePaise: 0 }, { userId: ids[0], balancePaise: 0 }])).toThrow('Invalid');
  });
});
