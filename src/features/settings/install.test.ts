import { describe, expect, it } from 'vitest';
import { INSTALL_GUIDE, INSTALL_ORDER, installPlatform } from './install';

describe('asennusohjeet', () => {
  it('laitetyyppi selaimen tunnisteesta', () => {
    expect(installPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148')).toBe('ios');
    // iPad ilmoittaa itsensä Maciksi; kosketus erottaa sen Macista.
    expect(installPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', 5)).toBe('ios');
    expect(installPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', 0)).toBe('desktop');
    expect(installPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8)')).toBe('android');
    expect(installPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/131.0')).toBe('desktop');
  });

  it('jokaiselle laitteelle kolme askelta ja huomautus', () => {
    for (const p of INSTALL_ORDER) {
      expect(INSTALL_GUIDE[p].steps).toHaveLength(3);
      expect(INSTALL_GUIDE[p].note.length).toBeGreaterThan(0);
    }
    expect(INSTALL_GUIDE.ios.note).toContain('ennen omien tietojen lisäämistä');
  });
});
