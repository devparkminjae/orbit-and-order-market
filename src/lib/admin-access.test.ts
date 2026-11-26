import { describe, expect, it } from 'vitest';
import { verifyAdminRole, verifyAdminRoleRecord } from './admin-access';

describe('server administrator authorization', () => {
  it('rejects a regular user even when local account metadata claims is_admin=true', async () => {
    const localAccount = { is_admin: true };
    const serverRole = { data: false, error: null };
    expect(localAccount.is_admin).toBe(true);
    expect(await verifyAdminRole(() => Promise.resolve(serverRole))).toBe(false);
  });
  it('grants access only for an actual administrator role', async () => {
    expect(await verifyAdminRole(() => Promise.resolve({ data: true, error: null }))).toBe(true);
  });
  it('does not grant access on missing or nonboolean role results', async () => {
    for (const data of [null, undefined, 'true', 1, { is_admin: true }]) {
      expect(await verifyAdminRole(() => Promise.resolve({ data, error: null }))).toBe(false);
    }
  });
  it('does not grant access when the role lookup fails', async () => {
    const error = new Error('Role lookup failed');
    await expect(verifyAdminRole(() => Promise.resolve({ data: true, error }))).rejects.toThrow(error);
  });
});

describe('administrator role records', () => {
  it('accepts only an explicit admin role row', async () => {
    expect(await verifyAdminRoleRecord(() => Promise.resolve({ data: { role: 'admin' }, error: null }))).toBe(true);
    expect(await verifyAdminRoleRecord(() => Promise.resolve({ data: { role: 'deputy' }, error: null }))).toBe(false);
    expect(await verifyAdminRoleRecord(() => Promise.resolve({ data: null, error: null }))).toBe(false);
  });

  it('fails closed when the role lookup errors', async () => {
    const error = new Error('role lookup failed');
    await expect(verifyAdminRoleRecord(() => Promise.resolve({ data: null, error }))).rejects.toThrow(error);
  });
});
