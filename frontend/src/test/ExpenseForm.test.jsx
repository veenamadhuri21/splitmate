import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ExpenseForm from '../components/expenses/ExpenseForm';
import { createExpense, previewExpense } from '../services/expenseService';

vi.mock('../services/expenseService', () => ({
  createExpense: vi.fn(),
  previewExpense: vi.fn(),
  updateExpense: vi.fn()
}));

describe('expense form', () => {
  it('previews and submits the same expense to the backend', async () => {
    const group = { id: 'group', members: [{ userId: { _id: 'member', name: 'Alex' } }] };
    previewExpense.mockResolvedValue([{ userId: 'member', amountPaise: 123 }]);
    createExpense.mockResolvedValue({ _id: 'expense' });
    const onSaved = vi.fn();
    render(<ExpenseForm group={group} onSaved={onSaved} />);
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Lunch' } });
    fireEvent.change(screen.getByLabelText('Amount (INR)'), { target: { value: '1.23' } });
    fireEvent.change(screen.getByLabelText('Paid by'), { target: { value: 'member' } });
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-12-17' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Alex' }));
    fireEvent.click(screen.getByRole('button', { name: 'Preview split' }));
    expect(await screen.findByText('Alex: INR 1.23')).toBeInTheDocument();
    expect(previewExpense).toHaveBeenCalledWith('group', expect.objectContaining({ amountPaise: 123, splitType: 'equal', participants: [{ userId: 'member' }] }));
    fireEvent.submit(screen.getByRole('button', { name: 'Add expense' }).closest('form'));
    expect(await screen.findByRole('button', { name: 'Add expense' })).toBeInTheDocument();
    expect(createExpense).toHaveBeenCalledWith('group', previewExpense.mock.calls[0][1]);
  });

  it('shows backend preview validation errors', async () => {
    previewExpense.mockRejectedValueOnce({ response: { data: { message: 'Participants must be unique' } } });
    const group = { id: 'group', members: [] };
    render(<ExpenseForm group={group} onSaved={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Amount (INR)'), { target: { value: '1.00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Preview split' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Participants must be unique');
  });
});
