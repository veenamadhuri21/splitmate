import { describe, expect, it } from 'vitest';
import { calculateBalances } from '../src/services/balanceService.js';
import { simplifyDebts, validateSettlementInput, validateSettlementPositions } from '../src/services/settlementService.js';

const creditor = '507f1f77bcf86cd799439011';
const debtor = '507f1f77bcf86cd799439012';
const outsider = '507f1f77bcf86cd799439013';
const members = [{ userId: creditor }, { userId: debtor }];
const expenses = [{
  paidBy: creditor,
  amountPaise: 10000,
  participants: [{ userId: creditor, amountPaise: 5000 }, { userId: debtor, amountPaise: 5000 }]
}];
const payload = {
  fromUser: debtor, toUser: creditor, amountPaise: 2000,
  settlementDate: '2026-12-17', note: '', idempotencyKey: 'settlement-test-key-0001'
};
function record(amount, key = payload.idempotencyKey) {
  return {
    fromUser: debtor, toUser: creditor, amountPaise: amount,
    settlementDate: new Date('2026-12-17T00:00:00.000Z'),
    createdBy: creditor, idempotencyKey: key
  };
}

describe('settlement calculations', () => {
  it('updates balances and suggestions for partial and complete settlements', () => {
    const partial = calculateBalances(members, expenses, [record(2000)]);
    expect(partial.balances.map((item) => item.balancePaise)).toEqual([3000, -3000]);
    expect(simplifyDebts(partial.balances)).toEqual([{ fromUser: debtor, toUser: creditor, amountPaise: 3000 }]);
    const complete = calculateBalances(members, expenses, [record(2000), record(3000, 'settlement-test-key-0002')]);
    expect(complete.balances.map((item) => item.balancePaise)).toEqual([0, 0]);
    expect(complete.balances.reduce((sum, item) => sum + item.balancePaise, 0)).toBe(0);
    expect(simplifyDebts(complete.balances)).toEqual([]);
  });

  it('rejects invalid input, users, and over-settlement', () => {
    const balances = calculateBalances(members, expenses, []).balances;
    expect(() => validateSettlementInput({ ...payload, amountPaise: 0 })).toThrow('positive');
    expect(() => validateSettlementInput({ ...payload, toUser: debtor })).toThrow('different');
    expect(() => validateSettlementInput({ ...payload, idempotencyKey: '' })).toThrow('idempotency');
    expect(() => validateSettlementPositions({ ...payload, fromUser: outsider }, balances)).toThrow('group members');
    expect(() => validateSettlementPositions({ ...payload, toUser: outsider }, balances)).toThrow('group members');
    expect(() => validateSettlementPositions({ ...payload, fromUser: creditor, toUser: debtor }, balances)).toThrow('debt');
    expect(() => validateSettlementPositions({ ...payload, amountPaise: 5001 }, balances)).toThrow('exceeds');
    expect(() => calculateBalances(members, expenses, [{ ...record(100), toUser: outsider }])).toThrow('not a group member');
    expect(() => calculateBalances(members, expenses, [{ ...record(100), amountPaise: 1.5 }])).toThrow('invalid settlement amount');
  });
});
