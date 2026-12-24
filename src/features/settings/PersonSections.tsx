// Henkilön omat asetukset (24.12.2026, 1.1.226): uni, jalkapallo ja Viikko-näkymä omilla sivuillaan. Aiemmin nämä
// olivat profiilin pitkän lomakkeen osia. Muutokset tallentuvat heti (ei Tallenna-painiketta).

import { useState } from 'react';
import { recommendationGroup } from '../../domain/groups';
import { DEFAULT_MORNING_MIN, DEFAULT_PREP_MIN, durationText, nightIssue, sleepRecommendation } from '../../domain/sleep';
import type { Profile, SleepRhythm } from '../../domain/types';
import { repo } from '../../db/repositories';
import { Card, Field, inputClass } from '../../ui/components';
import { useToast } from '../../ui/Toast';
import { today } from '../../ui/today';
import { useFootballStatus } from '../football/useFootballEnabled';
import { SleepRhythmEditor } from '../sleep/SleepRhythmEditor';
import { HeroThemeCard } from './AppearanceSection';
import { Switch } from './DesktopSection';
import { CoachSwitch, SLEEP_TEXT } from './profileChoices';

type Changes = Parameters<typeof repo.updateProfile>[1];

/** Tallentaa muutoksen heti; epäonnistumisesta kerrotaan. */
function useSave(profile: Profile) {
  const toast = useToast();
  return (changes: Changes) =>
    repo.updateProfile(profile.id, changes).catch(() => {
      toast('Tallennus ei onnistunut. Yritä uudelleen.');
    });
}

const SavedNow = () => <p className="mt-3 text-xs text-slate-500">Muutokset tallentuvat heti.</p>;

const timesOk = (r: SleepRhythm | undefined) => !r?.days.some((d) => nightIssue(d.bedtime, d.wake) === 'same');

