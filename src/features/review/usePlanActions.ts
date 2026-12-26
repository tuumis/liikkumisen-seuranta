// Suunnitelmien kuittaus- ja ohitustoiminnot ilmoituksineen ja kumoamisineen.

import type { Category, ISODate, PlannedSession, Session, SkipReason } from '../../domain/types';
import { repo, type ConfirmDetails } from '../../db/repositories';
import { presetText } from '../../domain/intensity';
import { dayLabel } from '../../ui/format';
import { SKIP_REASON_LABEL } from '../../ui/labels';
import { markFresh } from '../../ui/fresh';
import { playSound } from '../../ui/sound';
import { useToast } from '../../ui/Toast';
import { today } from '../../ui/today';
import { confirmDayEstimates } from '../week/confirmEstimates';

/**
 * @param onConfirmed kutsutaan, kun yksittäinen kuittaus loi kerran (esim. jalkapallon lisätietopaneeli).
 *   Läpikäyntilista ei anna tätä, jotta viikon kuittaus pysyy nopeana.
 */
export function usePlanActions(onOpenSession: (s: Session) => void, onConfirmed?: (s: Session) => void) {
  const toast = useToast();

  /**
   * ✓ kuten suunniteltu (tai annetulla kestolla), tai lisätiedoilla (teho, lihas/luusto, verryttely; ConfirmForm).
   * Jo kuitattu → avataan olemassa oleva kerta muokattavaksi.
   */
  async function confirm(plan: PlannedSession, durationMin?: number, details: ConfirmDetails = {}) {
    try {
      const r = await repo.confirmPlanned(plan.id, today(), { ...details, durationMin: durationMin ?? details.durationMin });
      if (!r.created) {
        onOpenSession(r.session);
        return;
      }
      markFresh(r.session.id);
      playSound('confirm');
      const teho = r.session.intensitySource === 'manual' ? '' : ` · teho: ${presetText(r.session.intensityPreset)}`;
      toast(`Kuitattu: ${dayLabel(plan.date)} ${r.session.durationMin} min${teho}`, {
        label: 'Kumoa',
        run: () => repo.undoConfirm([r.session.id]),
      }, 'success');
      onConfirmed?.(r.session);
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    }
  }

  /** ✗ ei tehty, valinnainen syy. */
  async function skip(plan: PlannedSession, reason?: SkipReason, note?: string) {
    await repo.skipPlanned(plan.id, reason, note);
    toast(`Ei tehty: ${dayLabel(plan.date)}${reason ? ` (${SKIP_REASON_LABEL[reason].toLowerCase()})` : ''}`, {
      label: 'Kumoa',
      run: () => repo.reopenPlanned(plan.id),
    });
  }

  /**
   * Poista kerta kokonaan (26.12.2026): ei vahvistuskysymystä, koska Kumoa palauttaa kerran ennalleen (SPEC 16).
   * Palauttaa false, jos poisto ei onnistunut (esim. kerta ehdittiin kuitata toisella laitteella).
   */
  async function remove(plan: PlannedSession, name: string): Promise<boolean> {
    try {
      await repo.deletePlanned(plan.id);
      toast(`Poistettu: ${name} ${dayLabel(plan.date)}`, { label: 'Kumoa', run: () => repo.restorePlanned(plan.id, !!plan.overridden) });
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
      return false;
    }
  }

  async function reopen(plan: PlannedSession) {
    await repo.reopenPlanned(plan.id);
  }

  /** "Merkitse loput tehdyiksi", kumottavissa. */
  async function confirmAll(plans: PlannedSession[]) {
    const created = await repo.confirmMany(
      plans.map((p) => p.id),
      today(),
    );
    markFresh(...created);
    if (created.length) playSound('confirm');
    toast(`Merkitty tehdyiksi: ${created.length}`, { label: 'Kumoa', run: () => repo.undoConfirm(created) });
  }

  /** Koko päivä (25.12.2026): annetut kerrat ja päivän vahvistamaton arkiliikunta yhdellä kuittauksella ja kumoamisella. */
  async function confirmDay(profileId: string, date: ISODate, plans: PlannedSession[], arki: Category[]) {
    try {
      const created = await repo.confirmMany(
        plans.map((p) => p.id),
        today(),
      );
      const est = (arki.length ? await confirmDayEstimates(profileId, date, arki) : []) ?? [];
      // Kaksoisnapautus: toinen painallus ei löydä enää kuitattavaa eikä saa korvata ensimmäisen Kumoa-ilmoitusta.
      if (!created.length && !est.length) return;
      markFresh(...created);
      playSound('confirm');
      const parts = [created.length ? `${created.length} ${created.length === 1 ? 'kerta' : 'kertaa'}` : '', est.length ? 'arkiliikunta' : ''].filter(Boolean);
      toast(`Kuitattu: ${dayLabel(date)} · ${parts.join(' ja ')}`, { label: 'Kumoa', run: () => repo.undoConfirm([...created, ...est]) }, 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    }
  }

  return { confirm, skip, remove, reopen, confirmAll, confirmDay };
}
