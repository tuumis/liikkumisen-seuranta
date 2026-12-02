// Peluutussuunnitelma PDF:nä (1.1.153, jatkosuunnitelman vaihe 3): A4 vaaka, turnauksessa etusivu (pelit ja
// minuutit) ja jokaisesta pelistä oma sivu: aloituskokoonpano kentällä, vaihtolista ja värillinen aikajana
// pelaajittain. Ei taitotietoja. Tulostetaan selaimen tulostuksella (Tallenna PDF:nä), ei verkkoa.

import { plannedChanges, roleOf } from '../../domain/gameClock';
import { LINES, segmentRanges, type LineupGame, type LineupSegment } from '../../domain/lineup';
import { POSITION_SHORT } from '../../domain/players';
import type { FieldPosition, UUID } from '../../domain/types';
import type { ReportPalette } from '../analysis/reportPalette';
import { PitchBoard, positionsFor, TOKEN_COLOR, type SimPlayer } from './LineupSimulation';

const ROLE_NAME: Record<FieldPosition, string> = { gk: 'Maalivahti', def: 'Puolustus', mid: 'Keskikenttä', fwd: 'Hyökkäys' };
const formationOf = (s: LineupSegment) => `${s.def.length}-${s.mid.length}-${s.fwd.length}`;

/** Pelaajan kenttä- ja maalivahtiminuutit pelissä. */
function minutesIn(g: LineupGame, id: UUID): { field: number; gk: number } {
  let field = 0;
  let gk = 0;
  for (const s of g.segments) {
    if (s.gk === id) gk += s.minutes;
    else if (LINES.some((l) => s[l].includes(id))) field += s.minutes;
  }
  return { field, gk };
}

