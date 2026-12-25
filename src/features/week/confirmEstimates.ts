// Arkiliikunnan pikavahvistus (✓ päiväkortissa 25.12.2026 ja päivätaulukossa): päivän avoimet arviot
// kirjataan sellaisinaan vahvistetuiksi yhdellä painalluksella. Jo vahvistettuihin tai muutettuihin ei kosketa.

import { sessionCategory } from '../../domain/aggregate';
import { estimateBaseMin, holidayOn } from '../../domain/holidays';
import { isEstimateConfirmation } from '../../domain/hours';
import { activityTypeId } from '../../domain/ids';
import type { ActivityType, Category, ISODate } from '../../domain/types';
import { repo } from '../../db/repositories';
import { ESTIMATE_DEFAULT_TYPE_KEY } from '../../seed/activityTypes';
import { dayLabel } from '../../ui/format';
import { useToast } from '../../ui/Toast';

/** Kirjauksen laji arkiliikunnalle: saman kategorian laji (ei jalkapallo, ettei lisätietopaneeli avaudu). */
export function typeFor(category: Category, types: ActivityType[]): ActivityType | undefined {
  const preferred = types.find((t) => t.id === activityTypeId(ESTIMATE_DEFAULT_TYPE_KEY[category]));
  if (preferred && preferred.sport !== 'football' && !preferred.archived) return preferred;
  return types.find((t) => t.category === category && t.sport !== 'football' && !t.archived);
}

/** Käynnissä olevat vahvistukset: nopea kaksoisnapautus ei saa kirjata samaa arviota kahdesti. */
const running = new Set<string>();

/** Palauttaa luotujen kirjausten tunnisteet kumoamista varten; undefined = sama vahvistus on jo käynnissä. */
export async function confirmDayEstimates(profileId: string, date: ISODate, categories: Category[]): Promise<string[] | undefined> {
  const key = `${profileId}|${date}`;
  if (running.has(key)) return undefined;
  running.add(key);
  try {
    const estimates = await repo.activeEstimates(profileId, date);
    const types = await repo.listActivityTypes({ includeArchived: true });
    const typeMap = new Map(types.map((t) => [t.id, t]));
    const holiday = !!holidayOn(await repo.getSettings(), profileId, date);
    const done = new Set((await repo.sessionsInRange(profileId, date, date)).filter(isEstimateConfirmation).map((s) => sessionCategory(s, typeMap)));
    const ids: string[] = [];
    for (const e of estimates) {
      if (!categories.includes(e.category) || done.has(e.category)) continue;
      const minutes = estimateBaseMin(e, date, holiday);
      const type = typeFor(e.category, types);
      if (!minutes || !type) continue;
      // Arvion oma tehoprofiili: vahvistus sellaisenaan ei muuta päivän reipasta ja rasittavaa (17.11.2026).
      const s = await repo.createSession({ profileId, activityTypeId: type.id, date, durationMin: minutes, effort: 0, muscle: false, bone: false, label: e.label, estimateConfirmed: true, shares: e.shares });
      ids.push(s.id);
    }
    return ids;
  } finally {
    running.delete(key);
  }
}

/** Pikavahvistus ilmoituksineen: "Kumoa" palauttaa arvioksi. */
export function useConfirmEstimates(profileId: string | undefined) {
  const toast = useToast();
  return async (date: ISODate, categories: Category[]) => {
    if (!profileId) return;
    try {
      const ids = await confirmDayEstimates(profileId, date, categories);
      if (!ids) return;
      if (!ids.length) return toast('Arkiliikunnalle ei löydy lajia – tarkista Asetukset → Arkiliikunta');
      toast(`Arkiliikunta vahvistettu · ${dayLabel(date)}`, { label: 'Kumoa', run: () => Promise.all(ids.map((id) => repo.deleteSession(id))).then(() => {}) }, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    }
  };
}
