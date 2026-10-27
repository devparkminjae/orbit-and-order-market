export const AI_MIN_COUNT = 10;
export const AI_MAX_COUNT = 100;
export const AI_INITIAL_CASH = 50000;
export const AI_CASH_OPTIONS = [AI_INITIAL_CASH, 5000, 10000] as const;
export function validAiCount(count: number) {
  return Number.isInteger(count) && count >= AI_MIN_COUNT && count <= AI_MAX_COUNT;
}