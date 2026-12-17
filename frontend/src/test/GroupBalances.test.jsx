import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import GroupBalances from '../components/groups/GroupBalances';
import { getSuggestions } from '../services/balanceService';

vi.mock('../services/balanceService', () => ({ getSuggestions: vi.fn() }));

describe('expense-only balances', () => {
  it('shows balances, suggestions, and their limited scope', async () => {
    getSuggestions.mockResolvedValue({
      totalExpensesPaise: 100,
      balances: [
        { userId: 'a', name: 'A', balancePaise: 50 },
        { userId: 'b', name: 'B', balancePaise: -50 }
      ],
      suggestions: [{ fromUser: 'b', toUser: 'a', amountPaise: 50 }]
    });
    render(<GroupBalances groupId="group" revision={0} />);
    expect(screen.getByText('Loading balances...')).toBeInTheDocument();
    expect(await screen.findByText('B to A: INR 0.50')).toBeInTheDocument();
    expect(screen.getByText(/Settlement history is not included/)).toBeInTheDocument();
    expect(screen.getByText('Expense debit: INR 0.50')).toBeInTheDocument();
  });
});