export function SleepSettings({ profile }: { profile: Profile }) {
  const save = useSave(profile);
  const toast = useToast();
  const on = profile.sleep === true;
  // Oma tila, jotta kentät reagoivat heti; vain kelvolliset ajat tallennetaan (sivu avataan profiilikohtaisesti, key).
  const [rhythm, setRhythm] = useState(profile.sleepRhythm);
  const apply = (next: SleepRhythm | undefined) => {
    const before = rhythm;
    setRhythm(next);
    if (!timesOk(next)) return;
    void save({ sleepRhythm: next });
    // Rytmin poisto ja päivien yhdistäminen hävittäisivät ajat: Kumoa palauttaa ne.
    const undo = { label: 'Kumoa', run: () => { setRhythm(before); if (timesOk(before)) void save({ sleepRhythm: before }); } };
    if (before && !next) toast('Unirytmi poistettu', undo);
    else if (before?.perDay && !next?.perDay) toast('Ajat yhdistetty: arki ja viikonloppu', undo);
  };
  const minutes = (key: 'sleepPrepMin' | 'sleepMorningMin', value: number, fallback: number) => void save({ [key]: value === fallback ? undefined : value });
  return (
    <Card>
      <Switch on={on} onChange={(v) => void save({ sleep: v ? true : undefined })} label="Unen seuranta" text={SLEEP_TEXT} />
      {on && (
        <>
          <div className="border-t border-slate-100">
            <SleepRhythmEditor
              value={rhythm}
              onChange={apply}
              naps={recommendationGroup(profile, today()) === 'early_years'}
              adult={profile.kind === 'adult'}
              rec={sleepRecommendation(profile, today())}
            />
            {!timesOk(rhythm) && (
              <p className="mt-1 text-sm text-red-700" role="alert">
                Ajat tallentuvat, kun nukkumaanmeno ja herätys eivät ole sama aika.
              </p>
            )}
          </div>
          <div className="mt-4 border-t border-slate-100 pt-4">
            <h3 className="text-sm font-semibold text-slate-900">Nukkumaanmenosuositus</h3>
            <p className="mb-3 mt-0.5 text-xs leading-relaxed text-slate-500">Jos huomenna on meno niin aikaisin, että herätys aikaistuu, Viikko-näkymä ehdottaa nukkumaanmenoaikaa.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Aamutoimet ennen lähtöä" hint="Kun menolle on annettu lähtöaika (Lähtö kotoa).">
                <select className={`${inputClass} max-w-40`} value={profile.sleepMorningMin ?? DEFAULT_MORNING_MIN} onChange={(e) => minutes('sleepMorningMin', Number(e.target.value), DEFAULT_MORNING_MIN)}>
                  {[15, 30, 45, 60, 75, 90, 120].map((m) => (
                    <option key={m} value={m}>
                      {durationText(m)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Ilman lähtöaikaa: aikaa ennen menoa" hint="Aamupala ja matka, kun lähtöaikaa ei ole annettu.">
                <select className={`${inputClass} max-w-40`} value={profile.sleepPrepMin ?? DEFAULT_PREP_MIN} onChange={(e) => minutes('sleepPrepMin', Number(e.target.value), DEFAULT_PREP_MIN)}>
                  {[30, 45, 60, 75, 90, 105, 120, 150, 180].map((m) => (
                    <option key={m} value={m}>
                      {durationText(m)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
        </>
      )}
      <SavedNow />
    </Card>
  );
}

export function FootballSettings({ profile }: { profile: Profile }) {
  const save = useSave(profile);
  const status = useFootballStatus(profile);
  const on = status === true;
  return (
    <Card>
      <div className="divide-y divide-slate-100">
        <Switch
          on={on}
          disabled={status === undefined}
          onChange={(v) => void save({ football: v })}
          label={`${profile.name} pelaa jalkapalloa${profile.kind === 'adult' ? ' tai valmentaa' : ''}`}
          text={
            on
              ? 'Mukana Jalkapallo-välilehti: päiväkirja, pelikalenteri, tulokset ja joukkueet sekä jalkapallon lisätiedot kerroille.'
              : 'Jalkapalloon liittyvät osat on piilotettu. Kirjatut jalkapallokerrat säilyvät ja lasketaan liikuntaan.'
          }
        />
        {on && <CoachSwitch on={profile.coach === true} onChange={(v) => void save({ coach: v ? true : undefined })} adult={profile.kind === 'adult'} name={profile.name} />}
        {on && (
          <Switch
            on={profile.internalInStats === true}
            onChange={(v) => void save({ internalInStats: v ? true : undefined })}
            label="Seuran sisäiset pelit tuloksiin"
            text="Oman seuran joukkuetta vastaan pelatut pelit lasketaan tuloksiin, maaleihin ja tilastoihin kuten muutkin. Pois päältä ne näkyvät pelilistassa, mutta eivät tuloksissa."
          />
        )}
      </div>
      <SavedNow />
    </Card>
  );
}

export function WeekViewSettings({ profile }: { profile: Profile }) {
  const save = useSave(profile);
  return (
    <>
      <Card title="Viikon huomiot">
        <p className="-mt-1 text-sm text-slate-600">Päättyneen viikon lyhyet havainnot lähteineen Viikko-näkymän koosteessa ja Analyysissa.</p>
        <div className="mt-1 divide-y divide-slate-100">
          <Switch
            on={profile.insightsRec !== false}
            onChange={(v) => void save({ insightsRec: v ? undefined : false })}
            label="Liikkumissuositus"
            text="Mitä suosituksesta jäi vajaaksi, esim. rasittavat päivät tai päivittäinen tunti."
          />
          {profile.kind === 'child' && (
            <Switch
              on={profile.insightsLoad !== false}
              onChange={(v) => void save({ insightsLoad: v ? undefined : false })}
              label="Urheilun kuormitus"
              text="Ohjatun urheilun vapaapäivät, tunnit suhteessa ikään ja nopea kasvu (tutkimustieto). Myös Kauden koosteen Tauot ja vaihtelu -kortti."
            />
          )}
        </div>
        <SavedNow />
      </Card>
      <HeroThemeCard profile={profile} />
    </>
  );
}
