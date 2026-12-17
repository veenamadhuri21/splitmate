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

const router = Router();

router.use(requireAuth);
router.post('/', createGroup);
router.get('/', listGroups);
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
