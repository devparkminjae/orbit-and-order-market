export const ASSET_QUARTERS = 8;
export const MAX_ASSETS = 1e18;
export type AssetReport = { quarter: number; assets: number };

/** Percentage change against the previous quarter; null when there is nothing to compare with. */
export function assetChangePct(previous: number | null | undefined, current: number): number | null {
  if (previous == null || !(previous > 0)) return null;
  return Math.round((current / previous - 1) * 10000) / 100;
}

/** The newest eight quarters, oldest first, for the line graph. */
export function recentQuarters(rows: AssetReport[]): AssetReport[] {
  return [...rows].sort((a, b) => a.quarter - b.quarter).slice(-ASSET_QUARTERS);
}

export function validAssets(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= MAX_ASSETS;
}
