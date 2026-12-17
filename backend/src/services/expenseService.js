import Expense from '../models/Expense.js';

function invalid(message) {
  throw Object.assign(new Error(message), { statusCode: 400 });
}

function id(value) {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
    invalid('Invalid user ID');
  }
  return value.toLowerCase();
}

export function calculateSplit(amountPaise, splitType, participants) {
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
    invalid('Amount must be a positive safe integer in paise');
  }
  if (!Array.isArray(participants) || participants.length === 0) {
    invalid('At least one participant is required');
  }
  const ids = participants.map((participant) => id(participant?.userId));
  if (new Set(ids).size !== ids.length) {
    invalid('Participants must be unique');
  }
  if (!['equal', 'exact', 'percentage'].includes(splitType)) {
    invalid('Unsupported split type');
  }

  if (splitType === 'equal') {
    const base = Number(BigInt(amountPaise) / BigInt(ids.length));
    const remainder = Number(BigInt(amountPaise) % BigInt(ids.length));
    return ids.map((userId, index) => ({
      userId,
      amountPaise: base + (index < remainder ? 1 : 0)
    }));
  }

  if (splitType === 'exact') {
    let total = 0n;
    const allocations = participants.map((participant, index) => {
      if (!Number.isSafeInteger(participant.amountPaise) || participant.amountPaise < 0) {
        invalid('Exact shares must be non-negative safe integers in paise');
      }
      total += BigInt(participant.amountPaise);
      return { userId: ids[index], amountPaise: participant.amountPaise };
    });
    if (total !== BigInt(amountPaise)) invalid('Exact shares must equal the expense total');
    return allocations;
  }

  let totalBasisPoints = 0;
  const allocations = participants.map((participant, index) => {
    const percentageBasisPoints = participant.percentageBasisPoints;
    if (!Number.isInteger(percentageBasisPoints) || percentageBasisPoints < 0 || percentageBasisPoints > 10000) {
      invalid('Percentages must be between 0 and 10000 basis points');
    }
    totalBasisPoints += percentageBasisPoints;
    const product = BigInt(amountPaise) * BigInt(percentageBasisPoints);
    return {
      userId: ids[index],
      amountPaise: Number(product / 10000n),
      percentageBasisPoints,
      remainder: Number(product % 10000n),
      index
    };
  });
  if (totalBasisPoints !== 10000) invalid('Percentages must total exactly 100%');
  const allocated = allocations.reduce((sum, item) => sum + BigInt(item.amountPaise), 0n);
  const remaining = Number(BigInt(amountPaise) - allocated);
  const ranked = [...allocations].sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (let index = 0; index < remaining; index += 1) ranked[index].amountPaise += 1;
  return allocations.map(({ remainder, index, ...allocation }) => allocation);
}

export function prepareExpense(input, group) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) invalid('Expense data is required');
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title || title.length > 100) invalid('Title is required and must be 100 characters or fewer');
  if (input.description !== undefined && typeof input.description !== 'string') invalid('Description must be a string');
  const description = (input.description || '').trim();
  if (description.length > 500) invalid('Description must be 500 characters or fewer');
  const paidBy = id(input.paidBy);
  const allocations = calculateSplit(input.amountPaise, input.splitType, input.participants);
  const members = new Set(group.members.filter((member) => member.userId).map((member) =>
    String(member.userId._id || member.userId).toLowerCase()
  ));
  if (!members.has(paidBy)) invalid('Payer must be a group member');
  if (allocations.some((participant) => !members.has(participant.userId))) {
    invalid('Participants must be group members');
  }
  if (typeof input.expenseDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.expenseDate)) {
    invalid('Expense date must be a valid YYYY-MM-DD date');
  }
  const expenseDate = new Date(`${input.expenseDate}T00:00:00.000Z`);
  if (Number.isNaN(expenseDate.valueOf()) || expenseDate.toISOString().slice(0, 10) !== input.expenseDate) {
    invalid('Expense date must be a valid YYYY-MM-DD date');
  }
  return { title, description, amountPaise: input.amountPaise, paidBy, participants: allocations, splitType: input.splitType, expenseDate };
}

export async function hasExpenseHistory(groupId, userId) {
  return Boolean(await Expense.exists({
    groupId,
    $or: [{ paidBy: userId }, { 'participants.userId': userId }, { createdBy: userId }]
  }));
}
