import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import GroupDetails from '../pages/GroupDetails';
import { getGroup, removeGroupMember } from '../services/groupService';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner' } }) }));
vi.mock('../services/groupService', () => ({
  getGroup: vi.fn(), removeGroupMember: vi.fn(), addGroupMember: vi.fn(), updateGroup: vi.fn()
}));
vi.mock('../components/expenses/ExpenseHistory', () => ({ default: () => null }));
vi.mock('../components/groups/GroupBalances', () => ({ default: () => null }));
vi.mock('../components/settlements/SettlementPanel', () => ({ default: () => null }));

describe('group membership', () => {
  it('lets the owner confirm removal and reflects the backend result', async () => {
    getGroup.mockResolvedValue({
      id: 'group', name: 'Trip', description: '',
      members: [
        { userId: { _id: 'owner', name: 'Owner' }, role: 'owner' },
        { userId: { _id: 'member', name: 'Member' }, role: 'member' }
      ]
    });
    removeGroupMember.mockResolvedValue();
    render(<MemoryRouter initialEntries={['/groups/group']}><Routes>
      <Route path="/groups/:groupId" element={<GroupDetails />} />
    </Routes></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Member' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm removal' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Member removed successfully');
    expect(removeGroupMember).toHaveBeenCalledWith('group', 'member');
    expect(screen.queryByRole('button', { name: 'Remove Member' })).not.toBeInTheDocument();
  });
});
