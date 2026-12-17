import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requireExpenseGroup } from '../middleware/expenseAuthorization.js';
import { getExpense, expenseModificationUnavailable } from '../controllers/expenseController.js';

const router = Router();
router.use(requireAuth);
router.get('/:expenseId', requireExpenseGroup, getExpense);
router.patch('/:expenseId', requireExpenseGroup, expenseModificationUnavailable);
router.delete('/:expenseId', requireExpenseGroup, expenseModificationUnavailable);
export default router;
