import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import Landing from '../pages/Landing';

describe('Landing page', () => {
  it('renders the SplitMate title', () => {
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('heading', { name: 'SplitMate' })
    ).toBeInTheDocument();
  });
});
