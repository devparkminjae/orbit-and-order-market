import { readFileSync } from 'node:fs';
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
  it('delists the stock of a listed company and cancels its open orders in the same deletion', () => {
    const sql = readFileSync('drizzle/migrations/0049_delist_stock_on_company_delete.sql', 'utf8');
    expect(sql).toContain('update stocks set delisted = true where id = c.stock_id');
    expect(sql).toContain('perform public._cancel_order(o.id, o.user_id)');
    expect(sql.indexOf('is_admin(auth.uid())')).toBeLessThan(sql.indexOf('delisted = true'));
  });
});
