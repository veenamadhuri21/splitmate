import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SettlementPanel from '../components/settlements/SettlementPanel';
import { listSettlements, recordSettlement } from '../services/settlementService';

vi.mock('../services/settlementService', () => ({
  listSettlements: vi.fn(),
  recordSettlement: vi.fn()
}));

describe('settlement retry', () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('reuses the submission key after an uncertain response and remount', async () => {
    vi.stubGlobal('crypto', { randomUUID: () => 'settlement-key-test-0001' });
    listSettlements.mockResolvedValue([]);
    recordSettlement.mockRejectedValueOnce(new Error('Network failed')).mockResolvedValueOnce({});
    const group = {
      id: 'group-one',
      members: [
        { userId: { _id: 'a', name: 'A' } },
        { userId: { _id: 'b', name: 'B' } }
      ]
    };
    const onRecorded = vi.fn();
    const view = render(<SettlementPanel group={group} currentUserId="user-one" revision={0} onRecorded={onRecorded} />);
    fireEvent.change(screen.getByLabelText('From'), { target: { value: 'a' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: 'b' } });
    fireEvent.change(screen.getByLabelText('Amount (INR)'), { target: { value: '1.00' } });
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-12-17' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Record settlement' }).closest('form'));
    expect(await screen.findByText('Network failed')).toBeInTheDocument();
    view.unmount();
    render(<SettlementPanel group={group} currentUserId="user-one" revision={0} onRecorded={onRecorded} />);
    fireEvent.submit(screen.getByRole('button', { name: 'Retry submission' }).closest('form'));
    await waitFor(() => expect(onRecorded).toHaveBeenCalledOnce());
    expect(recordSettlement).toHaveBeenCalledTimes(2);
    expect(recordSettlement.mock.calls[0][1]).toEqual(recordSettlement.mock.calls[1][1]);
    expect(sessionStorage.getItem('splitmate:settlement:user-one:group-one')).toBeNull();
  });
});
