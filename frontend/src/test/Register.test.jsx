import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import Register from '../pages/Register';

const register = vi.hoisted(() => vi.fn());
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: null, register })
}));

describe('registration', () => {
  it('submits registration fields and displays validation errors', async () => {
    register.mockRejectedValueOnce({ response: { data: { message: 'Email already exists' } } });
    render(<MemoryRouter><Register /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Alex' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alex@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Register' }).closest('form'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email already exists');
    expect(register).toHaveBeenCalledWith({ name: 'Alex', email: 'alex@example.com', password: 'password123' });
  });
});
