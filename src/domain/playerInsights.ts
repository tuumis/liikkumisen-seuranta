// Pelaajan huomiot (2.12.2026): sovellus päättelee merkityistä tiedoista lyhyitä vinkkejä valmentajalle.
// - Luonteva linja vahvuuksista samoin painoin kuin peluutuksessa (päälinja +2, sivulinja +1, ks. SKILL_LINES).
// - Vahvempi jalka ja laitapaikka: keskittäminen omalta puolelta tai sisään kääntyminen vastakkaiselta laidalta.
// - Kehityskohde, joka on oman pelipaikan päätaito.
// Huomiot ovat ehdotuksia: ne eivät muuta tallennettuja tietoja eivätkä peluutusta.

import { POSITION_LABEL } from './football';
import { SKILL_LINES, type Line } from './lineup';
import { PLAYER_SKILLS } from './players';
import type { FieldPosition, Player, PlayerSkill } from './types';

/** Käänteisen laiturin selitys valinnan alle. */
export const invertedHint = (foot: 'left' | 'right'): string =>
  `Keskikentällä ja hyökkäyksessä ${foot === 'left' ? 'oikealla' : 'vasemmalla'} laidalla, josta ${foot === 'left' ? 'vasenjalkainen' : 'oikeajalkainen'} kääntyy sisään laukaukseen tai syöttöön. Kenttäkuvat ja taulu sijoittavat pelaajan sinne; puolustuksessa pelaaja pysyy oman jalkansa puolella.`;

export type PlayerInsight = { kind: 'line' | 'foot' | 'develop'; text: string };

const LINES: readonly Line[] = ['def', 'mid', 'fwd'];
const label = (id: PlayerSkill) => PLAYER_SKILLS.find((s) => s.id === id)?.label.toLowerCase() ?? id;
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ja ${xs[xs.length - 1]}`);

/** Vahvuuksien perusteella luontevimmat linjat (vähintään yksi päätaito) ja niihin vaikuttavat vahvuudet. */
export function strongLines(p: Pick<Player, 'skills'>): { lines: FieldPosition[]; skills: PlayerSkill[] } {
  const strengths = (Object.keys(p.skills) as PlayerSkill[]).filter((k) => p.skills[k] === 'strength');
  if (strengths.includes('goalkeeping')) return { lines: ['gk'], skills: ['goalkeeping'] };
  const score: Record<Line, number> = { def: 0, mid: 0, fwd: 0 };
  for (const k of strengths) {
    const m = SKILL_LINES[k];
    if (!m) continue;
    score[m.primary] += 2;
    if (m.secondary) score[m.secondary] += 1;
  }
  const best = Math.max(...LINES.map((l) => score[l]));
  if (best < 2) return { lines: [], skills: [] };
  const lines = LINES.filter((l) => score[l] === best);
  return { lines, skills: strengths.filter((k) => { const m = SKILL_LINES[k]; return m && (lines.includes(m.primary) || (m.secondary && lines.includes(m.secondary))); }) };
}

export function playerInsights(p: Pick<Player, 'skills' | 'positions' | 'foot' | 'inverted'>): PlayerInsight[] {
  const out: PlayerInsight[] = [];
  const strong = strongLines(p);
  if (strong.lines.length) {
    const names = strong.lines.map((l) => POSITION_LABEL[l].toLowerCase());
    const missing = p.positions.length > 0 && !strong.lines.some((l) => p.positions.includes(l));
    out.push({
      kind: 'line',
      text: `Vahvuuksien (${list(strong.skills.map(label))}) perusteella luonteva paikka: ${list(names)}.${missing ? ' Tätä ei ole vielä merkitty pelipaikaksi.' : ''}`,
    });
  }
  const lines = new Set<FieldPosition>([...p.positions, ...strong.lines]);
  const wide = lines.has('mid') || lines.has('fwd');
  if (p.foot === 'both') {
    if (wide || lines.has('def')) out.push({ kind: 'foot', text: 'Pelaa molemmilla jaloilla: sopii kummallekin laidalle ja keskelle.' });
  } else if (p.foot) {
    const own = p.foot === 'left' ? 'vasemmalla' : 'oikealla';
    const other = p.foot === 'left' ? 'oikealla' : 'vasemmalla';
    const adj = p.foot === 'left' ? 'Vasenjalkainen' : 'Oikeajalkainen';
    if (wide)
      out.push({
        kind: 'foot',
        text: p.inverted
          ? `Käänteinen laituri: pelaa ${other} laidalla ja kääntyy sisään vahvemmalle jalalle laukaukseen tai syöttöön. Kenttäkuvat ja taulu sijoittavat hänet sinne.`
          : `${adj} laidassa: ${own} laidalla luonteva keskittää ja syöttää pitkin laitaa, ${other} laidalla kääntyy sisään vahvemmalle jalalle laukaukseen tai syöttöön.`,
      });
    if (lines.has('def')) out.push({ kind: 'foot', text: `${adj} puolustaja: luontevin ${own} puolella, jolloin pallo pysyy vahvemmalla jalalla ja kaukana vastustajasta.` });
  }
  const dev = (Object.keys(p.skills) as PlayerSkill[]).filter((k) => p.skills[k] === 'develop');
  for (const pos of p.positions) {
    const hits = dev.filter((k) => (pos === 'gk' ? k === 'goalkeeping' : SKILL_LINES[k]?.primary === pos));
    if (hits.length) out.push({ kind: 'develop', text: `Kehityskohde ${list(hits.map(label))} on pelipaikan ${POSITION_LABEL[pos].toLowerCase()} päätaito: hyvä harjoitella juuri siinä roolissa.` });
  }
  return out;
}
