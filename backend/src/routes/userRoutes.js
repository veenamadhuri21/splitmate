import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  searchUser,
  userSearchLimiter
} from '../controllers/userController.js';

const router = Router();

router.use(requireAuth);
router.get('/search', userSearchLimiter, searchUser);

export default router;
