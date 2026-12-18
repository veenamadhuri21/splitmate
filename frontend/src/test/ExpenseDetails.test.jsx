import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ExpenseDetails from '../pages/ExpenseDetails';
import { deleteExpense, getExpense, updateExpense } from '../services/expenseService';
import { getGroup } from '../services/groupService';
import { listSettlements } from '../services/settlementService';

const auth = vi.hoisted(() => ({ user: { id: 'creator' } }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../services/expenseService', () => ({
  deleteExpense: vi.fn(), getExpense: vi.fn(), updateExpense: vi.fn(),
  createExpense: vi.fn(), previewExpense: vi.fn()
}));
vi.mock('../services/groupService', () => ({ getGroup: vi.fn() }));
vi.mock('../services/settlementService', () => ({ listSettlements: vi.fn() }));

const expense = {
  _id: 'expense', groupId: 'group', createdBy: 'creator', title: 'Dinner',
  amountPaise: 120000, paidBy: { _id: 'payer', name: 'Payer' },
  splitType: 'equal', expenseDate: '2026-12-17T00:00:00.000Z',
  participants: [
    { userId: { _id: 'creator', name: 'Creator' }, amountPaise: 60000 },
    { userId: { _id: 'payer', name: 'Payer' }, amountPaise: 60000 }
  ]
};

function GroupDestination() {
  return <p role="status">{useLocation().state?.notice}</p>;
}

function renderDetails() {
  return render(<MemoryRouter initialEntries={['/expenses/expense']}><Routes>
    <Route path="/expenses/:expenseId" element={<ExpenseDetails />} />
    <Route path="/groups/:groupId" element={<GroupDestination />} />
  </Routes></MemoryRouter>);
}

describe('expense ownership and modifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.user = { id: 'creator' };
    getExpense.mockResolvedValue(expense);
    getGroup.mockResolvedValue({
      id: 'group', members: ['creator', 'payer', 'third'].map((id) => ({
        userId: { _id: id, name: id === 'creator' ? 'Creator' : id === 'payer' ? 'Payer' : 'Third' }
      }))
    });
    listSettlements.mockResolvedValue([]);
    deleteExpense.mockResolvedValue(undefined);
  });

  it.each(['payer', 'third'])('hides edit and delete controls from non-creator %s', async (id) => {
    auth.user = { id };
    renderDetails();
    await screen.findByRole('heading', { name: 'Dinner' });
    expect(screen.queryByRole('button', { name: 'Edit expense' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete expense' })).not.toBeInTheDocument();
  });

  it('does not infer ownership of a legacy expense from its payer', async () => {
    auth.user = { id: 'payer' };
    getExpense.mockResolvedValue({ ...expense, createdBy: undefined });
    renderDetails();
    await screen.findByRole('heading', { name: 'Dinner' });
    expect(screen.queryByRole('button', { name: 'Edit expense' })).not.toBeInTheDocument();
  });

  it('prepopulates the edit form and submits changed payer and participants before returning to the group', async () => {
    updateExpense.mockResolvedValue({ ...expense, amountPaise: 150001 });
    renderDetails();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit expense' }));
    expect(screen.getByLabelText('Title')).toHaveValue('Dinner');
    expect(screen.getByLabelText('Paid by')).toHaveValue('payer');
    expect(screen.getByRole('checkbox', { name: 'Creator' })).toBeChecked();
    fireEvent.change(screen.getByLabelText('Amount (INR)'), { target: { value: '1500.01' } });
    fireEvent.change(screen.getByLabelText('Paid by'), { target: { value: 'third' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Payer' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Third' }));
    fireEvent.submit(screen.getByRole('button', { name: 'Save changes' }).closest('form'));
    expect(await screen.findByRole('status')).toHaveTextContent('Expense updated successfully');
    expect(updateExpense).toHaveBeenCalledWith('expense', expect.objectContaining({
      amountPaise: 150001, paidBy: 'third', splitType: 'equal',
      participants: [{ userId: 'creator' }, { userId: 'third' }]
    }));
    expect(updateExpense.mock.calls[0][1]).not.toHaveProperty('createdBy');
    expect(updateExpense.mock.calls[0][1]).not.toHaveProperty('groupId');
  });

  it('requires confirmation for deletion, supports cancel, and returns to the group after success', async () => {
    renderDetails();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete expense' }));
    let dialog = screen.getByRole('dialog', { name: 'Delete expense?' });
    expect(dialog).toHaveTextContent("This action will update the group's balances.");
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(deleteExpense).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete expense' }));
    dialog = screen.getByRole('dialog', { name: 'Delete expense?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm deletion' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Expense deleted successfully');
    expect(deleteExpense).toHaveBeenCalledWith('expense');
  });

  it('shows edit validation errors in a modal and retains the entered form values', async () => {
    updateExpense.mockRejectedValueOnce({
      response: { status: 400, data: { message: 'Exact shares must equal the expense total' } }
    });
    renderDetails();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit expense' }));
    fireEvent.change(screen.getByLabelText('Split method'), { target: { value: 'exact' } });
    fireEvent.change(screen.getByLabelText('Creator share in INR'), { target: { value: '1.00' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Save changes' }).closest('form'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Exact shares must equal the expense total');
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.getByLabelText('Creator share in INR')).toHaveValue('1.00');
    expect(screen.getByRole('heading', { name: 'Dinner' })).toBeInTheDocument();
  });

  it('disables modifications when settlements already exist', async () => {
    listSettlements.mockResolvedValue([{ _id: 'settlement' }]);
    renderDetails();
    expect(await screen.findByRole('button', { name: 'Edit expense' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete expense' })).toBeDisabled();
  });

  it('shows a concurrent settlement conflict without deleting or navigating', async () => {
    deleteExpense.mockRejectedValueOnce({
      response: { status: 409, data: { message: 'Expenses cannot be edited or deleted after a settlement' } }
    });
    renderDetails();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete expense' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm deletion' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('after a settlement');
    expect(screen.getByRole('heading', { name: 'Dinner' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete expense' })).toBeDisabled();
  });
});
