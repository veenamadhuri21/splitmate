import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requireExpenseCreator, requireExpenseGroup } from '../middleware/expenseAuthorization.js';
import { getExpense, updateExpense, deleteExpense } from '../controllers/expenseController.js';

const router = Router();
router.use(requireAuth);
router.get('/:expenseId', requireExpenseGroup, getExpense);
router.patch('/:expenseId', requireExpenseGroup, requireExpenseCreator, updateExpense);
router.delete('/:expenseId', requireExpenseGroup, requireExpenseCreator, deleteExpense);
export default router;
