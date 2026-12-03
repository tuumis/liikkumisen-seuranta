import { describe, expect, it } from 'vitest';
import { clockText } from './clock';

describe('clockText', () => {
  it('suomalainen muoto ilman etunollaa', () => {
    expect(clockText('09:30')).toBe('9.30');
    expect(clockText('17:05')).toBe('17.05');
    expect(clockText('00:15')).toBe('0.15');
    expect(clockText(undefined)).toBeUndefined();
  });
});
