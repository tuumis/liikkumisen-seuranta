// Joukkueen pelaajat valmentajalle (1.12.2026, peluutussuunnitelman vaihe 1): pelinumero, sopivat pelipaikat ja
// taidot kolmella tasolla (kehityskohde, perustaso, vahvuus). Pelaajalista kuuluu oman lapsen joukkueelle, ja oma
// lapsi on listalla aina (nimi ja pelinumero profiilista). Pelipaikat ja taidot ovat valmentajan muistiinpanoja:
// ne eivät näy jakokuvissa eikä penkkilistassa.

import type { FieldPosition, Player, PlayerFoot, PlayerSkill, Profile, SkillLevel } from './types';

export const PLAYER_SKILLS: readonly { id: PlayerSkill; label: string }[] = Object.freeze([
  { id: 'goalkeeping', label: 'Maalivahtipeli' },
  { id: 'defending', label: 'Puolustaminen' },
  { id: 'ballControl', label: 'Pallonhallinta' },
  { id: 'passing', label: 'Syöttäminen' },
  { id: 'finishing', label: 'Maalinteko' },
  { id: 'wingPlay', label: 'Laitapeli' },
  // Erikoisvahvuudet (1.12.2026).
  { id: 'oneVsOne', label: '1v1-hyökkääminen' },
  { id: 'winningBall', label: 'Pallonriisto' },
  { id: 'speed', label: 'Nopeus' },
  { id: 'gameReading', label: 'Pelinluku' },
]);

/** Vahvempi jalka (1.12.2026). */
export const FOOT_LABEL: Readonly<Record<PlayerFoot, string>> = Object.freeze({ right: 'Oikea', left: 'Vasen', both: 'Molemmat' });
export const FOOT_SHORT: Readonly<Record<PlayerFoot, string>> = Object.freeze({ right: 'oikea jalka', left: 'vasen jalka', both: 'molemmat jalat' });

export const SKILL_LEVEL_LABEL: Readonly<Record<SkillLevel | 'basic', string>> = Object.freeze({ develop: 'Kehityskohde', basic: 'Perustaso', strength: 'Vahvuus' });

/** Pelipaikkojen lyhenteet listaan. */
export const POSITION_SHORT: Readonly<Record<FieldPosition, string>> = Object.freeze({ gk: 'MV', def: 'P', mid: 'KK', fwd: 'H' });

const POSITION_ORDER: readonly FieldPosition[] = ['gk', 'def', 'mid', 'fwd'];
const SKILL_IDS = new Set<string>(PLAYER_SKILLS.map((s) => s.id));

export const MAX_PLAYERS = 40;
export const PLAYER_NAME_MAX = 30;
export const PLAYER_NOTE_MAX = 200;
/** Pelimuistiinpanon enimmäispituus (1.1.153). */
export const LINEUP_NOTE_MAX = 400;

export interface PlayerInput {
  /** Oma lapsi: nimi ja pelinumero tulevat profiilista. */
  self?: boolean;
  name?: string;
  number?: number;
  positions?: FieldPosition[];
  skills?: Partial<Record<PlayerSkill, SkillLevel>>;
  foot?: PlayerFoot;
  note?: string;
}

export type PlayerFields = Pick<Player, 'name' | 'positions' | 'skills'> & Partial<Pick<Player, 'self' | 'number' | 'foot' | 'note'>>;

/** Siistitty pelaaja tai virheteksti. */
export function cleanPlayerInput(input: PlayerInput): PlayerFields | string {
  const self = input.self === true;
  const name = self ? '' : (input.name ?? '').trim().replace(/\s+/g, ' ');
  if (!self && !name) return 'Anna pelaajan nimi';
  if (name.length > PLAYER_NAME_MAX) return `Nimi on liian pitkä (enintään ${PLAYER_NAME_MAX} merkkiä)`;
  if (input.number !== undefined && !(Number.isInteger(input.number) && input.number >= 0 && input.number <= 99)) return 'Pelinumero on 0–99';
  const positions = POSITION_ORDER.filter((p) => input.positions?.includes(p));
  const skills: Partial<Record<PlayerSkill, SkillLevel>> = {};
  for (const [k, v] of Object.entries(input.skills ?? {})) if (SKILL_IDS.has(k) && (v === 'strength' || v === 'develop')) skills[k as PlayerSkill] = v;
  const note = (input.note ?? '').trim().slice(0, PLAYER_NOTE_MAX);
  const out: PlayerFields = { name, positions, skills };
  if (self) out.self = true;
  else if (input.number !== undefined) out.number = input.number;
  if (input.foot === 'right' || input.foot === 'left' || input.foot === 'both') out.foot = input.foot;
  if (note) out.note = note;
  return out;
}

/** Pelaajan nimi: oma lapsi profiilista. */
export const playerName = (p: Pick<Player, 'self' | 'name'>, profile: Pick<Profile, 'name'>): string => (p.self ? profile.name : p.name);
/** Pelinumero: oma lapsi profiilista (pelaajakortin numero). */
export const playerNumber = (p: Pick<Player, 'self' | 'number'>, profile: Pick<Profile, 'shirtNumber'>): number | undefined => (p.self ? profile.shirtNumber : p.number);

/** Taitojen yhteenveto, esim. "2 vahvuutta · 1 kehityskohde". */
export function skillSummary(p: Pick<Player, 'skills'>): string {
  const levels = Object.values(p.skills ?? {});
  const s = levels.filter((v) => v === 'strength').length;
  const d = levels.filter((v) => v === 'develop').length;
  return [s ? `${s} ${s === 1 ? 'vahvuus' : 'vahvuutta'}` : '', d ? `${d} ${d === 1 ? 'kehityskohde' : 'kehityskohdetta'}` : ''].filter(Boolean).join(' · ');
}

/** Lista: numerojärjestys (ilman numeroa lopussa), sitten nimi. */
export function sortPlayers<T extends Pick<Player, 'self' | 'name' | 'number'>>(players: T[], profile: Pick<Profile, 'name' | 'shirtNumber'>): T[] {
  return [...players].sort((a, b) => {
    const na = playerNumber(a, profile) ?? 1000;
    const nb = playerNumber(b, profile) ?? 1000;
    return na - nb || playerName(a, profile).localeCompare(playerName(b, profile), 'fi');
  });
}

/** Saman numeron toinen pelaaja (huomautus, ei estä tallennusta). */
export function numberTakenBy(players: Pick<Player, 'id' | 'self' | 'name' | 'number'>[], profile: Pick<Profile, 'name' | 'shirtNumber'>, number: number | undefined, exceptId?: string): string | undefined {
  if (number === undefined) return undefined;
  const other = players.find((p) => p.id !== exceptId && playerNumber(p, profile) === number);
  return other ? playerName(other, profile) : undefined;
}
