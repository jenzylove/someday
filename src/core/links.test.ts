import { describe, expect, it } from 'vitest';
import { linkStatus, tallyLinks } from './links';

describe('link checks', () => {
  it('never counts blocked or timed out links as dead', () => {
    expect(linkStatus({ status: 200 })).toBe('alive');
    expect(linkStatus({ status: 301 })).toBe('alive');
    expect(linkStatus({ status: 404 })).toBe('dead');
    expect(linkStatus({ status: 410 })).toBe('dead');
    expect(linkStatus({ error: 'dns' })).toBe('dead');
    expect(linkStatus({ status: 403 })).toBe('blocked');
    expect(linkStatus({ status: 429 })).toBe('blocked');
    expect(linkStatus({ status: 500 })).toBe('blocked');
    expect(linkStatus({ error: 'timeout' })).toBe('blocked');
  });

  it('tallies statuses', () => {
    expect(tallyLinks(['alive', 'dead', 'blocked', 'alive'])).toEqual({ total: 4, alive: 2, dead: 1, blocked: 1 });
  });
});
