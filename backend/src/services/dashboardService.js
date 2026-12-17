import Group from '../models/Group.js';
import Expense from '../models/Expense.js';
import Settlement from '../models/Settlement.js';
import { calculateBalances } from './balanceService.js';
import { withSnapshot } from './groupTransaction.js';

function safeTotal(value) {
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw Object.assign(new Error('Dashboard total exceeds the safe integer range'), { statusCode: 422 });
  }
  return Number(value);
}

export function summarizeDashboard(userId, groups, expenses, settlements) {
  const groupData = new Map(groups.map((group) => [String(group._id), {
    group, expenses: [], settlements: []
  }]));
  for (const expense of expenses) {
    if (!(expense.expenseDate instanceof Date) || Number.isNaN(expense.expenseDate.valueOf())) {
      throw Object.assign(new Error('Financial data is inconsistent: invalid expense date'), { statusCode: 422 });
    }
    groupData.get(String(expense.groupId)).expenses.push(expense);
  }
  for (const settlement of settlements) groupData.get(String(settlement.groupId)).settlements.push(settlement);

  let owes = 0n;
  let owed = 0n;
  for (const { group, expenses: groupExpenses, settlements: groupSettlements } of groupData.values()) {
    const balance = calculateBalances(group.members, groupExpenses, groupSettlements)
      .balances.find((entry) => entry.userId === String(userId));
    if (!balance) {
      throw Object.assign(new Error('Dashboard group membership is inconsistent'), { statusCode: 422 });
    }
    if (balance.balancePaise < 0) owes += BigInt(-balance.balancePaise);
    if (balance.balancePaise > 0) owed += BigInt(balance.balancePaise);
  }

  const names = new Map();
  for (const group of groups) {
    for (const member of group.members) {
      if (member.userId) names.set(String(member.userId._id), member.userId.name);
    }
  }
  const nameOf = (id) => names.get(String(id)) || 'Unknown user';
  return {
    totalOwesPaise: safeTotal(owes),
    totalOwedPaise: safeTotal(owed),
    groupCount: groups.length,
    groups: groups.map((group) => ({ id: String(group._id), name: group.name })),
    recentExpenses: expenses.slice(0, 5).map((expense) => ({
      id: String(expense._id),
      groupId: String(expense.groupId),
      groupName: groupData.get(String(expense.groupId)).group.name,
      title: expense.title,
      amountPaise: expense.amountPaise,
      date: expense.expenseDate,
      paidBy: nameOf(expense.paidBy)
    })),
    recentSettlements: settlements.slice(0, 5).map((settlement) => ({
      id: String(settlement._id),
      groupId: String(settlement.groupId),
      groupName: groupData.get(String(settlement.groupId)).group.name,
      amountPaise: settlement.amountPaise,
      date: settlement.settlementDate,
      fromUser: nameOf(settlement.fromUser),
      toUser: nameOf(settlement.toUser)
    }))
  };
}

export async function getDashboardSummary(userId) {
  return withSnapshot(async (session) => {
    const groups = await Group.find({ 'members.userId': userId })
      .session(session).populate('members.userId', 'name').sort({ updatedAt: -1 }).lean();
    const groupIds = groups.map((group) => group._id);
    const expenses = await Expense.find({ groupId: { $in: groupIds } })
      .session(session).sort({ expenseDate: -1, _id: -1 }).lean();
    const settlements = await Settlement.find({ groupId: { $in: groupIds } })
      .session(session).sort({ settlementDate: -1, _id: -1 }).lean();
    return summarizeDashboard(userId, groups, expenses, settlements);
  });
}
