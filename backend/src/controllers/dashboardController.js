import { getDashboardSummary } from '../services/dashboardService.js';

export async function dashboardSummary(req, res, next) {
  try {
    const data = await getDashboardSummary(req.user._id);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}