export function LineupPlanPrint({
  title,
  when,
  teamName,
  format,
  labels,
  times,
  plan,
  players,
  pal,
  stamp,
}: {
  title: string;
  when: string;
  teamName?: string;
  format?: string;
  labels: string[];
  times: (string | undefined)[];
  plan: LineupGame[];
  players: SimPlayer[];
  pal: ReportPalette;
  /** Suunnitelman muutosaika ("Päivitetty …"), jokaisen sivun otsikkoon (auditoinnin L9). */
  stamp?: string;
}) {
  const byId = new Map(players.map((p) => [p.id, p]));
  const order = new Map(players.map((p, i) => [p.id, i]));
  const tag = (id: UUID) => {
    const p = byId.get(id);
    return p ? `${p.number !== undefined ? `${p.number} ` : ''}${p.name}` : '?';
  };
  const header = (kicker: string, heading: string, sub?: string) => (
    <header className="mb-[4mm] flex items-end justify-between gap-4 rounded-[3mm] px-[5mm] py-[3mm] text-[#ffffff]" style={{ background: pal.header }}>
      <div className="min-w-0">
        <div className="text-[8pt] font-bold uppercase tracking-[0.2em]" style={{ color: pal.headerKicker }}>
          {kicker}
        </div>
        <h1 className="font-display text-[17pt] font-semibold leading-tight">{heading}</h1>
      </div>
      {(sub || stamp) && (
        <div className="shrink-0 text-right text-[9pt]">
          {sub && <div className="opacity-90">{sub}</div>}
          {stamp && <div className="text-[7.5pt] opacity-75">{stamp}</div>}
        </div>
      )}
    </header>
  );
  const sub = [when, teamName, format].filter(Boolean).join(' · ');
  const multi = plan.length > 1;

  return (
    <div className="report-paper hidden bg-[#ffffff] text-[9pt] leading-snug print:block" style={{ color: pal.ink }}>
      {multi && (
        <section className="lineup-sheet">
          {header('Peluutussuunnitelma', title, sub)}
          <div className="grid grid-cols-[1fr_1.25fr] gap-[6mm]">
            <div>
              <h2 className="mb-[2mm] text-[11pt] font-semibold">Pelit</h2>
              <table className="w-full border-collapse">
                <thead>
                  <tr style={{ borderBottom: `1px solid ${pal.line}` }}>
                    <th className="py-[1.2mm] pr-2 text-left">Peli</th>
                    <th className="py-[1.2mm] pr-2 text-left">Klo</th>
                    <th className="py-[1.2mm] pr-2 text-left">Muoto</th>
                    <th className="py-[1.2mm] pr-2 text-left">MV</th>
                    <th className="py-[1.2mm] text-right">Vaihtoja</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.map((g, gi) => {
                    const keepers = [...new Set(g.segments.map((s) => s.gk).filter(Boolean) as UUID[])];
                    return (
                      <tr key={gi} style={{ borderBottom: `1px solid ${pal.line}` }}>
                        <td className="py-[1.2mm] pr-2 font-semibold">{labels[gi]}</td>
                        <td className="py-[1.2mm] pr-2 tabular-nums">{times[gi]?.replace(':', '.') ?? ''}</td>
                        <td className="py-[1.2mm] pr-2 tabular-nums">{g.segments[0] ? formationOf(g.segments[0]) : ''}</td>
                        <td className="py-[1.2mm] pr-2">{keepers.map(tag).join(', ')}</td>
                        <td className="py-[1.2mm] text-right tabular-nums">{plannedChanges(g).length}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <Legend />
            </div>
            <div>
              <h2 className="mb-[2mm] text-[11pt] font-semibold">Peliminuutit</h2>
              <table className="w-full border-collapse">
                <thead>
                  <tr style={{ borderBottom: `1px solid ${pal.line}` }}>
                    <th className="py-[1mm] pr-2 text-left">Pelaaja</th>
                    {plan.map((_, gi) => (
                      <th key={gi} className="py-[1mm] pr-2 text-right">
                        Peli {gi + 1}
                      </th>
                    ))}
                    <th className="py-[1mm] text-right">Kenttä yht.</th>
                  </tr>
                </thead>
                <tbody>
                  {players.map((p) => {
                    const per = plan.map((g) => minutesIn(g, p.id));
                    const total = per.reduce((a, m) => a + m.field, 0);
                    return (
                      <tr key={p.id} style={{ borderBottom: `1px solid ${pal.line}` }}>
                        <td className="py-[1mm] pr-2">{tag(p.id)}</td>
                        {per.map((m, gi) => (
                          <td key={gi} className="py-[1mm] pr-2 text-right tabular-nums">
                            {m.field}
                            {m.gk ? <span style={{ color: pal.soft }}> + MV {m.gk}</span> : null}
                          </td>
                        ))}
                        <td className="py-[1mm] text-right font-semibold tabular-nums">{total} min</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="mt-[2mm] text-[8pt]" style={{ color: pal.soft }}>
                Maalivahtiaikaa ei lasketa kenttäaikaan.
              </p>
            </div>
          </div>
        </section>
      )}

      {plan.map((g, gi) => {
        const first = g.segments[0];
        if (!first) return null;
        const changes = plannedChanges(g);
        const total = g.segments.reduce((a, s) => a + s.minutes, 0);
        const ranges = segmentRanges(g);
        const pos = positionsFor(first, players, order);
        return (
          <section key={gi} className="lineup-sheet">
            {header(multi ? `Peli ${gi + 1} / ${plan.length}` : 'Peluutussuunnitelma', multi ? `${labels[gi]}` : title, [times[gi] ? `Klo ${times[gi]!.replace(':', '.')}` : undefined, multi ? undefined : sub, `${total} min`].filter(Boolean).join(' · '))}
            <div className="grid grid-cols-[125mm_1fr] gap-[6mm]">
              <figure>
                <figcaption className="mb-[1.5mm] flex justify-between text-[8pt] font-bold uppercase tracking-[0.14em]" style={{ color: pal.soft }}>
                  <span>Aloituskokoonpano · {formationOf(first)}</span>
                  <span>Hyökkäyssuunta →</span>
                </figcaption>
                <PitchBoard players={players} pos={pos} className="!rounded-[3mm] !shadow-none" />
              </figure>
              <div>
                <h2 className="mb-[1.5mm] text-[11pt] font-semibold">Vaihdot</h2>
                {changes.length === 0 ? (
                  <p style={{ color: pal.soft }}>Ei vaihtoja.</p>
                ) : (
                  <ol className="space-y-[1.6mm]">
                    {changes.map((c, ci) => (
                      <li key={ci} className="grid grid-cols-[9mm_1fr] gap-[2mm] break-inside-avoid">
                        <span className="clock-face text-[14pt] leading-none">{c.minute}′</span>
                        <span>
                          {c.change.outs.length > 0 && (
                            <span>
                              <b className="text-[#b91c1c]">Ulos</b> {c.change.outs.map(tag).join(', ')}
                            </span>
                          )}
                          {c.change.ins.length > 0 && (
                            <span>
                              {c.change.outs.length ? ' → ' : ''}
                              <b className="text-[#15803d]">Sisään</b> {c.change.ins.map((x) => `${tag(x.id)} (${POSITION_SHORT[x.role]})`).join(', ')}
                            </span>
                          )}
                          {c.change.moves.length > 0 && (
                            <span className="block text-[8pt]" style={{ color: pal.soft }}>
                              Paikka vaihtuu: {c.change.moves.map((m) => `${tag(m.id)} ${POSITION_SHORT[m.from]} → ${POSITION_SHORT[m.to]}`).join(', ')}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>

            {/* Aikajana pelaajittain: jaksot pelipaikan värein, vaihdossa vaalea. */}
            <div className="mt-[4mm] break-inside-avoid">
              <div className="grid grid-cols-[34mm_1fr_16mm] items-end gap-x-[2mm] text-[7pt] tabular-nums" style={{ color: pal.soft }}>
                <span />
                <div className="flex">
                  {g.segments.map((s, si) => (
                    <span key={si} className="truncate" style={{ flexGrow: s.minutes, flexBasis: 0 }}>
                      {ranges[si].split('–')[0]}′
                    </span>
                  ))}
                </div>
                <span className="text-right">Kenttä</span>
              </div>
              {players.map((p) => {
                const m = minutesIn(g, p.id);
                return (
                  <div key={p.id} className="grid grid-cols-[34mm_1fr_16mm] items-center gap-x-[2mm] py-[0.5mm]">
                    <span className="truncate text-[8.5pt]">{tag(p.id)}</span>
                    <div className="flex h-[4.2mm] gap-[0.5mm]">
                      {g.segments.map((s, si) => {
                        const r = roleOf(s, p.id);
                        const col = TOKEN_COLOR[r ?? 'bench'];
                        return (
                          <span
                            key={si}
                            className="grid place-items-center rounded-[0.8mm] text-[6.5pt] font-bold"
                            style={{ flexGrow: s.minutes, flexBasis: 0, background: r ? col.bg : '#f1f5f9', color: r ? col.ink : '#94a3b8' }}
                          >
                            {r ? POSITION_SHORT[r] : ''}
                          </span>
                        );
                      })}
                    </div>
                    <span className="text-right text-[8.5pt] tabular-nums">
                      {m.field}
                      {m.gk ? `+${m.gk}` : ''} min
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Legend() {
  return (
    <div className="mt-[5mm] flex flex-wrap gap-x-[4mm] gap-y-[1.5mm] text-[8pt]">
      {(['gk', 'def', 'mid', 'fwd'] as const).map((r) => (
        <span key={r} className="inline-flex items-center gap-[1.5mm]">
          <span className="inline-block size-[3.2mm] rounded-full" style={{ background: TOKEN_COLOR[r].bg }} />
          {POSITION_SHORT[r]} = {ROLE_NAME[r]}
        </span>
      ))}
      <span className="inline-flex items-center gap-[1.5mm]">
        <span className="inline-block size-[3.2mm] rounded-full bg-[#f1f5f9] ring-1 ring-[#cbd5e1]" /> Vaihdossa
      </span>
    </div>
  );
}
