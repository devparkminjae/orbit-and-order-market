import { describe, expect, it, vi } from 'vitest';
import { deleteManagedCompanyAs } from './admin-companies';

const admin = () => Promise.resolve({ data: { role: 'admin' }, error: null });

describe('administrator company deletion', () => {
  it.each([null, { role: 'deputy' }])('denies a caller without the administrator role (%o)', async (role) => {
    const remove = vi.fn();
    await expect(deleteManagedCompanyAs(() => Promise.resolve({ data: role, error: null }), remove, vi.fn())).rejects.toThrow('Forbidden');
    expect(remove).not.toHaveBeenCalled();
  });
  it('deletes an unlisted company and removes its photo', async () => {
    const removeLogo = vi.fn().mockResolvedValue(undefined);
    expect(await deleteManagedCompanyAs(admin, () => Promise.resolve({ logoPath: 'u/a.png', stockId: null }), removeLogo)).toEqual({ success: true });
    expect(removeLogo).toHaveBeenCalledWith('u/a.png');
  });
  it('deletes a listed company but keeps the photo its stock still shows', async () => {
    const removeLogo = vi.fn();
    expect(await deleteManagedCompanyAs(admin, () => Promise.resolve({ logoPath: 'u/a.png', stockId: 's1' }), removeLogo)).toEqual({ success: true });
    expect(removeLogo).not.toHaveBeenCalled();
  });
});
