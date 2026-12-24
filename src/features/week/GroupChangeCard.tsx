// Muistutus, kun suositusryhmä on vaihtunut iän mukana (25.12.2026): suositus vaihtuu itsestään, mutta arkiliikunnan
// arvio, viikkorytmi ja unirytmi pitää päivittää itse. Kortti näkyy, kunnes painetaan Valmis (enintään 60 päivää).

import { useLiveQuery } from 'dexie-react-hooks';
import type { ActivityType, ISODate, Profile } from '../../domain/types';
import { groupChangeState, pendingGroupChange } from '../../domain/groupChange';
import { repo } from '../../db/repositories';
import { Button, Card } from '../../ui/components';
import { formatDate } from '../../ui/format';
import { IconCheck, IconChevronRight, IconMoon, IconRepeat, IconSun } from '../../ui/icons';
import { useToast } from '../../ui/Toast';
import type { SettingsSectionId } from '../settings/sections';

type Step = { id: SettingsSectionId; Icon: typeof IconSun; title: string; text: string; done?: boolean };

export function GroupChangeCard({
  profile,
  today,
  types,
  onOpenSettings,
}: {
  profile: Profile;
  today: ISODate;
  types: Map<string, ActivityType>;
  onOpenSettings: (s?: SettingsSectionId) => void;
}) {
  const toast = useToast();
  const change = pendingGroupChange(profile, today);
  const estimates = useLiveQuery(() => (change ? repo.listEstimates(profile.id) : undefined), [profile.id, !!change]);
  const items = useLiveQuery(() => (change ? repo.listTemplateItems(profile.id) : undefined), [profile.id, !!change]);
  if (!change || !estimates || !items || !types.size) return null;

  const adult = change.to === 'adult';
  const s = groupChangeState(change.to, estimates, items, (id) => types.get(id)?.category, today);
  const everydayDone = !s.oldEstimate && s.newEstimate;
  const steps: Step[] = [
    {
      id: 'everyday',
      Icon: IconSun,
      title: 'Arkiliikunta',
      done: everydayDone,
      text: everydayDone
        ? adult
          ? 'Arviossa ei ole enää välitunteja.'
          : 'Välitunnit ovat mukana arviossa.'
        : adult
          ? s.oldEstimate
            ? 'Välitunnit ovat yhä arviossa. Vaihda tilalle työmatkat ja kävely, kun koulu päättyy.'
            : 'Lisää arvio työmatkoista ja muusta arjen kävelystä.'
          : s.oldEstimate
            ? 'Päiväkoti on yhä arviossa. Vaihda tilalle välitunnit ja koulumatkat.'
            : 'Lisää arvio välitunneista ja koulumatkoista.',
    },
    {
      id: 'routine',
      Icon: IconRepeat,
      title: 'Viikkorytmi',
      done: adult ? !s.schoolPe : s.schoolPe,
      text: adult
        ? s.schoolPe
          ? 'Koululiikunta on yhä viikkorytmissä. Poista se, kun koulu päättyy.'
          : 'Viikkorytmissä ei ole koululiikuntaa.'
        : s.schoolPe
          ? 'Koululiikunta on lisätty.'
          : 'Lisää koululiikunta lukujärjestyksen mukaan.',
    },
    ...(profile.sleep ? [{ id: 'sleep' as const, Icon: IconMoon, title: 'Unirytmi', text: 'Tarkista nukkumaanmeno ja herätys uuteen arkeen.' }] : []),
  ];

  const before = profile.groupChangeSeen;
  async function done() {
    await repo.setGroupChangeSeen(profile.id, change!.date);
    toast('Muistutus poistettu', { label: 'Kumoa', run: () => repo.setGroupChangeSeen(profile.id, before) });
  }

  return (
    <Card eyebrow={profile.name} title={`Suositusryhmä vaihtui: ${adult ? 'aikuinen' : 'kouluikäinen'}`}>
      <p className="text-sm text-slate-600">
        Tavoite vaihtui {formatDate(change.date, 'd.M.')} alkaen:{' '}
        {adult ? 'reipasta liikuntaa vähintään 150 min viikossa tai rasittavaa 75 min' : 'reipasta ja rasittavaa liikuntaa keskimäärin vähintään 60 min päivässä'}. Nämä eivät muutu itsestään, joten tarkista ne:
      </p>
      <ul className="mt-3 grid gap-2 lg:grid-cols-3">
        {steps.map((x) => (
          <li key={x.id}>
            <button type="button" onClick={() => onOpenSettings(x.id)} className="press card-sunk flex h-full min-h-12 w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-green-50/60">
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${x.done ? 'bg-green-700 text-white' : 'bg-[var(--surface-raised)] text-green-800'}`} aria-hidden>
                {x.done ? <IconCheck size="1.1rem" /> : <x.Icon size="1.1rem" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-slate-900">
                  {x.title}
                  {x.done && <span className="font-normal text-slate-600"> · kunnossa</span>}
                </span>
                <span className="block text-xs leading-snug text-slate-600">{x.text}</span>
              </span>
              <IconChevronRight size="1rem" className="shrink-0 text-slate-500" />
            </button>
          </li>
        ))}
      </ul>
      <Button className="mt-3" variant="secondary" onClick={() => void done()}>
        Valmis, älä näytä enää
      </Button>
    </Card>
  );
}
