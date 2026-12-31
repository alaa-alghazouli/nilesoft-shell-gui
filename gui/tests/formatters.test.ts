import { describe, expect, it } from 'vitest';
import { formatBytes, formatRelativeTime, formatSpeed, isAutoCheckDue } from '../src/lib/formatters';

describe('Updater formatting and throttle helpers', () => {
  it('formats byte sizes and download speeds cleanly', () => {
    expect(formatBytes(null)).toBe('—');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(12_582_912)).toBe('12.0 MB');
    expect(formatSpeed(0)).toBe('');
    expect(formatSpeed(1024 * 1024 * 2)).toBe('2.0 MB/s');
  });

  it('formats relative timestamps and evaluates auto-check interval', () => {
    expect(formatRelativeTime(null)).toBe('Never');
    expect(formatRelativeTime(new Date().toISOString())).toBe('Just now');
    expect(formatRelativeTime(new Date(Date.now() - 5 * 60_000).toISOString())).toBe('5m ago');
    expect(formatRelativeTime(new Date(Date.now() - 3 * 3600_000).toISOString())).toBe('3h ago');

    expect(isAutoCheckDue(null)).toBe(true);
    expect(isAutoCheckDue('invalid-date')).toBe(true);
    expect(isAutoCheckDue(new Date().toISOString())).toBe(false);
    expect(isAutoCheckDue(new Date(Date.now() - 7 * 3600_000).toISOString())).toBe(true);
  });
});
