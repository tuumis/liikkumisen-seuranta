import { describe, expect, it } from 'vitest';
import { QUICK_ADULT_ACTIVITIES, QUICK_HOBBIES } from '../domain/quickCheck';
import { KIND_ICON } from '../domain/monthCalendar';
import { BUILT_IN_ACTIVITY_TYPES } from '../seed/activityTypes';
import { ART, artOfEmoji, artOfType } from './artwork';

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
  it('polut ovat kelvollisia ja alkavat aina absoluuttisella siirtymällä', () => {
    // Yhdistetyssä polussa suhteellinen m siirtyisi edellisen osan lopusta väärään kohtaan.
    for (const [name, a] of Object.entries(ART))
      for (const d of [a.fill, a.line, a.thin ?? 'M0 0']) {
        expect(d, name).toMatch(/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s-]+$/);
        expect(d.slice(1), name).not.toMatch(/m/);
      }
  });
});
