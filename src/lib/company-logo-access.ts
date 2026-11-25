export async function authorizeCompanyLogo(
  path: string,
  userId: string,
  isStockLinked: () => Promise<boolean>,
  signOwner: () => Promise<string | null>,
  signShared: () => Promise<string | null>,
): Promise<string | null> {
  if (!userId || !path || path.startsWith('/') || path.includes('\\') || path.split('/').some(part => !part || part === '.' || part === '..')) return null;
  if (path.split('/')[0] === userId) return signOwner();
  if (!await isStockLinked()) return null;
  return signShared();
}