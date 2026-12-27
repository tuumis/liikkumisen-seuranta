// Pelit ja pelaajat tulosteena (27.12.2026): A4 pysty, yksi sivu, ei kokoonpanoa.

import type { GameSheet } from '../../domain/gameSheet';
import type { ReportPalette } from '../analysis/reportPalette';

export function GameSheetPrint({ sheet, pal }: { sheet: GameSheet; pal: ReportPalette }) {
  const anyLength = sheet.games.some((g) => g.length);
  const anyPlace = sheet.games.some((g) => g.place);
  return (
    <article className="report-paper hidden bg-[#ffffff] text-[13px] leading-snug print:block" style={{ color: pal.ink }}>
      <header className="mb-5 rounded-xl px-5 py-4 text-[#ffffff]" style={{ background: pal.header }}>
        <h1 className="font-display text-[24px] font-semibold leading-tight">{sheet.title}</h1>
        <div className="mt-1 text-[13px] opacity-90">{sheet.sub}</div>
      </header>
      <dl className="mb-6 grid grid-cols-3 gap-x-6 gap-y-3">
        {sheet.facts.map(([k, v]) => (
          <div key={k} className="min-w-0 break-inside-avoid">
            <dt className="text-[11px] font-semibold" style={{ color: pal.soft }}>
              {k}
            </dt>
            <dd className="text-[15px] font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      {sheet.games.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-1.5 text-[15px] font-semibold">Pelit</h2>
          <table className="w-full border-collapse">
            <tbody>
              {sheet.games.map((g, i) => (
                <tr key={i} style={{ borderBottom: `1px solid ${pal.line}` }}>
                  <td className="w-[16mm] py-2 pr-3 align-top font-semibold tabular-nums">{g.time ?? ''}</td>
                  <td className="py-2 pr-3 align-top font-semibold">{g.name}</td>
                  {anyPlace && <td className="py-2 pr-3 align-top">{g.place ?? ''}</td>}
                  {anyLength && <td className="whitespace-nowrap py-2 text-right align-top tabular-nums">{g.length ?? ''}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {sheet.players.length > 0 && (
        <section>
          <h2 className="mb-1.5 text-[15px] font-semibold">Pelaajat ({sheet.players.length})</h2>
          <ul className="grid grid-flow-col grid-cols-2 gap-x-8" style={{ gridTemplateRows: `repeat(${Math.ceil(sheet.players.length / 2)}, auto)` }}>
            {sheet.players.map((p, i) => (
              <li key={i} className="break-inside-avoid py-1.5" style={{ borderBottom: `1px solid ${pal.line}` }}>
                {p}
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
