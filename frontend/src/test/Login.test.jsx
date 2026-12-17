import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi, describe, expect, it } from 'vitest';
import Login from '../pages/Login';

const login = vi.hoisted(() => vi.fn());
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    login
  })
}));

describe('Login page', () => {
  it('renders the login form', () => {
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('heading', { name: 'Log in' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log in' })).toBeInTheDocument();
  });

  it('submits credentials and displays API errors', async () => {
    login.mockRejectedValueOnce({ response: { data: { message: 'Invalid email or password' } } });
    render(<MemoryRouter><Login /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Log in' }).closest('form'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(login).toHaveBeenCalledWith({ email: 'user@example.com', password: 'password123' });
  });
});
