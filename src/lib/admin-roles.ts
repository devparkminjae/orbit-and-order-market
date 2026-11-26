import { verifyAdminRole } from './admin-access';

/** Only full administrators may assign the publication-only deputy role. */
export async function changeManagedDeputyRole(
  lookup: () => PromiseLike<{ data: unknown; error: unknown }>,
  apply: () => Promise<void>,
) {
  if (!await verifyAdminRole(lookup)) throw new Error('Forbidden');
  await apply();
  return { success: true as const };
}
