import { describe, expect, it } from 'vitest';
import { calculateSplit, prepareExpense } from '../src/services/expenseService.js';

const ids = ['507f1f77bcf86cd799439011', '507f1f77bcf86cd799439012', '507f1f77bcf86cd799439013'];
const people = ids.map((userId) => ({ userId }));

describe('expense splitting', () => {
  it('distributes equal remainders in participant order', () => {
    expect(calculateSplit(10000, 'equal', people).map((item) => item.amountPaise))
      .toEqual([3334, 3333, 3333]);
    expect(calculateSplit(Number.MAX_SAFE_INTEGER, 'equal', people)
      .reduce((sum, item) => sum + BigInt(item.amountPaise), 0n))
      .toBe(BigInt(Number.MAX_SAFE_INTEGER));
  });

  it('accepts exact shares including zero and rejects mismatched totals', () => {
    const shares = people.map((item, index) => ({ ...item, amountPaise: [1, 0, 9][index] }));
    expect(calculateSplit(10, 'exact', shares).map((item) => item.amountPaise)).toEqual([1, 0, 9]);
    expect(() => calculateSplit(11, 'exact', shares)).toThrow('Exact shares must equal');
    expect(() => calculateSplit(10, 'exact', [{ ...people[0], amountPaise: -1 }])).toThrow('non-negative');
    expect(() => calculateSplit(10, 'exact', [{ ...people[0], amountPaise: 1.5 }])).toThrow('non-negative');
  });

  it('uses largest remainders and participant order for percentage ties', () => {
    const shares = people.map((item, index) => ({ ...item, percentageBasisPoints: [3334, 3333, 3333][index] }));
    expect(calculateSplit(10000, 'percentage', shares).map((item) => item.amountPaise))
      .toEqual([3334, 3333, 3333]);
    expect(calculateSplit(2, 'percentage', shares).map((item) => item.amountPaise))
      .toEqual([1, 1, 0]);
    expect(calculateSplit(Number.MAX_SAFE_INTEGER, 'percentage', shares)
      .reduce((sum, item) => sum + BigInt(item.amountPaise), 0n))
      .toBe(BigInt(Number.MAX_SAFE_INTEGER));
  });

  it('rejects invalid percentages, duplicates, types, and amounts', () => {
    expect(() => calculateSplit(10, 'percentage', [{ ...people[0], percentageBasisPoints: 9999 }])).toThrow('100%');
    expect(() => calculateSplit(10, 'percentage', [{ ...people[0], percentageBasisPoints: 10000.1 }])).toThrow('basis points');
    expect(() => calculateSplit(10, 'percentage', [{ ...people[0], percentageBasisPoints: -1 }])).toThrow('basis points');
    expect(() => calculateSplit(10, 'equal', [people[0], people[0]])).toThrow('unique');
    expect(() => calculateSplit(0, 'equal', people)).toThrow('positive');
    expect(() => calculateSplit(Number.MAX_SAFE_INTEGER + 1, 'equal', people)).toThrow('positive');
    expect(() => calculateSplit(1.5, 'equal', people)).toThrow('positive');
    expect(() => calculateSplit(10, 'unknown', people)).toThrow('Unsupported');
  });

  it('rejects nonmembers and invalid calendar dates', () => {
    const group = { members: [{ userId: ids[0] }] };
    const input = {
      title: 'Lunch', amountPaise: 100, paidBy: ids[0], participants: [people[0]],
      splitType: 'equal', expenseDate: '2026-02-28'
    };
    expect(prepareExpense(input, group).participants[0].amountPaise).toBe(100);
    expect(() => prepareExpense({ ...input, paidBy: ids[1] }, group)).toThrow('Payer');
    expect(() => prepareExpense({ ...input, participants: [people[1]] }, group)).toThrow('Participants');
    expect(() => prepareExpense({ ...input, expenseDate: '2026-02-30' }, group)).toThrow('valid');
  });
});
