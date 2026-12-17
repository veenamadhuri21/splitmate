import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const getSummary = vi.hoisted(() => vi.fn());
vi.mock('../src/services/dashboardService.js', () => ({ getDashboardSummary: getSummary }));
vi.mock('../src/middleware/authMiddleware.js', () => ({
  requireAuth: (req, res, next) => {
    if (!req.get('x-test-user')) return res.status(401).json({ success: false });
    req.user = { _id: req.get('x-test-user') };
    next();
  },
  createAuthCookie: vi.fn(),
  signAuthToken: vi.fn()
}));
import { createApp } from '../src/app.js';

describe('dashboard API', () => {
  it('requires authentication and returns the user summary', async () => {
    const app = createApp();
    expect((await request(app).get('/api/dashboard/summary')).status).toBe(401);
    getSummary.mockResolvedValue({ groupCount: 1 });
    const result = await request(app).get('/api/dashboard/summary').set('x-test-user', 'user-id');
    expect(result.status).toBe(200);
    expect(getSummary).toHaveBeenCalledWith('user-id');
    expect(result.body.data.groupCount).toBe(1);
  });
});
