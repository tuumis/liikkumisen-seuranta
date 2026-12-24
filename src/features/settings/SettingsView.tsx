import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { isOver64, recommendationGroup } from '../../domain/groups';
import type { Profile } from '../../domain/types';
import { repo, type DeviceRole } from '../../db/repositories';
import { requestPersistentStorage } from '../../db/storage';
import { Avatar } from '../../ui/Avatar';
import { IconChevronLeft, IconChevronRight, IconPlus } from '../../ui/icons';
import { SETTINGS_GROUPS, SETTINGS_SECTIONS, type SettingsSectionId } from './sections';
import { Button, Card, EmptyState } from '../../ui/components';
import { DEMO, exitDemo } from '../../demo/demoMode';
import { useEnterDemo } from '../../demo/DemoBanner';
import { useToast } from '../../ui/Toast';
import { groupLabel, MONTHS } from '../../ui/labels';
import { today } from '../../ui/today';
import { guardLeave } from '../../ui/unsaved';
import { DEFAULT_HERO_DARK } from '../../ui/theme';
import { useFootballStatus } from '../football/useFootballEnabled';
import { ProfileEditor } from './ProfileEditor';
import { FootballSettings, SleepSettings, WeekViewSettings } from './PersonSections';
import { TemplateSection } from './TemplateSection';
import { EstimatesSection } from './EstimatesSection';
import { HolidaysSection } from './HolidaysSection';
import { ComparisonSection } from './ComparisonSection';
import { BackupSection, PrivacySection, SyncSettingsSection } from './DataSection';
import { InstallHint } from './InstallHint';
import { AutoSyncCard, DesktopSection } from './DesktopSection';
import { AppearanceSection } from './AppearanceSection';
import { ActivityTypesSection } from './ActivityTypesSection';

/**
 * Asetukset valikkona: kukin kohta avaa oman sivunsa (PC:llä valikko vasemmalla, sisältö oikealla). Kohdat on
 * ryhmitelty henkilön, koko perheen ja tämän laitteen asetuksiin (24.12.2026). Henkilö on sama kuin muissakin
 * näkymissä valittu profiili.
 */
