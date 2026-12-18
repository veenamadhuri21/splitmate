import Expense from '../models/Expense.js';
import { isValidObjectId, requireGroup } from './groupAuthorization.js';

export function assertExpenseCreator(expense, userId) {
  const creatorId = expense.createdBy?._id || expense.createdBy;
  if (!creatorId || String(creatorId) !== String(userId)) {
    throw Object.assign(new Error('Only the expense creator can edit or delete this expense'), { statusCode: 403 });
  }
}

export function requireExpenseCreator(req, res, next) {
  try {
    assertExpenseCreator(req.expense, req.user._id);
    next();
  } catch (error) {
    next(error);
  }
}

export async function requireExpenseGroup(req, res, next) {
  try {
    if (!isValidObjectId(req.params.expenseId)) {
      throw Object.assign(new Error('Invalid expense ID'), { statusCode: 400 });
    }
    const expense = await Expense.findById(req.params.expenseId);
    if (!expense) throw Object.assign(new Error('Expense not found'), { statusCode: 404 });
    req.expense = expense;
    req.params.groupId = String(expense.groupId);
    return requireGroup(req, res, next);
  } catch (error) {
    next(error);
  }
}
