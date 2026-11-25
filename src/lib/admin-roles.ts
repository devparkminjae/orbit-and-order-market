import { verifyAdminRole } from './admin-access';

export type RoleAction = 'grant' | 'revoke';

export interface RoleChangeContext {
  callerId: string;
  targetId: string;
  action: RoleAction;
}

export interface RoleChangeDeps {
  isTargetPlayer: (id: string) => Promise<boolean>;
  isTargetAdmin: (id: string) => Promise<boolean>;
  countAdmins: () => Promise<number>;
  grant: (id: string) => Promise<void>;
  revoke: (id: string) => Promise<void>;
}

/**
 * Role changes are authorized on the server before storage is touched.
 * Bots, the caller's own role and the last administrator are protected.
 */
export async function changeManagedRole(
  lookup: () => PromiseLike<{ data: unknown; error: unknown }>,
  ctx: RoleChangeContext,
  deps: RoleChangeDeps,
) {
  if (!await verifyAdminRole(lookup)) throw new Error('Forbidden');
  if (!await deps.isTargetPlayer(ctx.targetId)) throw new Error('Account not found');
  const targetIsAdmin = await deps.isTargetAdmin(ctx.targetId);
  if (ctx.action === 'grant') {
    if (targetIsAdmin) throw new Error('Already administrator');
    await deps.grant(ctx.targetId);
  } else {
    if (!targetIsAdmin) throw new Error('Not an administrator');
    if (ctx.targetId === ctx.callerId) throw new Error('Cannot remove your own administrator role');
    if (await deps.countAdmins() <= 1) throw new Error('Cannot remove the last administrator');
    await deps.revoke(ctx.targetId);
  }
  return { success: true as const, administrator: ctx.action === 'grant' };
}
