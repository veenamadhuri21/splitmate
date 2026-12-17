import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  requireGroup,
  requireGroupOwner
} from '../middleware/groupAuthorization.js';
import {
  addGroupMember,
  createGroup,
  getGroupDetails,
  listGroups,
  removeGroupMember,
  updateGroup
} from '../controllers/groupController.js';
import { createExpense, listExpenses, previewExpense } from '../controllers/expenseController.js';
import { getBalances, getSuggestions } from '../controllers/balanceController.js';
import { createSettlement, listSettlements } from '../controllers/settlementController.js';

const router = Router();

router.use(requireAuth);
router.post('/', createGroup);
router.get('/', listGroups);
router.get('/:groupId/balances', requireGroup, getBalances);
router.get('/:groupId/suggestions', requireGroup, getSuggestions);
router.get('/:groupId/settlements', requireGroup, listSettlements);
router.post('/:groupId/settlements', requireGroup, createSettlement);
router.get('/:groupId/expenses', requireGroup, listExpenses);
router.post('/:groupId/expenses/preview', requireGroup, previewExpense);
router.post('/:groupId/expenses', requireGroup, createExpense);
router.get('/:groupId', requireGroup, getGroupDetails);
router.patch('/:groupId', requireGroup, requireGroupOwner, updateGroup);
router.post('/:groupId/members', requireGroup, requireGroupOwner, addGroupMember);
router.delete(
  '/:groupId/members/:userId',
  requireGroup,
  requireGroupOwner,
  removeGroupMember
);

export default router;
