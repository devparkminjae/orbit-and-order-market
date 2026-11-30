import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useT } from './i18n';

it('background effects do not restart on every render because the translator changed', () => {
  const { result, rerender } = renderHook(() => useT());
  const initial = result.current;
  rerender();
  expect(result.current).toBe(initial);
});