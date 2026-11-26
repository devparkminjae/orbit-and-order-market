/** Fail closed: only a successful, literal server role result grants access. */
export async function verifyAdminRole(
  lookup: () => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<boolean> {
  const { data, error } = await lookup();
  if (error) throw error;
  return data === true;
}

/** Read the protected role table directly; it is the source of truth for UI access. */
export async function verifyAdminRoleRecord(
  lookup: () => PromiseLike<{ data: { role?: unknown } | null; error: unknown }>,
): Promise<boolean> {
  const { data, error } = await lookup();
  if (error) throw error;
  return data?.role === 'admin';
}
