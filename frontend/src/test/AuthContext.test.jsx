import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { getCurrentUser } from '../services/authService';

vi.mock('../services/api', () => ({
  default: { interceptors: { response: { use: vi.fn(() => 1), eject: vi.fn() } } }
}));
vi.mock('../services/authService', () => ({
  getCurrentUser: vi.fn(), loginUser: vi.fn(), logoutUser: vi.fn(), registerUser: vi.fn()
}));

function Session() {
  const { user, loading, authError, retrySession } = useAuth();
  if (loading) return <p>Checking session</p>;
  if (authError) return <div><p role="alert">{authError}</p><button onClick={retrySession}>Retry</button></div>;
  return <p>{user ? user.name : 'Signed out'}</p>;
}

describe('session restoration', () => {
  it('restores a user and distinguishes network errors from logout', async () => {
    getCurrentUser.mockRejectedValueOnce(new Error('Network failed')).mockResolvedValueOnce({ id: '1', name: 'Alex' });
    render(<AuthProvider><Session /></AuthProvider>);
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to verify your session');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Alex')).toBeInTheDocument();
  });
});
