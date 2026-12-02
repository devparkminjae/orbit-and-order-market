import { verifyAdminRoleRecord } from './admin-access';

export type DeletedCompany = { logoPath: string | null; stockId: string | null };

/** A listed stock keeps showing the company's photo, so only an unlisted company's photo is removed. */
export function orphanedLogoPath(deleted: DeletedCompany): string | null {
  return deleted.stockId ? null : deleted.logoPath;
}

/** Only full administrators may delete a company, listed or not. */
export async function deleteManagedCompanyAs(
  lookup: () => PromiseLike<{ data: { role?: unknown } | null; error: unknown }>,
  remove: () => Promise<DeletedCompany>,
  removeLogo: (path: string) => Promise<void>,
) {
  if (!await verifyAdminRoleRecord(lookup)) throw new Error('Forbidden');
  const deleted = await remove();
  const path = orphanedLogoPath(deleted);
  if (path) await removeLogo(path).catch(() => undefined);
  return { success: true as const };
}
