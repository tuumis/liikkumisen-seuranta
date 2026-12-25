import { describe, expect, it } from 'vitest';
import { QUICK_ADULT_ACTIVITIES, QUICK_HOBBIES } from '../domain/quickCheck';
import { KIND_ICON } from '../domain/monthCalendar';
import { BUILT_IN_ACTIVITY_TYPES } from '../seed/activityTypes';
import { ART, artOfEmoji, artOfType, TILE_COLOR, type ArtName } from './artwork';
import { COLOR_ART } from './artworkColor';
import { ART_STYLES, DEFAULT_ART_STYLE, getArtStyle } from './theme';

describe('omat kuvat', () => {
  it('jokaisella sisäänrakennetulla lajilla on oma kuva', () => {
    expect(BUILT_IN_ACTIVITY_TYPES.filter((t) => !artOfType(t)).map((t) => t.name)).toEqual([]);
  });
  it('pikatestin lajeilla ja kalenterin tapahtumilla on oma kuva', () => {
    expect([...[...QUICK_HOBBIES, ...QUICK_ADULT_ACTIVITIES].map((h) => h.icon), ...Object.values(KIND_ICON)].filter((e) => !artOfEmoji(e))).toEqual([]);
  });
  it('käyttäjän lisäämän lajin emoji ja kuva säilyvät', () => {
    expect(artOfType({ icon: '🏃', builtIn: false })).toBeUndefined();
    expect(artOfType({ icon: '🏃' })).toBeUndefined();
    expect(artOfType({ icon: '🏃', builtIn: true, image: 'data:image/jpeg;base64,x' })).toBeUndefined();
  });
  it('väriruudun valkoinen viiva erottuu jokaisesta väristä (vähintään 3:1)', () => {
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (const name of Object.keys(ART) as ArtName[]) expect(1.05 / (lum(TILE_COLOR[name]) + 0.05), name).toBeGreaterThanOrEqual(3);
  });
  it('oletustyyli on kaksivärinen, kun laitteella ei ole valintaa', () => {
    expect(getArtStyle()).toBe(DEFAULT_ART_STYLE);
    expect(DEFAULT_ART_STYLE).toBe('duo');
    expect(ART_STYLES.map((s) => s.id)).toEqual(['duo', 'line', 'tile', 'emoji', 'comic', 'sticker']);
  });
  it('jokaisesta kuvasta on monivärinen versio, jonka kerrokset ovat kelvollisia', () => {
    expect(Object.keys(COLOR_ART).sort()).toEqual(Object.keys(ART).sort());
    for (const [name, layers] of Object.entries(COLOR_ART)) {
      expect(layers.length, name).toBeGreaterThanOrEqual(2);
      for (const [color, d, w] of layers) {
        expect(color, name).toMatch(/^#[0-9a-f]{6}$/);
        expect(d, name).toMatch(/^M[MmLlHhVvCcSsQqTtAaZz0-9.,\s-]+$/);
        expect(d.slice(1), name).not.toMatch(/m/);
        if (w !== undefined) expect(w, name).toBeGreaterThan(0);
      }
    }
  });
  it('polut ovat kelvollisia ja alkavat aina absoluuttisella siirtymällä', () => {
    // Yhdistetyssä polussa suhteellinen m siirtyisi edellisen osan lopusta väärään kohtaan.
    for (const [name, a] of Object.entries(ART))
      for (const d of [a.fill, a.line, a.thin ?? 'M0 0']) {
        expect(d, name).toMatch(/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s-]+$/);
        expect(d.slice(1), name).not.toMatch(/m/);
      }
  });
});
