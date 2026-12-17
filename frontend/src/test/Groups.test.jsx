import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import Groups from '../pages/Groups';
import { createGroup, getGroups } from '../services/groupService';

vi.mock('../services/groupService', () => ({ createGroup: vi.fn(), getGroups: vi.fn() }));

describe('groups', () => {
  it('creates a group through the service and opens it', async () => {
    getGroups.mockResolvedValue([]);
    createGroup.mockResolvedValue({ id: 'group-one' });
    render(<MemoryRouter initialEntries={['/groups']}><Routes>
      <Route path="/groups" element={<Groups />} />
      <Route path="/groups/:groupId" element={<p>Group details</p>} />
    </Routes></MemoryRouter>);
    await screen.findByText('You have not joined any groups.');
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Trip' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Create group' }).closest('form'));
    expect(await screen.findByText('Group details')).toBeInTheDocument();
    expect(createGroup).toHaveBeenCalledWith({ name: 'Trip', description: '' });
  });
});
