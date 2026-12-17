import Settlement from '../models/Settlement.js';
import { getCurrentBalances } from './balanceService.js';
import { withGroupTransaction } from './groupTransaction.js';

function badRequest(message) {
  throw Object.assign(new Error(message), { statusCode: 400 });
}

function validateKey(key) {
  if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(key)) {
    badRequest('A valid idempotency key is required');
  }
  return key;
}

export function validateSettlementInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) badRequest('Settlement data is required');
  const allowedFields = ['fromUser', 'toUser', 'amountPaise', 'settlementDate', 'note', 'idempotencyKey'];
  if (Object.keys(input).some((key) => !allowedFields.includes(key))) badRequest('Unexpected settlement field');
  const { fromUser, toUser, amountPaise, settlementDate, idempotencyKey } = input;
  if (typeof fromUser !== 'string' || !/^[a-f\d]{24}$/i.test(fromUser) ||
      typeof toUser !== 'string' || !/^[a-f\d]{24}$/i.test(toUser)) badRequest('Invalid settlement user ID');
  if (fromUser.toLowerCase() === toUser.toLowerCase()) badRequest('Payer and receiver must be different');
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) badRequest('Amount must be a positive safe integer in paise');
  if (typeof settlementDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(settlementDate)) badRequest('Invalid settlement date');
  const date = new Date(`${settlementDate}T00:00:00.000Z`);
  if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== settlementDate) badRequest('Invalid settlement date');
  if (input.note !== undefined && typeof input.note !== 'string') badRequest('Note must be a string');
  const note = (input.note || '').trim();
  if (note.length > 500) badRequest('Note must be 500 characters or fewer');
  validateKey(idempotencyKey);
  return { fromUser: fromUser.toLowerCase(), toUser: toUser.toLowerCase(), amountPaise, settlementDate: date, note, idempotencyKey };
}

export function validateSettlementPositions(input, balances) {
  const payer = balances.find((item) => item.userId === input.fromUser);
  const receiver = balances.find((item) => item.userId === input.toUser);
  if (!payer || !receiver) badRequest('Payer and receiver must be group members');
  if (payer.balancePaise >= 0) badRequest('Payer must have an outstanding debt');
  if (receiver.balancePaise <= 0) badRequest('Receiver must have an outstanding credit');
  if (input.amountPaise > Math.min(-payer.balancePaise, receiver.balancePaise)) {
    badRequest('Amount exceeds the permitted outstanding positions');
  }
}

function sameRequest(existing, input) {
  return String(existing.fromUser) === input.fromUser &&
    String(existing.toUser) === input.toUser &&
    existing.amountPaise === input.amountPaise &&
    existing.settlementDate.getTime() === input.settlementDate.getTime() &&
    existing.note === input.note;
}

export async function recordSettlement(groupId, userId, payload) {
  const key = validateKey(payload?.idempotencyKey);
  return withGroupTransaction(groupId, userId, async (group, session) => {
    const existing = await Settlement.findOne({ groupId: group._id, idempotencyKey: key }).session(session);
    let input;
    try {
      input = validateSettlementInput(payload);
    } catch (error) {
      if (existing && error.statusCode === 400) {
        throw Object.assign(new Error('Idempotency key was already used for a different settlement'), { statusCode: 409 });
      }
      throw error;
    }
    if (existing) {
      if (!sameRequest(existing, input)) {
        throw Object.assign(new Error('Idempotency key was already used for a different settlement'), { statusCode: 409 });
      }
      return { settlement: existing, created: false };
    }
    const { balances } = await getCurrentBalances(group, session);
    validateSettlementPositions(input, balances);
    const settlement = new Settlement({ ...input, groupId: group._id, createdBy: userId });
    await settlement.save({ session });
    return { settlement, created: true };
  }, { write: true });
}

export function simplifyDebts(balances) {
  if (!Array.isArray(balances)) {
    throw Object.assign(new Error('Invalid balances for suggestions'), { statusCode: 422 });
  }
  const seen = new Set();
  let sum = 0n;
  const creditors = [];
  const debtors = [];

  for (const balance of balances) {
    if (typeof balance?.userId !== 'string' || !balance.userId || seen.has(balance.userId) ||
        !Number.isSafeInteger(balance.balancePaise)) {
      throw Object.assign(new Error('Invalid balances for suggestions'), { statusCode: 422 });
    }
    seen.add(balance.userId);
    sum += BigInt(balance.balancePaise);
    if (balance.balancePaise > 0) creditors.push({ userId: balance.userId, amount: balance.balancePaise });
    if (balance.balancePaise < 0) debtors.push({ userId: balance.userId, amount: -balance.balancePaise });
  }
  if (sum !== 0n) {
    throw Object.assign(new Error('Balances must sum to zero for suggestions'), { statusCode: 422 });
  }

  const byId = (a, b) => a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0;
  creditors.sort(byId);
  debtors.sort(byId);
  const suggestions = [];
  let creditorIndex = 0;
  let debtorIndex = 0;

  while (creditorIndex < creditors.length && debtorIndex < debtors.length) {
    const creditor = creditors[creditorIndex];
    const debtor = debtors[debtorIndex];
    const amountPaise = Math.min(creditor.amount, debtor.amount);
    suggestions.push({ fromUser: debtor.userId, toUser: creditor.userId, amountPaise });
    creditor.amount -= amountPaise;
    debtor.amount -= amountPaise;
    if (creditor.amount === 0) creditorIndex += 1;
    if (debtor.amount === 0) debtorIndex += 1;
  }
  return suggestions;
}
