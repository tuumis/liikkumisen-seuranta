// Päiväkirjan vienti Exceliin (15.12.2026): ne merkinnät, jotka osuvat hakuun ja suodattimiin, CSV-tiedostona.
// Rivi per treeni tai peli; turnauksen ja harjoituspelin jokainen peli omana rivinään (kuten Taulukko-näkymässä).
// Kerran yhteiset tiedot (kesto, arvio, kommentti) vain ensimmäisellä rivillä, jotta summat eivät tuplaannu.

import { LEVEL_LABEL, OUTCOME_LABEL, outcomeOf, POSITION_LABEL } from '../../domain/football';
import { toCsv } from '../../domain/csv';
import type { ActivityType, FootballDetails, FootballKind, PlayedState, Session } from '../../domain/types';
import { ENJOYMENT_LABEL, focusTagLabel } from '../../ui/labels';

export type DiaryCsvEntry = { s: Session; t?: ActivityType; d?: FootballDetails; self?: Session };

const KIND_FI: Record<FootballKind, string> = { training: 'Treeni', game: 'Peli', tournament: 'Turnaus', friendly: 'Harjoituspeli' };
const PLAYED_FI: Record<PlayedState, string> = { full: 'koko peli', part: 'osan', none: 'ei pelannut' };

const fiDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${Number(d)}.${Number(m)}.${y}`;
};

export const DIARY_CSV_HEADER = [
  'Päivä',
  'Tyyppi',
  'Laji',
  'Tapahtuma',
  'Peli nro',
  'Oma joukkue',
  'Vastustaja',
  'Tehdyt',
  'Päästetyt',
  'Tulos',
  'Kesto min',
  'Omatoiminen min',
  'Pelatut min',
  'Pelasi',
  'Pelaajan maalit',
  'Pelipaikka',
  'Taso',
  'Pelimuoto',
  'Arvio (1–5)',
  'Viihtyminen',
  'Harjoitellut asiat',
  'Kommentti',
  'Pelin kommentti',
  'Muistiinpano',
];

/** Merkinnät uusimmasta vanhimpaan, kuten päiväkirjassa. */
export function diaryCsv(entries: DiaryCsvEntry[]): string {
  const rows: (string | number | undefined)[][] = [];
  for (const { s, t, d, self } of entries) {
    const kind = t?.footballKind;
    const fd = d && !d.deletedAt ? d : undefined;
    const selfMin = self ? (self.selfBeforeMin ?? 0) + (self.selfAfterMin ?? 0) || self.durationMin : undefined;
    const common = (first: boolean) => ({
      kesto: first ? s.durationMin : undefined,
      self: first ? selfMin : undefined,
      rating: first ? fd?.parentRating : undefined,
      enjoyment: first && fd?.enjoyment ? ENJOYMENT_LABEL[fd.enjoyment] : undefined,
      tags: first ? fd?.focusTags.map((x) => focusTagLabel(x)).join(', ') : undefined,
      comment: first ? fd?.ratingNote : undefined,
      note: first ? s.note : undefined,
    });
    const base = [fiDate(s.date), kind ? KIND_FI[kind] : 'Jalkapallo', `${s.label ? `${s.label} · ` : ''}${t?.name ?? 'Jalkapallo'}`, fd?.eventName];
    const games = (kind === 'tournament' || kind === 'friendly') && fd?.games?.length ? fd.games : undefined;
    if (games) {
      games.forEach((g, i) => {
        const c = common(i === 0);
        const o = outcomeOf(g.goalsFor, g.goalsAgainst);
        rows.push([
          ...base,
          i + 1,
          fd?.team,
          g.opponent,
          g.goalsFor,
          g.goalsAgainst,
          o && kind !== 'friendly' ? OUTCOME_LABEL[o] : undefined,
          c.kesto,
          c.self,
          g.playedMin,
          g.played ? PLAYED_FI[g.played] : undefined,
          g.playerGoals,
          i === 0 ? fd?.positions?.map((p) => POSITION_LABEL[p]).join(', ') : undefined,
          fd?.level ? LEVEL_LABEL[fd.level] : undefined,
          fd?.format,
          c.rating,
          c.enjoyment,
          c.tags,
          c.comment,
          g.note,
          c.note,
        ]);
      });
      continue;
    }
    const c = common(true);
    const o = kind === 'game' && fd ? outcomeOf(fd.goalsFor, fd.goalsAgainst) : undefined;
    rows.push([
      ...base,
      undefined,
      fd?.team,
      fd?.opponent,
      kind === 'training' ? undefined : fd?.goalsFor,
      kind === 'training' ? undefined : fd?.goalsAgainst,
      o ? OUTCOME_LABEL[o] : undefined,
      c.kesto,
      c.self,
      s.playedMin,
      fd?.played ? PLAYED_FI[fd.played] : undefined,
      fd?.playerGoals,
      fd?.positions?.map((p) => POSITION_LABEL[p]).join(', '),
      fd?.level ? LEVEL_LABEL[fd.level] : undefined,
      fd?.format,
      c.rating,
      c.enjoyment,
      c.tags,
      c.comment,
      fd?.games?.map((g) => g.note).filter(Boolean).join(' · ') || undefined,
      c.note,
    ]);
  }
  return toCsv([DIARY_CSV_HEADER, ...rows]);
}

/** Tiedostonimi: profiilin nimi ja päivä, ei erikoismerkkejä. */
export const diaryCsvName = (profileName: string, today: string) => `paivakirja-${profileName.replace(/[^\p{L}\p{N}_-]+/gu, '_')}-${today}.csv`;
