import { toAuthPassword } from './money';
import { verifyAdminRole } from './admin-access';

/** Authorize before touching privileged account services; never return passwords. */
export async function resetManagedPassword(
  lookup: () => PromiseLike<{ data: unknown; error: unknown }>,
  password: string,
  update: (authPassword: string) => Promise<void>,
) {
  if (!await verifyAdminRole(lookup)) throw new Error('Forbidden');
  await update(toAuthPassword(password));
  return { success: true as const };
}