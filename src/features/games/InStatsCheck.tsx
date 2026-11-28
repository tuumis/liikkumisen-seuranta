// Harjoituspeli tilastoihin (28.11.2026): pelikohtainen valinta kalenterin tapahtumaan, pikakirjaukseen ja kerran
// lisätietoihin. Oletuksena pois, jolloin harjoituspeli näkyy vain omana listanaan.

export function InStatsCheck({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-[var(--surface-sunk)] p-3">
      <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-green-700" checked={value} onChange={(e) => onChange(e.target.checked)} />
      <span className="min-w-0 leading-snug">
        <span className="block text-sm font-semibold text-slate-900">Mukaan tilastoihin</span>
        <span className="block text-xs text-slate-500">Pelien määrä, V–T–H, maalit ja peliaika kuten sarjapeleissä. Ilman valintaa harjoituspeli näkyy vain omana listanaan.</span>
      </span>
    </label>
  );
}
