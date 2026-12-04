import { expect, it } from 'vitest';
import { spectatorReadSchema } from './spectator';

const stock = '11111111-1111-4111-8111-111111111111';
it('spectators can only request the public read kinds', () => {
  expect(spectatorReadSchema.safeParse({ kind: 'book', stock }).success).toBe(true);
  for (const kind of ['orders', 'holdings', 'accounts', 'place_order']) expect(spectatorReadSchema.safeParse({ kind, stock }).success).toBe(false);
});
it('spectator chart requests stay within the chart ranges the app shows', () => {
  expect(spectatorReadSchema.safeParse({ kind: 'candles', stock, bucket: 86400, count: 19 }).success).toBe(true);
  expect(spectatorReadSchema.safeParse({ kind: 'candles', stock, bucket: 1, count: 39 }).success).toBe(false);
  expect(spectatorReadSchema.safeParse({ kind: 'candles', stock, bucket: 360, count: 5000 }).success).toBe(false);
});
