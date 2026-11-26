import { describe, expect, it, vi } from 'vitest';
import { changeManagedDeputyRole } from './admin-roles';

describe('deputy role management', () => {
  it.each(['player', 'deputy'])('denies a %s assigning or removing deputy roles', async () => {
    const apply = vi.fn();
    await expect(changeManagedDeputyRole(() => Promise.resolve({ data: false, error: null }), apply)).rejects.toThrow('Forbidden');
    expect(apply).not.toHaveBeenCalled();
  });
  it('allows a full administrator to invoke the deputy-only database mutation', async () => {
    const apply = vi.fn().mockResolvedValue(undefined);
    expect(await changeManagedDeputyRole(() => Promise.resolve({ data: true, error: null }), apply)).toEqual({ success: true });
    expect(apply).toHaveBeenCalledOnce();
  });
  it('fails closed on a failed server role check', async () => {
    const apply = vi.fn();
    await expect(changeManagedDeputyRole(() => Promise.resolve({ data: true, error: new Error('Denied') }), apply)).rejects.toThrow('Denied');
    expect(apply).not.toHaveBeenCalled();
  });
});
