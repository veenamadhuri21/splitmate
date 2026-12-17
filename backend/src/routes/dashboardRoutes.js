import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { dashboardSummary } from '../controllers/dashboardController.js';

const router = Router();
router.get('/summary', requireAuth, dashboardSummary);
export default router;
