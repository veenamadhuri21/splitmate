import Expense from '../models/Expense.js';

function inconsistent(reason) {
  throw Object.assign(new Error(`Financial data is inconsistent: ${reason}`), {
    statusCode: 422
  });
}

function referenceId(reference) {
  if (!reference) inconsistent('missing user reference');
  const value = reference._id || reference;
  const result = String(value).toLowerCase();
  if (!/^[a-f\d]{24}$/.test(result)) inconsistent('invalid user reference');
  return result;
}

function safeNumber(value) {
  const limit = BigInt(Number.MAX_SAFE_INTEGER);
  if (value > limit || value < -limit) inconsistent('amount exceeds the safe integer range');
  return Number(value);
}

export function calculateExpenseBalances(members, expenses) {
  if (!Array.isArray(members) || members.length === 0 || !Array.isArray(expenses)) {
    inconsistent('missing group members or expenses');
  }

  const balances = new Map();
  for (const member of members) {
    const userId = referenceId(member?.userId);
    if (balances.has(userId)) inconsistent('duplicate group member');
    balances.set(userId, {
      userId,
      name: member.userId?.name,
      amount: 0n
    });
  }

  let totalExpenses = 0n;
  for (const expense of expenses) {
    if (!expense || !Number.isSafeInteger(expense.amountPaise) || expense.amountPaise <= 0) {
      inconsistent('invalid expense amount');
    }
    const payer = balances.get(referenceId(expense.paidBy));
    if (!payer) inconsistent('expense payer is not a group member');
    if (!Array.isArray(expense.participants) || expense.participants.length === 0) {
      inconsistent('expense has no participants');
    }

    let allocated = 0n;
    const seen = new Set();
    for (const participant of expense.participants) {
      const userId = referenceId(participant?.userId);
      if (seen.has(userId)) inconsistent('duplicate expense participant');
      seen.add(userId);
      const balance = balances.get(userId);
      if (!balance) inconsistent('expense participant is not a group member');
      if (!Number.isSafeInteger(participant.amountPaise) || participant.amountPaise < 0) {
        inconsistent('invalid expense allocation');
      }
      const share = BigInt(participant.amountPaise);
      balance.amount -= share;
      allocated += share;
    }

    const amount = BigInt(expense.amountPaise);
    if (allocated !== amount) inconsistent('expense allocations do not equal its amount');
    payer.amount += amount;
    totalExpenses += amount;
  }

  const entries = Array.from(balances.values());
  if (entries.reduce((sum, entry) => sum + entry.amount, 0n) !== 0n) {
    inconsistent('group balances do not sum to zero');
  }
  return {
    balances: entries.map(({ userId, name, amount }) => ({
      userId,
      name,
      balancePaise: safeNumber(amount)
    })),
    totalExpensesPaise: safeNumber(totalExpenses),
    calculationScope: 'expenses_only'
  };
}

export async function getExpenseBalances(group) {
  const expenses = await Expense.find({ groupId: group._id }).lean();
  return calculateExpenseBalances(group.members, expenses);
}
