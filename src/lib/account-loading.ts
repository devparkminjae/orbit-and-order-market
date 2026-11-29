/** Missing/deleted accounts must not leave a signed-in player waiting forever. */
export function requirePlayerAccount<T>(result: { data: T | null; error: unknown }): T {
  if (result.error) throw new Error('account_load_failed');
  if (!result.data) throw new Error('account_missing');
  return result.data;
}