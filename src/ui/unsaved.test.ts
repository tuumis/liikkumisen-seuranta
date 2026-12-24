import { afterEach, describe, expect, it, vi } from 'vitest';
import { guardLeave, setLeaveGuard } from './unsaved';

afterEach(() => setLeaveGuard(null));

describe('tallentamattomat muutokset', () => {
  it('ilman vahtia jatketaan heti', () => {
    const go = vi.fn();
    guardLeave(go);
    expect(go).toHaveBeenCalledOnce();
  });
  it('vahti pysäyttää, kunnes se itse jatkaa; poistettu vahti ei enää kysy', () => {
    const go = vi.fn();
    let later: (() => void) | undefined;
    setLeaveGuard((p) => (later = p));
    guardLeave(go);
    expect(go).not.toHaveBeenCalled();
    later!();
    expect(go).toHaveBeenCalledOnce();
    setLeaveGuard(null);
    guardLeave(go);
    expect(go).toHaveBeenCalledTimes(2);
  });
});
