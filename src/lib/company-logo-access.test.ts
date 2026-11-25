import { describe, expect, it, vi } from 'vitest';
import { authorizeCompanyLogo } from './company-logo-access';

describe('company logo access', () => {
  it('lets uploaders read their own unpublished photo', async () => {
    const shared = vi.fn();
    const linked = vi.fn();
    expect(await authorizeCompanyLogo('owner/photo.png', 'owner', linked, async () => 'owner-url', shared)).toBe('owner-url');
    expect(linked).not.toHaveBeenCalled();
    expect(shared).not.toHaveBeenCalled();
  });
  it('denies another player unpublished photos without privileged signing', async () => {
    const shared = vi.fn();
    expect(await authorizeCompanyLogo('owner/private.png', 'player', async () => false, vi.fn(), shared)).toBeNull();
    expect(shared).not.toHaveBeenCalled();
  });
  it('permits a stock-linked photo after checking the reference', async () => {
    const owner = vi.fn();
    const linked = vi.fn(async () => true);
    const shared = vi.fn(async () => 'shared-url');
    expect(await authorizeCompanyLogo('owner/listed.png', 'player', linked, owner, shared)).toBe('shared-url');
    expect(linked).toHaveBeenCalledOnce();
    expect(shared).toHaveBeenCalledOnce();
    expect(owner).not.toHaveBeenCalled();
  });
  it('denies signed-out callers even for stock-linked photos', async () => {
    const linked = vi.fn(async () => true);
    const shared = vi.fn();
    expect(await authorizeCompanyLogo('owner/listed.png', '', linked, vi.fn(), shared)).toBeNull();
    expect(linked).not.toHaveBeenCalled();
    expect(shared).not.toHaveBeenCalled();
  });
  it.each(['owner/../private.png', '/owner/photo.png', 'owner//photo.png', 'owner\\photo.png'])('rejects ambiguous paths: %s', async path => {
    const shared = vi.fn();
    expect(await authorizeCompanyLogo(path, 'player', async () => true, vi.fn(), shared)).toBeNull();
    expect(shared).not.toHaveBeenCalled();
  });
});