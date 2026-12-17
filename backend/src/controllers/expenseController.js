import Expense from '../models/Expense.js';
import { prepareExpense } from '../services/expenseService.js';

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
    const expense = await Expense.create({
      ...prepareExpense(req.body, req.group),
      groupId: req.group._id,
      createdBy: req.user._id
    });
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

export function expenseModificationUnavailable(req, res) {
  res.status(501).json({
    success: false,
    message: 'Expense editing and deletion are unavailable until settlement history can be checked safely'
  });
}
