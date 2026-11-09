export function canSaveTreemap(admin: boolean, name: string, stockIds: string[]): boolean {
  return admin && name.trim().length >= 2 && name.trim().length <= 40 && stockIds.length > 0 && new Set(stockIds).size === stockIds.length;
}