export function SettingsView({
  profile,
  onProfileCreated,
  section,
  onSection,
}: {
  profile?: Profile;
  onProfileCreated: (id: string) => void;
  section?: SettingsSectionId;
  onSection: (s?: SettingsSectionId) => void;
}) {
  const current = SETTINGS_SECTIONS.find((x) => x.id === section);
  const profiles = useLiveQuery(() => repo.listProfiles(), []);
  // Uuden henkilön lomake avataan myös valikon Lisää-painikkeesta.
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    if (section !== 'profiles') setAdding(false);
  }, [section]);
  const go = (s?: SettingsSectionId) => s !== section && guardLeave(() => onSection(s));
  const addPerson = () =>
    guardLeave(() => {
      onSection('profiles');
      setAdding(true);
    });
  // PC:llä (valikko ja sisältö rinnakkain) avataan suoraan ensimmäinen kohta tyhjän tilan sijaan.
  const loaded = !!profiles;
  const some = !!profiles?.length;
  useEffect(() => {
    if (!section && loaded && window.matchMedia?.('(min-width: 1024px)').matches) onSection(some ? 'basics' : 'profiles');
  }, [section, onSection, loaded, some]);
  const football = useFootballStatus(profile);
  /** Kohdan tila suoraan valikkoon, jotta sivua ei tarvitse avata tarkistusta varten. */
  const status = (id: SettingsSectionId): string | undefined => {
    if (!profile) return undefined;
    if (id === 'sleep') return profile.sleep ? `Käytössä${profile.sleepRhythm ? ', unirytmi asetettu' : ''}` : 'Ei käytössä';
    if (id === 'football' && football !== undefined) return football ? `Käytössä${profile.coach ? ', valmentaja' : ''}` : 'Ei käytössä';
    return undefined;
  };

  const menu = (
    <nav aria-label="Asetukset" className="space-y-5">
      {SETTINGS_GROUPS.map((g, gi) => {
        const person = g.id === 'person';
        return (
          <section key={g.id} aria-label={g.title} className="anim-rise" style={{ ['--i' as string]: gi }}>
            <div className="mb-1.5 flex min-h-9 items-center gap-2 px-1">
              <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-600">
                {g.title}
                {person && profile && <span className="text-slate-900"> · {profile.name}</span>}
              </h2>
              {person && (
                <Button variant="ghost" className="min-h-9! shrink-0 px-2.5" onClick={addPerson} aria-label="Lisää henkilö">
                  <IconPlus size="1rem" /> Lisää
                </Button>
              )}
            </div>
            {person && !profile ? (
              <Card className="text-sm text-slate-600">Lisää ensin seurattava henkilö: lapsi tai aikuinen.</Card>
            ) : (
              <ul className="card divide-y divide-slate-100 overflow-hidden">
                {SETTINGS_SECTIONS.filter((x) => x.group === g.id).map((x) => {
                  const on = section === x.id;
                  return (
                    <li key={x.id}>
                      <button
                        type="button"
                        onClick={() => go(x.id)}
                        aria-current={on ? 'page' : undefined}
                        className={`press flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left transition-colors ${on ? 'bg-green-700 text-white' : 'hover:bg-[var(--surface-sage)]'}`}
                      >
                        <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${on ? 'bg-white/15 text-white' : 'bg-[var(--surface-sage)] text-green-800'}`} aria-hidden>
                          <x.Icon size="1.15rem" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={`block text-sm font-semibold ${on ? 'text-white' : 'text-slate-900'}`}>{x.title}</span>
                          <span className={`block text-xs leading-snug ${on ? 'text-white/75' : 'text-slate-500'}`}>{status(x.id) ?? x.text}</span>
                        </span>
                        <IconChevronRight size="1rem" className={`shrink-0 ${on ? 'text-white/70' : 'text-slate-400'}`} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </nav>
  );

  const content = current && (
    <div className="space-y-4">
      <div className="flex items-center gap-2 lg:hidden">
        <Button variant="ghost" className="px-2" onClick={() => go(undefined)}>
          <IconChevronLeft size="1rem" /> Asetukset
        </Button>
      </div>
      <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-slate-900">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-sage)] text-green-800" aria-hidden>
          <current.Icon size="1.15rem" />
        </span>
        <span className="min-w-0 break-words">
          {current.title}
          {/* Viikkorytmin ja arkiliikunnan kortin otsikossa on jo henkilön nimi. */}
          {current.group === 'person' && profile && current.id !== 'routine' && current.id !== 'everyday' && ` · ${profile.name}`}
        </span>
      </h2>
      {current.group === 'person' && !profile ? (
        <Card>
          <p className="text-sm text-slate-600">Lisää ensin seurattava henkilö: lapsi tai aikuinen.</p>
          <Button className="mt-3" onClick={addPerson}>
            <IconPlus size="1rem" /> Lisää henkilö
          </Button>
        </Card>
      ) : (
        <SectionContent id={current.id} profile={profile} onProfileCreated={onProfileCreated} adding={adding} onAdding={setAdding} />
      )}
    </div>
  );

  return (
    <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
      <div className={`lg:col-span-4 lg:block 2xl:col-span-3 ${current ? 'hidden' : ''}`}>
        {menu}
        <DemoCard />
      </div>
      <div className="lg:col-span-8 2xl:col-span-9">
        {content ?? (
          <p className="hidden card p-6 text-sm text-slate-600 lg:block">Valitse asetus vasemmalta.</p>
        )}
      </div>
    </div>
  );
}

function SectionContent({
  id,
  profile,
  onProfileCreated,
  adding,
  onAdding,
}: {
  id: SettingsSectionId;
  profile?: Profile;
  onProfileCreated: (id: string) => void;
  adding: boolean;
  onAdding: (v: boolean) => void;
}) {
  switch (id) {
    case 'basics':
      return <BasicsSection profile={profile!} />;
    case 'routine':
      return <TemplateSection profile={profile!} />;
    case 'everyday':
      return <EstimatesSection profile={profile!} />;
    case 'sleep':
      return <SleepSettings key={profile!.id} profile={profile!} />;
    case 'football':
      return <FootballSettings profile={profile!} />;
    case 'weekview':
      return <WeekViewSettings profile={profile!} />;
    case 'holidays':
      return <HolidaysSection />;
    case 'goals':
      return (
        <>
          <ComparisonSection />
          <ActivityTypesSection />
        </>
      );
    case 'profiles':
      return <ProfilesSection onProfileCreated={onProfileCreated} adding={adding} onAdding={onAdding} />;
    case 'appearance':
      return <AppearanceSection name={profile?.name} />;
    case 'sync':
      if (DEMO) return <Card className="text-sm text-slate-600">Esimerkkitilassa synkronointi ja varmuuskopiointi eivät ole käytössä. Ne toimivat omilla tiedoillasi.</Card>;
      return (
        <>
          <DeviceRoleCard />
          <SyncSettingsSection />
          <AutoSyncCard />
          <BackupSection />
        </>
      );
    case 'device':
      return (
        <>
          <DeviceSection />
          {DEMO ? <Card className="text-sm text-slate-600">Esimerkkitilassa PC:n ilmoitukset eivät ole käytössä. Ne toimivat omilla tiedoillasi.</Card> : <DesktopSection />}
        </>
      );
    case 'privacy':
      return <PrivacySection onCleared={() => window.location.reload()} />;
  }
}

/** Valitun henkilön perustiedot: lomake on auki suoraan ja jää auki tallennuksen jälkeen. */
function BasicsSection({ profile }: { profile: Profile }) {
  const toast = useToast();
  const [shown, setShown] = useState(profile);
  const [dirty, setDirty] = useState(false);
  const [round, setRound] = useState(0);
  // Muualla muuttuneet tiedot (profiilin vaihto, synkronointi) päivitetään lomakkeelle, kun kesken ei ole mitään.
  if (!dirty && (shown.id !== profile.id || shown.updatedAt !== profile.updatedAt)) setShown(profile);
  return (
    <ProfileEditor
      key={`${shown.id}-${shown.updatedAt}-${round}`}
      initial={shown}
      stay
      onDirty={setDirty}
      onSave={async (v) => {
        await repo.updateProfile(shown.id, v);
        toast('Perustiedot tallennettu');
        return shown.id;
      }}
      onDone={(saved) => {
        if (!saved) setRound((r) => r + 1); // hylätty: lomake takaisin tallennettuihin tietoihin
      }}
    />
  );
}

function ProfilesSection({ onProfileCreated, adding, onAdding }: { onProfileCreated: (id: string) => void; adding: boolean; onAdding: (v: boolean) => void }) {
  const toast = useToast();
  const profiles = useLiveQuery(() => repo.listProfiles({ includeArchived: true }), []);
  const [editing, setEditing] = useState<Profile | null>(null);
  const close = useCallback(() => {
    setEditing(null);
    onAdding(false);
  }, [onAdding]);

  if (adding) {
    return (
      <ProfileEditor
        key="new"
        title="Uusi henkilö"
        onSave={async (v) => {
          const p = await repo.createProfile({ ...v, heroThemeDark: DEFAULT_HERO_DARK });
          void requestPersistentStorage(); // ensimmäisen tallennuksen yhteydessä (SPEC 10)
          toast(`${p.name} lisätty`);
          return p.id;
        }}
        onDone={(id) => {
          close();
          if (id) onProfileCreated(id);
        }}
      />
    );
  }
  if (editing) {
    return (
      <ProfileEditor
        key={editing.id}
        initial={editing}
        title="Muokkaa perustietoja"
        onSave={async (v) => {
          await repo.updateProfile(editing.id, v);
          return editing.id;
        }}
        onDone={close}
      />
    );
  }

  return (
    <Card
      title="Henkilöt"
      action={
        <Button variant="ghost" onClick={() => onAdding(true)}>
          <IconPlus size="1rem" /> Lisää
        </Button>
      }
    >
      {profiles?.length === 0 && (
        <EmptyState art="people" title="Ei vielä profiileja" compact>
          Lisää seurattava henkilö: lapsi tai aikuinen.
        </EmptyState>
      )}
      <ul className="divide-y divide-slate-100">
        {profiles?.map((p) => (
          <li key={p.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 py-3 ${p.archived ? 'opacity-50' : ''}`}>
            <Avatar name={p.name} photo={p.photo} color={p.color} size="md" />
            <div className="min-w-[calc(100%-4rem)] flex-1 sm:min-w-0">
              <div className="truncate font-medium text-slate-900">
                {p.name} {p.archived && <span className="text-xs font-normal">(arkistoitu)</span>}
              </div>
              <div className="text-xs text-slate-600">
                {MONTHS[p.birthMonth - 1]} {p.birthYear}
                {p.schoolStart && ` · koulu ${p.schoolStart.month}/${p.schoolStart.year}`} ·{' '}
                {groupLabel(recommendationGroup(p, today()), isOver64(p, today()))}
                {p.groupOverride && ' (käsin)'}
              </div>
            </div>
            <Button variant="ghost" className="px-2 max-sm:ml-auto" onClick={() => setEditing(p)}>
              Muokkaa
            </Button>
            <Button variant="ghost" className="px-2" onClick={async () => {
                const next = !p.archived;
                await repo.setProfileArchived(p.id, next);
                toast(next ? `${p.name} arkistoitu` : `${p.name} palautettu`, { label: 'Kumoa', run: () => repo.setProfileArchived(p.id, !next) });
              }}>
              {p.archived ? 'Palauta' : 'Arkistoi'}
            </Button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs leading-relaxed text-slate-500">Muokkaa avaa perustiedot. Henkilön muut asetukset, kuten uni ja jalkapallo, ovat valikon Henkilö-kohdassa, kun henkilö on valittuna.</p>
    </Card>
  );
}

/** Laitteen rooli ratkaisee, miten synkronointi toimii tällä laitteella (synkronoinnin sivulla 24.12.2026 alkaen). */
function DeviceRoleCard() {
  const role = useLiveQuery(() => repo.getDeviceRole().then((r) => r ?? null), []);
  return (
    <Card title="Mikä tämä laite on?">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Laitteen rooli">
        {(['pc', 'phone'] as DeviceRole[]).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => repo.setDeviceRole(r)}
            aria-pressed={role === r}
            className={`min-h-11 rounded-xl text-sm font-medium ring-1 ${role === r ? 'bg-green-700 text-white ring-green-700' : 'bg-[var(--surface-sunk)] text-slate-800 ring-slate-200'}`}
          >
            {r === 'pc' ? 'PC (päälaite)' : 'Puhelin'}
          </button>
        ))}
      </div>
      {role === null && <p className="mt-2 text-sm text-slate-600">Valitse ensin laite, niin synkronoinnin ohjeet ja painikkeet tulevat näkyviin.</p>}
    </Card>
  );
}

function DeviceSection() {
  const deviceId = useLiveQuery(() => repo.getMeta<string>('deviceId'), []);
  const [storage, setStorage] = useState<{ persisted?: boolean; usage?: number; quota?: number }>({});

  useEffect(() => {
    const s = navigator.storage;
    if (!s) return;
    void Promise.all([s.persisted?.(), s.estimate?.()]).then(([persisted, est]) =>
      setStorage({ persisted, usage: est?.usage, quota: est?.quota }),
    );
  }, []);

  const mb = (b?: number) => (b === undefined ? '?' : `${(b / 1024 / 1024).toFixed(1)} Mt`);

  return (
    <Card title="Laite">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-slate-600">Tallennus</dt>
        <dd className="text-slate-900">
          {storage.persisted === undefined ? 'ei tietoa' : storage.persisted ? 'pysyvä' : 'ei pysyvä (selain voi tyhjentää)'}
        </dd>
        <dt className="text-slate-600">Käytetty tila</dt>
        <dd className="text-slate-900">
          {mb(storage.usage)} / {mb(storage.quota)}
        </dd>
        <dt className="text-slate-600">Laitetunniste</dt>
        <dd className="truncate font-mono text-xs text-slate-900">{deviceId?.slice(0, 8) ?? '…'}</dd>
      </dl>
      {storage.persisted === false && (
        <Button variant="secondary" className="mt-3" onClick={() => requestPersistentStorage().then((p) => setStorage((s) => ({ ...s, persisted: p })))}>
          Pyydä pysyvä tallennus
        </Button>
      )}
      <InstallHint />
    </Card>
  );
}

/** Esimerkkitila (24.11.2026): tutustuminen keksityillä tiedoilla tai paluu omiin tietoihin. */
function DemoCard() {
  const [busy, start] = useEnterDemo();
  return (
    <div className="card mt-4 p-4">
      <p className="font-semibold text-slate-900">{DEMO ? 'Esimerkkitila on käytössä' : 'Esimerkkitila'}</p>
      <p className="mt-1 text-xs leading-snug text-slate-500">
        {DEMO
          ? 'Tiedot ovat keksittyjä. Poistuessa palaat omiin tietoihisi.'
          : 'Kaksi keksittyä lasta: viikot, joukkueet, pelit ja analyysi. Omat tietosi eivät muutu.'}
      </p>
      <Button variant="secondary" className="mt-3" onClick={DEMO ? exitDemo : start} disabled={busy}>
        {DEMO ? 'Poistu esimerkistä' : busy ? 'Valmistellaan…' : 'Tutustu esimerkkiin'}
      </Button>
    </div>
  );
}
