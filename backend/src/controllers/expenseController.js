import Expense from '../models/Expense.js';
import { prepareExpense } from '../services/expenseService.js';
import Settlement from '../models/Settlement.js';
import { withGroupTransaction } from '../services/groupTransaction.js';
import { getCurrentBalances } from '../services/balanceService.js';
import { assertExpenseCreator } from '../middleware/expenseAuthorization.js';

const userFields = 'name email';

export async function listExpenses(req, res, next) {
  try {
    const expenses = await Expense.find({ groupId: req.group._id })
      .populate('paidBy', userFields)
      .populate('participants.userId', userFields)
      .sort({ expenseDate: -1, _id: -1 });
    res.json({ success: true, data: expenses });
  } catch (error) {
    next(error);
  }
}

export function previewExpense(req, res, next) {
  try {
    const expense = prepareExpense(req.body, req.group);
    res.json({ success: true, data: expense.participants });
  } catch (error) {
    next(error);
  }
}

export async function createExpense(req, res, next) {
  try {
    const expense = await withGroupTransaction(req.group._id, req.user._id, async (group, session) => {
      const item = new Expense({
        ...prepareExpense(req.body, group),
        groupId: group._id,
        createdBy: req.user._id
      });
      await item.save({ session });
      await getCurrentBalances(group, session);
      return item;
    }, { write: true });
    expense.$session(null);
    await expense.populate('paidBy', userFields);
    await expense.populate('participants.userId', userFields);
    res.status(201).json({ success: true, data: expense });
  } catch (error) {
    next(error);
  }
}

export async function getExpense(req, res, next) {
  try {
    await req.expense.populate('paidBy', userFields);
    await req.expense.populate('participants.userId', userFields);
    res.json({ success: true, data: req.expense });
  } catch (error) {
    next(error);
  }
}

async function editableExpense(req, work) {
  return withGroupTransaction(req.group._id, req.user._id, async (group, session) => {
    const expense = await Expense.findOne({ _id: req.expense._id, groupId: group._id }).session(session);
    if (!expense) throw Object.assign(new Error('Expense not found'), { statusCode: 404 });
    assertExpenseCreator(expense, req.user._id);
    if (await Settlement.exists({ groupId: group._id }).session(session)) {
      throw Object.assign(new Error('Expenses cannot be edited or deleted after a settlement'), { statusCode: 409 });
    }
    return work(expense, group, session);
  }, { write: true });
}

export async function updateExpense(req, res, next) {
  try {
    const fields = ['title', 'description', 'amountPaise', 'paidBy', 'participants', 'splitType', 'expenseDate'];
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) ||
        Object.keys(req.body).length === 0 || Object.keys(req.body).some((key) => !fields.includes(key))) {
      throw Object.assign(new Error('Invalid expense update'), { statusCode: 400 });
    }
    const expense = await editableExpense(req, async (item, group, session) => {
      if (req.body.splitType && req.body.splitType !== item.splitType && !req.body.participants) {
        throw Object.assign(new Error('Participants are required when changing split type'), { statusCode: 400 });
      }
      const current = {
        title: item.title,
        description: item.description,
        amountPaise: item.amountPaise,
        paidBy: String(item.paidBy),
        participants: item.participants.map((participant) => ({
          userId: String(participant.userId),
          amountPaise: participant.amountPaise,
          percentageBasisPoints: participant.percentageBasisPoints
        })),
        splitType: item.splitType,
        expenseDate: item.expenseDate.toISOString().slice(0, 10)
      };
      Object.assign(item, prepareExpense({ ...current, ...req.body }, group));
      await item.save({ session });
      await getCurrentBalances(group, session);
      return item;
    });
    expense.$session(null);
    await expense.populate('paidBy', userFields);
    await expense.populate('participants.userId', userFields);
    res.json({ success: true, data: expense });
  } catch (error) {
    next(error);
  }
}

export async function deleteExpense(req, res, next) {
  try {
    await editableExpense(req, async (expense, group, session) => {
      await expense.deleteOne({ session });
      await getCurrentBalances(group, session);
    });
    res.json({ success: true, message: 'Expense deleted successfully' });
  } catch (error) {
    next(error);
  }
}
