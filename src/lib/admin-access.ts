/** Fail closed: only a successful, literal server role result grants access. */
export async function verifyAdminRole(
  lookup: () => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<boolean> {
  const { data, error } = await lookup();
  if (error) throw error;
  return data === true;
}