import { describe, expect, it, vi } from 'vitest';
import { changeManagedRole } from './admin-roles';

const allow = () => Promise.resolve({ data: true, error: null });
const deny = () => Promise.resolve({ data: false, error: null });

function deps(over: Partial<Parameters<typeof changeManagedRole>[2]> = {}) {
  return {
    isTargetPlayer: vi.fn().mockResolvedValue(true),
    isTargetAdmin: vi.fn().mockResolvedValue(false),
    countAdmins: vi.fn().mockResolvedValue(2),
    grant: vi.fn().mockResolvedValue(undefined),
    revoke: vi.fn().mockResolvedValue(undefined),
    ...over,
  };
}

describe('administrator role changes', () => {
  it('refuses before touching role storage when the caller is not an administrator', async () => {
    const d = deps();
    await expect(changeManagedRole(deny, { callerId: 'caller', targetId: 'target', action: 'grant' }, d)).rejects.toThrow('Forbidden');
    expect(d.grant).not.toHaveBeenCalled();
    expect(d.isTargetPlayer).not.toHaveBeenCalled();
  });
  it('grants administrator access to a player', async () => {
    const d = deps();
    expect(await changeManagedRole(allow, { callerId: 'caller', targetId: 'target', action: 'grant' }, d)).toEqual({ success: true, administrator: true });
    expect(d.grant).toHaveBeenCalledWith('target');
    expect(d.revoke).not.toHaveBeenCalled();
  });
  it('refuses to grant a role the player already has', async () => {
    const d = deps({ isTargetAdmin: vi.fn().mockResolvedValue(true) });
    await expect(changeManagedRole(allow, { callerId: 'caller', targetId: 'target', action: 'grant' }, d)).rejects.toThrow('Already administrator');
    expect(d.grant).not.toHaveBeenCalled();
  });
  it('refuses to change the role of a bot or missing account', async () => {
    const d = deps({ isTargetPlayer: vi.fn().mockResolvedValue(false) });
    await expect(changeManagedRole(allow, { callerId: 'caller', targetId: 'bot', action: 'grant' }, d)).rejects.toThrow('Account not found');
    expect(d.grant).not.toHaveBeenCalled();
  });
  it('removes administrator access from another player', async () => {
    const d = deps({ isTargetAdmin: vi.fn().mockResolvedValue(true) });
    expect(await changeManagedRole(allow, { callerId: 'caller', targetId: 'target', action: 'revoke' }, d)).toEqual({ success: true, administrator: false });
    expect(d.revoke).toHaveBeenCalledWith('target');
  });
  it('refuses to remove the caller own administrator role', async () => {
    const d = deps({ isTargetAdmin: vi.fn().mockResolvedValue(true) });
    await expect(changeManagedRole(allow, { callerId: 'same', targetId: 'same', action: 'revoke' }, d)).rejects.toThrow('Cannot remove your own administrator role');
    expect(d.revoke).not.toHaveBeenCalled();
  });
  it('refuses to remove the last administrator', async () => {
    const d = deps({ isTargetAdmin: vi.fn().mockResolvedValue(true), countAdmins: vi.fn().mockResolvedValue(1) });
    await expect(changeManagedRole(allow, { callerId: 'caller', targetId: 'target', action: 'revoke' }, d)).rejects.toThrow('Cannot remove the last administrator');
    expect(d.revoke).not.toHaveBeenCalled();
  });
  it('refuses to revoke a player who is not an administrator', async () => {
    const d = deps();
    await expect(changeManagedRole(allow, { callerId: 'caller', targetId: 'target', action: 'revoke' }, d)).rejects.toThrow('Not an administrator');
    expect(d.revoke).not.toHaveBeenCalled();
  });
});
