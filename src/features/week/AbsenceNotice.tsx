// Kuluvan viikon ilmoitus poissaolojaksosta (loukkaantuminen 24.11.2026, muut syyt 24.12.2026): milloin jakso
// päättyy sekä Palasi jo ja jakson muutos. Yhden päivän merkinnästä ei ilmoiteta, sillä se näkyy päivän kortissa.

import { useLiveQuery } from 'dexie-react-hooks';
import { absenceDays, type AbsenceRun } from '../../domain/absence';
import { addDays, diffDays } from '../../domain/dates';
import type { ISODate, Profile } from '../../domain/types';
import { repo } from '../../db/repositories';
import { Button, Card } from '../../ui/components';
import { dayLabel } from '../../ui/format';
import { useToast } from '../../ui/Toast';
import { ABSENCE_LABEL, absenceText } from './AbsenceSheet';

export function AbsenceNotice({ profile, today, onEdit }: { profile: Profile; today: ISODate; onEdit: () => void }) {
  const toast = useToast();
  const run = useLiveQuery(() => repo.absenceAt(profile.id, today), [profile.id, today]);
  if (!run) return null;
  const injured = run.reason === 'injured';
  if (!injured && absenceDays(run) < 2) return null;
  const left = diffDays(today, run.returnDate);
  const last = addDays(run.returnDate, -1);

  async function back() {
    if (!run) return;
    // Tänään on taas tavallinen päivä: jakso päättyy eiliseen (tai poistuu, jos se alkoi tänään).
    const next: AbsenceRun | null = today > run.start ? { ...run, returnDate: today } : null;
    const before = await repo.setAbsence(profile.id, next, run);
    toast(`${profile.name}: palasi tänään`, { label: 'Kumoa', run: () => repo.restoreDayFlags(profile.id, before) });
  }

  return (
    <Card eyebrow={ABSENCE_LABEL[run.reason]} title={injured ? `Arvioitu paluu ${dayLabel(run.returnDate).toLowerCase()}` : last === today ? 'Viimeinen päivä tänään' : `Viimeinen päivä ${dayLabel(last).toLowerCase()}`}>
      <p className="text-sm text-slate-600">
        {dayLabel(run.start)} alkaen{injured && ` · ${left === 1 ? 'paluuseen 1 päivä' : `paluuseen ${left} päivää`}`}. Jakson päivät eivät ole mukana suositusvertailussa
        {run.skipPlans ? ', ja suunnitellut treenit ja pelit on merkitty poissaoloksi' : ''}.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={back}>Palasi jo</Button>
        <Button variant="secondary" onClick={onEdit} aria-label={`${injured ? 'Muuta paluupäivää' : 'Muuta jaksoa'} (${absenceText(run)})`}>
          {injured ? 'Muuta paluupäivää' : 'Muuta jaksoa'}
        </Button>
      </div>
    </Card>
  );
}
