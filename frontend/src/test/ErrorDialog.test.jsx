import { StrictMode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ErrorDialog from '../components/ErrorDialog';

describe('error dialog', () => {
  it('displays the message in a dismissible dialog under StrictMode', () => {
    render(<StrictMode><ErrorDialog message="Unable to save expense" /></StrictMode>);
    expect(screen.getByRole('dialog', { name: 'Something went wrong' })).toHaveAttribute('open');
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to save expense');
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the same error again after a new attempt and replaces changed errors', () => {
    const view = render(<ErrorDialog message="Unable to save expense" />);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    view.rerender(<ErrorDialog message="" />);
    view.rerender(<ErrorDialog message="Unable to save expense" />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    view.rerender(<ErrorDialog message="Invalid allocations" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid allocations');
  });
});
