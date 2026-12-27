// Peluutussuunnitelma PDF:nä (1.1.153, jatkosuunnitelman vaihe 3): A4 vaaka, turnauksessa etusivu (pelit ja
// minuutit) ja jokaisesta pelistä oma sivu: aloituskokoonpano kentällä, vaihtolista ja värillinen aikajana
// pelaajittain. Ei taitotietoja. Tulostetaan selaimen tulostuksella (Tallenna PDF:nä), ei verkkoa.
// Selkeytys 1.1.167: vaihdot taulukkona (minuutti, sisään paikkoineen, ulos, paikan vaihdot) pelaaja per rivi,
// peliminuuteissa kenttä- ja maaliaika omina sarakkeinaan, nimet eivät rivity. Kapealla sivulla (esim. selain,
// joka ei käännä sivua vaakaan) osat pinotaan allekkain (@container), joten mikään ei puristu.

import { clockText } from '../../domain/clock';
import { plannedChanges, roleOf } from '../../domain/gameClock';
import { gameLengthText, halfSegment, inGameOf, isAway, LINES, segmentRanges, type GameAway, type LineupGame, type LineupSegment } from '../../domain/lineup';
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
  away,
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
  /** Pelikohtaiset poissaolot. */
  away?: GameAway;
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
        <section className="lineup-sheet @container">
          {header('Peluutussuunnitelma', title, sub)}
          <div className="grid gap-[6mm] @3xl:grid-cols-[1fr_1.25fr]">
            <div>
              <h2 className="mb-[2mm] text-[11pt] font-semibold">Pelit</h2>
              <table className="w-full border-collapse">
                <thead>
                  <tr style={{ borderBottom: `1px solid ${pal.line}` }}>
                    <th className="py-[1.2mm] pr-2 text-left">Peli</th>
                    <th className="py-[1.2mm] pr-2 text-left">Klo</th>
                    <th className="py-[1.2mm] pr-2 text-left">Muodostelma</th>
                    <th className="py-[1.2mm] pr-2 text-left">Maalivahti</th>
                    <th className="py-[1.2mm] text-right">Vaihtoja</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.map((g, gi) => {
                    const keepers = [...new Set(g.segments.map((s) => s.gk).filter(Boolean) as UUID[])];
                    return (
                      <tr key={gi} style={{ borderBottom: `1px solid ${pal.line}` }}>
                        <td className="py-[1.2mm] pr-2 font-semibold">{labels[gi]}</td>
                        <td className="whitespace-nowrap py-[1.2mm] pr-2 tabular-nums">{clockText(times[gi]) ?? ''}</td>
                        <td className="whitespace-nowrap py-[1.2mm] pr-2 tabular-nums">{g.segments[0] ? formationOf(g.segments[0]) : ''}</td>
                        <td className="py-[1.2mm] pr-2">
                          {keepers.map((k) => (
                            <span key={k} className="block whitespace-nowrap">
                              {tag(k)}
                            </span>
                          ))}
                        </td>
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
                      <th key={gi} className="whitespace-nowrap py-[1mm] pr-2 text-right">
                        Peli {gi + 1}
                      </th>
                    ))}
                    <th className="whitespace-nowrap py-[1mm] pl-2 text-right">Kentällä</th>
                    <th className="whitespace-nowrap py-[1mm] text-right">Maalissa</th>
                  </tr>
                </thead>
                <tbody>
                  {players.map((p) => {
                    const per = plan.map((g) => minutesIn(g, p.id));
                    const total = per.reduce((a, m) => a + m.field, 0);
                    const gkTotal = per.reduce((a, m) => a + m.gk, 0);
                    return (
                      <tr key={p.id} style={{ borderBottom: `1px solid ${pal.line}` }}>
                        <td className="whitespace-nowrap py-[1mm] pr-2">{tag(p.id)}</td>
                        {per.map((m, gi) => (
                          <td key={gi} className="whitespace-nowrap py-[1mm] pr-2 text-right tabular-nums">
                            {/* Pelkkä maalivahtivuoro: "MV 25"; kenttä ja maali samassa pelissä: "10 + MV 15". */}
                            {isAway(away, gi, p.id) ? <span style={{ color: pal.soft }}>–</span> : m.gk && !m.field ? null : m.field}
                            {m.gk ? (
                              <span className="font-semibold" style={{ color: '#a16207' }}>
                                {m.field ? ' + ' : ''}MV {m.gk}
                              </span>
                            ) : null}
                          </td>
                        ))}
                        <td className="whitespace-nowrap py-[1mm] pl-2 text-right font-semibold tabular-nums">{total} min</td>
                        <td className="whitespace-nowrap py-[1mm] text-right tabular-nums" style={{ color: gkTotal ? undefined : pal.soft }}>
                          {gkTotal ? `${gkTotal} min` : '–'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="mt-[2mm] text-[8pt]" style={{ color: pal.soft }}>
                Minuutit kentällä; MV = maalivahtina pelatut minuutit, joita ei lasketa kenttäaikaan.{away?.some((a) => a?.length) ? ' – = ei mukana pelissä.' : ''}
              </p>
            </div>
          </div>
        </section>
      )}

      {plan.map((g, gi) => {
        const first = g.segments[0];
        if (!first) return null;
        const changes = plannedChanges(g);
        const half = halfSegment(g);
        const ranges = segmentRanges(g);
        const here = inGameOf(players, away, gi);
        const pos = positionsFor(first, here, order);
        return (
          <section key={gi} className="lineup-sheet @container">
            {header(multi ? `Peli ${gi + 1} / ${plan.length}` : 'Peluutussuunnitelma', multi ? `${labels[gi]}` : title, [times[gi] ? `Klo ${clockText(times[gi]!)}` : undefined, multi ? undefined : sub, gameLengthText(g)].filter(Boolean).join(' · '))}
            <div className="grid gap-[6mm] @3xl:grid-cols-[118mm_1fr]">
              <figure className="mx-auto w-full max-w-[125mm] break-inside-avoid @3xl:max-w-none">
                <figcaption className="mb-[1.5mm] flex justify-between text-[8pt] font-bold uppercase tracking-[0.14em]" style={{ color: pal.soft }}>
                  <span>Aloituskokoonpano · {formationOf(first)}</span>
                  <span>Hyökkäyssuunta →</span>
                </figcaption>
                <PitchBoard players={here} pos={pos} className="!rounded-[3mm] !shadow-none" />
              </figure>
              <div>
                <h2 className="mb-[1.5mm] text-[11pt] font-semibold">Vaihdot</h2>
                {changes.length === 0 ? (
                  <p style={{ color: pal.soft }}>Ei vaihtoja.</p>
                ) : (
                  <ChangeTable changes={changes} tag={tag} pal={pal} />
                )}
              </div>
            </div>

            {/* Aikajana pelaajittain: jaksot pelipaikan värein, vaihdossa vaalea. */}
            <div className="mt-[4mm] break-inside-avoid">
              <div className="grid grid-cols-[34mm_1fr_18mm] items-end gap-x-[2mm] text-[7pt] tabular-nums" style={{ color: pal.soft }}>
                <span />
                <div className="flex">
                  {g.segments.map((s, si) => (
                    <span key={si} className={si === half ? 'truncate font-bold' : 'truncate'} style={{ flexGrow: s.minutes, flexBasis: 0, ...(si === half ? { marginLeft: '2mm' } : {}) }}>
                      {ranges[si].split('–')[0]}′
                    </span>
                  ))}
                </div>
                <span className="text-right">Minuutit</span>
              </div>
              {here.map((p) => {
                const m = minutesIn(g, p.id);
                return (
                  <div key={p.id} className="grid grid-cols-[34mm_1fr_18mm] items-center gap-x-[2mm] py-[0.5mm]">
                    <span className="truncate text-[8.5pt]">{tag(p.id)}</span>
                    <div className="flex h-[4.2mm] gap-[0.5mm]">
                      {g.segments.map((s, si) => {
                        const r = roleOf(s, p.id);
                        const col = TOKEN_COLOR[r ?? 'bench'];
                        return (
                          <span
                            key={si}
                            className="grid place-items-center rounded-[0.8mm] text-[6.5pt] font-bold"
                            style={{ flexGrow: s.minutes, flexBasis: 0, ...(si === half ? { marginLeft: '2mm' } : {}), background: r ? col.bg : '#f1f5f9', color: r ? col.ink : '#94a3b8' }}
                          >
                            {r ? POSITION_SHORT[r] : ''}
                          </span>
                        );
                      })}
                    </div>
                    <span className="whitespace-nowrap text-right text-[8.5pt] tabular-nums">
                      {m.gk && !m.field ? null : m.field}
                      {m.gk ? (
                        <span className="font-semibold" style={{ color: '#a16207' }}>
                          {m.field ? ' + ' : ''}MV {m.gk}
                        </span>
                      ) : null}{' '}
                      min
                    </span>
                  </div>
                );
              })}
              <Legend compact />
            </div>
          </section>
        );
      })}
    </div>
  );
}

type Change = ReturnType<typeof plannedChanges>[number];

/** Vaihdot taulukkona: jokainen pelaaja omalla rivillään, sisään tulevilla paikka värimerkkinä. */
function ChangeTable({ changes, tag, pal }: { changes: Change[]; tag: (id: UUID) => string; pal: ReportPalette }) {
  const anyMoves = changes.some((c) => c.change.moves.length > 0);
  const cell = 'py-[1.4mm] pr-[3mm] align-top';
  return (
    <table className="w-full border-collapse text-[9.5pt]">
      <thead>
        <tr className="text-left text-[7.5pt] font-bold uppercase tracking-[0.1em]" style={{ color: pal.soft, borderBottom: `1px solid ${pal.line}` }}>
          <th className="py-[1mm] pr-[3mm]">Min</th>
          <th className="py-[1mm] pr-[3mm] text-[#15803d]">Sisään</th>
          <th className="py-[1mm] pr-[3mm] text-[#b91c1c]">Ulos</th>
          {anyMoves && <th className="py-[1mm]">Paikka vaihtuu</th>}
        </tr>
      </thead>
      <tbody>
        {changes.map((c, ci) => (
          <tr key={ci} className="break-inside-avoid" style={{ borderBottom: `1px solid ${pal.line}` }}>
            <td className={`${cell} clock-face text-[15pt] leading-none`}>{c.minute}′{c.half && <span className="mt-[0.5mm] block font-sans text-[6.5pt] font-bold uppercase leading-none tracking-[0.06em]" style={{ color: pal.soft }}>Puoliaika</span>}</td>
            <td className={cell}>
              {c.change.ins.map((x) => (
                <span key={x.id} className="flex items-center gap-[1.5mm] whitespace-nowrap leading-[1.5]">
                  <RolePill role={x.role} />
                  <span className="font-semibold">{tag(x.id)}</span>
                </span>
              ))}
            </td>
            <td className={cell}>
              {c.change.outs.map((id) => (
                <span key={id} className="block whitespace-nowrap leading-[1.5]">
                  {tag(id)}
                </span>
              ))}
            </td>
            {anyMoves && (
              <td className={`${cell} pr-0 text-[8.5pt]`}>
                {c.change.moves.map((m) => (
                  <span key={m.id} className="flex items-center gap-[1mm] whitespace-nowrap leading-[1.6]">
                    <span>{tag(m.id)}</span>
                    <RolePill role={m.from} />→<RolePill role={m.to} />
                  </span>
                ))}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RolePill({ role }: { role: FieldPosition }) {
  const col = TOKEN_COLOR[role];
  return (
    <span className="inline-grid h-[4mm] min-w-[6.5mm] place-items-center rounded-[1mm] px-[0.8mm] text-[6.5pt] font-bold leading-none" style={{ background: col.bg, color: col.ink }}>
      {POSITION_SHORT[role]}
    </span>
  );
}

function Legend({ compact }: { compact?: boolean }) {
  return (
    <div className={`${compact ? 'mt-[2.5mm] text-[7.5pt]' : 'mt-[5mm] text-[8pt]'} flex flex-wrap gap-x-[4mm] gap-y-[1.5mm]`}>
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
