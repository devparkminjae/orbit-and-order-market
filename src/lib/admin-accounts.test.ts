import { describe, expect, it, vi } from 'vitest';
import { resetManagedPassword } from './admin-accounts';

describe('administrator account management', () => {
  it('denies password changes by a regular user before accessing privileged services', async () => {
    const update = vi.fn();
    await expect(resetManagedPassword(() => Promise.resolve({ data: false, error: null }), 'test-password', update)).rejects.toThrow('Forbidden');
    expect(update).not.toHaveBeenCalled();
  });
  it('denies password changes when the server role check fails', async () => {
    const update = vi.fn();
    await expect(resetManagedPassword(() => Promise.resolve({ data: true, error: new Error('Denied') }), 'test-password', update)).rejects.toThrow('Denied');
    expect(update).not.toHaveBeenCalled();
  });
  it('uses the player login password encoding and returns no credential', async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    const result = await resetManagedPassword(() => Promise.resolve({ data: true, error: null }), 'test-password', update);
    expect(update).toHaveBeenCalledWith('test-password#sisc-pw');
    expect(result).toEqual({ success: true });
  });
});