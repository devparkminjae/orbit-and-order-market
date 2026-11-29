import { expect, it } from 'vitest';
import { requirePlayerAccount } from './account-loading';

it('missing or deleted game accounts exit loading with a recoverable error', () => {
  expect(() => requirePlayerAccount({ data: null, error: null })).toThrow('account_missing');
});
it('failed account reads cannot be treated as an endless pending account', () => {
  expect(() => requirePlayerAccount({ data: null, error: { message: 'network failed' } })).toThrow('account_load_failed');
});
it('successful reads retain the actual player data', () => {
  expect(requirePlayerAccount({ data: { id: 'player', cash: 5000 }, error: null })).toEqual({ id: 'player', cash: 5000 });
});