import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import Dashboard from '../pages/Dashboard';
import { getDashboardSummary } from '../services/dashboardService';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { name: 'Alex' } }) }));
vi.mock('../services/dashboardService', () => ({ getDashboardSummary: vi.fn() }));

describe('dashboard', () => {
  it('loads real summary values and empty states', async () => {
    getDashboardSummary.mockResolvedValue({
      totalOwesPaise: 123, totalOwedPaise: 450, groupCount: 0,
      groups: [], recentExpenses: [], recentSettlements: []
    });
    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    expect(screen.getByText('Loading dashboard...')).toBeInTheDocument();
    expect(await screen.findByText('INR 1.23')).toBeInTheDocument();
    expect(screen.getByText('INR 4.50')).toBeInTheDocument();
    expect(screen.getByText('No recorded settlements.')).toBeInTheDocument();
  });

  it('shows network errors instead of zero values', async () => {
    getDashboardSummary.mockRejectedValueOnce(new Error('Network failed'));
    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load your dashboard');
    expect(screen.queryByText('You owe')).not.toBeInTheDocument();
  });
});
