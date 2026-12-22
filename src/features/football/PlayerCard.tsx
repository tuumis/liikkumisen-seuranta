// Pelaajakortti (1.12.2026): Tulokset-näkymän alussa kuva, nimi, pelinumero, seura ja joukkue, pelipaikat sekä
// kauden luvut. Kausi seuraa Tulokset-näkymän Kausi-valintaa; ilman valintaa kuluva tai viimeisin pelattu kausi.

import { fitNumber } from '../../ui/fitNumber';
import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { GameNotesList, useGameNotes } from '../games/GameNotes';
import { POSITION_LABEL, type FootballInput } from '../../domain/football';
import { displayTeamName } from '../../domain/opponent';
import { playerCard, playerCardCareer, playerCardSeasonDate, playerCardTiles, type PlayerCardStats } from '../../domain/playerCard';
import { Collapse, CollapseToggle } from '../../ui/Collapse';
import { focusTagLabel } from '../../ui/labels';
import type { Profile } from '../../domain/types';
import { repo } from '../../db/repositories';
import { Avatar } from '../../ui/Avatar';
import { inputClass } from '../../ui/components';
import { useStoredFlag } from '../../ui/storedPref';
import { logoFor, TeamLogo, useClubLogos } from '../../ui/TeamLogo';
import { useToast } from '../../ui/Toast';
import { findOwnTeam } from '../share/ShareSheet';
import { IconShare } from '../../ui/icons';
import { SHARE_PILL } from '../../ui/InfoLink';
import { PlayerCardShare } from './PlayerCardShare';

export function PlayerCard({ profile, data, season }: { profile: Profile; data: FootballInput; season?: string }) {
  const date = useMemo(() => playerCardSeasonDate(data, season || undefined), [data, season]);
  const c = useMemo(() => playerCard(data, date), [data, date]);
  const logos = useClubLogos();
  const team = useLiveQuery(() => findOwnTeam(profile.id, c.teamId, c.team), [profile.id, c.teamId, c.team]);
  const logo = logoFor(logos, c.team) ?? team?.photo;
  // Omat maalit piiloon samalla valinnalla kuin kausikortissa (laitekohtainen).
  const [showGoals] = useStoredFlag('heroPlayerGoals', true);
  const [sharing, setSharing] = useState(false);
  const tiles = playerCardTiles(c, showGoals);
  const career = playerCardCareer(c, showGoals);

  return (
    <section className="overflow-hidden rounded-3xl bg-[var(--surface)] shadow-xs ring-1 ring-slate-200 lg:col-span-12" aria-label={`Pelaajakortti: ${profile.name}`}>
      <div className="flex items-center gap-3 bg-green-800 px-4 py-4 text-white sm:gap-4 sm:px-5">
        <Avatar name={profile.name} photo={profile.photo} color={profile.color} size="lg" className="rounded-2xl! ring-2 ring-white/25 sm:size-20" />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold uppercase tracking-wide text-green-100/80">{c.season}</div>
          <div className="truncate font-display text-2xl font-semibold leading-tight">{profile.name}</div>
          {c.team && (
            <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-green-100/90">
              <TeamLogo logo={logo} name={c.team} size="sm" className="size-6! rounded-md! text-[10px]!" />
              <span className="line-clamp-2 leading-snug">{displayTeamName(c.team)}</span>
            </div>
          )}
        </div>
        <ShirtNumber profile={profile} />
      </div>

      <div className="space-y-3 px-4 py-4 sm:px-5">
        {c.positions.length > 0 && (
          <div className="flex flex-wrap gap-1.5" aria-label="Pelipaikat">
            {c.positions.map((p, i) => (
              <span
                key={p.position}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${i === 0 ? 'bg-green-100 text-green-900' : 'bg-[var(--surface-sunk)] text-slate-700 ring-1 ring-slate-200'}`}
              >
                {POSITION_LABEL[p.position]} {Math.round(p.share * 100)} %
              </span>
            ))}
          </div>
        )}
        <dl className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {tiles.map(([label, value]) => (
            <div key={label} className="min-w-0 rounded-2xl bg-[var(--surface-sunk)] px-2.5 py-2">
              <dt className="truncate text-xs font-medium text-slate-600">{label}</dt>
              <dd className="@container">
                <span className="block whitespace-nowrap font-display font-semibold leading-7 tabular-nums text-slate-900" style={{ fontSize: fitNumber(value, '1.25rem') }}>
                  {value}
                </span>
              </dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
          <p className="min-w-[min(100%,16rem)] flex-1 text-xs text-slate-500">
            {c.games === 0 && c.trainings === 0 ? 'Tällä kaudella ei vielä pelejä eikä treenejä. ' : ''}
            {career && `${career}. `}
            {c.selfTrainings > 0 && `Treeneistä ${c.selfTrainings} omatoimista. `}
            Peliaika on osuus pelien kestosta, kun se on kirjattu; Mukana on osallistuminen kalenterin jalkapallokerroista.
          </p>
          <button type="button" className={SHARE_PILL} onClick={() => setSharing(true)} title="Pelaajakortti kuvana (esim. Instagram)">
            <IconShare size="0.9rem" /> Jaa kuvana
          </button>
        </div>
        <FocusDetails focus={c.focus} />
        {profile.coach && <NotesDetails profileId={profile.id} season={c.season} />}
      </div>
      <PlayerCardShare open={sharing} onClose={() => setSharing(false)} profile={profile} card={c} logo={logo} showGoals={showGoals} />
    </section>
  );
}

/**
 * Harjoitusmuodot (1.12.2026): avattava lisätieto kauden treenien sisällöstä (Treenin sisältö -merkinnät).
 * Oletuksena kiinni; valinta muistetaan laitteella.
 */
function FocusDetails({ focus }: { focus: PlayerCardStats['focus'] }) {
  const [open, setOpen] = useStoredFlag('playerCardFocus', false);
  const summary = focus.tagged ? `${focus.tagged}/${focus.total} treeniin merkitty` : 'ei merkintöjä';
  return (
    <div className="border-t border-[var(--line)] pt-2">
      <div className="flex items-center gap-2">
        <button type="button" className="press flex min-h-10 min-w-0 flex-1 items-baseline gap-2 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="text-sm font-semibold text-slate-900">Harjoitusmuodot</span>
          <span className="truncate text-xs text-slate-500">{summary}</span>
        </button>
        <CollapseToggle open={open} onToggle={() => setOpen(!open)} label="Harjoitusmuodot" />
      </div>
      <Collapse open={open}>
        <div className="pb-1 pt-2">
          {focus.tags.length > 0 ? (
            <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2" aria-label="Harjoitusmuodot treeneissä">
              {focus.tags.map((t) => (
                <li key={t.tag} className="min-w-0">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-medium text-slate-800">{focusTagLabel(t.tag)}</span>
                    <span className="shrink-0 tabular-nums text-slate-600">
                      {t.count} {t.count === 1 ? 'treeni' : 'treeniä'} · {Math.round(t.share * 100)} %
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--surface-sunk)]" aria-hidden>
                    <div className="h-full rounded-full bg-green-700" style={{ width: `${Math.max(4, Math.round(t.share * 100))}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-600">Tämän kauden treeneihin ei ole vielä merkitty harjoitusmuotoja.</p>
          )}
          <p className="mt-3 text-xs text-slate-500">
            Osuus on laskettu niistä treeneistä, joihin on merkitty Treenin sisältö (treenin lisätiedot). Yhdessä treenissä voi olla useita muotoja.
          </p>
        </div>
      </Collapse>
    </div>
  );
}

/** Pelinumero: napautus avaa muokkauksen; tallentuu profiiliin ja synkronoituu. */
function ShirtNumber({ profile }: { profile: Profile }) {
  const toast = useToast();
  const [edit, setEdit] = useState<string | null>(null);
  const n = profile.shirtNumber;
  if (edit !== null) {
    const v = edit.trim();
    const bad = v !== '' && !(/^\d{1,2}$/.test(v));
    const save = async () => {
      if (bad) return;
      try {
        await repo.updateProfile(profile.id, { shirtNumber: v === '' ? undefined : Number(v) });
        setEdit(null);
      } catch (e) {
        toast(e instanceof Error ? e.message : String(e));
      }
    };
    return (
      <form
        className="flex shrink-0 flex-col items-end gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <input
          className={`${inputClass} w-16 text-center text-lg font-semibold`}
          inputMode="numeric"
          value={edit}
          maxLength={2}
          autoFocus
          aria-label="Pelinumero"
          aria-invalid={bad || undefined}
          onChange={(e) => setEdit(e.target.value.replace(/[^0-9]/g, ''))}
        />
        <div className="flex gap-1">
          <button type="submit" className="press rounded-lg bg-white/15 px-2 py-1 text-xs font-semibold text-white ring-1 ring-white/30">
            Tallenna
          </button>
          <button type="button" className="press rounded-lg px-2 py-1 text-xs font-semibold text-green-100" onClick={() => setEdit(null)}>
            Peru
          </button>
        </div>
      </form>
    );
  }
  return (
    <button
      type="button"
      className="press flex shrink-0 flex-col items-center rounded-2xl px-2 py-1 text-white hover:bg-white/10"
      onClick={() => setEdit(n === undefined ? '' : String(n))}
      aria-label={n === undefined ? 'Lisää pelinumero' : `Pelinumero ${n}. Muuta`}
      title={n === undefined ? 'Lisää pelinumero' : 'Muuta pelinumeroa'}
    >
      <span className="font-display text-4xl font-semibold leading-none tabular-nums">{n ?? '#'}</span>
      <span className="mt-1 text-[11px] text-green-100/80">{n === undefined ? 'lisää numero' : 'numero'}</span>
    </button>
  );
}

/**
 * Valmentajan muistiinpanot peleistä (1.1.153): oman lapsen pelaajarivin muistiinpanot peluutuksista kortin kaudelta.
 * Vain valmentajaprofiilille; ei jakokuvaan. Oletuksena kiinni; valinta muistetaan laitteella.
 */
function NotesDetails({ profileId, season }: { profileId: string; season: string }) {
  const [open, setOpen] = useStoredFlag('playerCardNotes', false);
  const notes = useGameNotes(profileId, undefined, season);
  if (!notes?.length) return null;
  return (
    <div className="border-t border-[var(--line)] pt-2">
      <div className="flex items-center gap-2">
        <button type="button" className="press flex min-h-10 min-w-0 flex-1 items-baseline gap-2 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="text-sm font-semibold text-slate-900">Muistiinpanot peleistä</span>
          <span className="truncate text-xs text-slate-500">{notes.length} kpl</span>
        </button>
        <CollapseToggle open={open} onToggle={() => setOpen(!open)} label="Muistiinpanot peleistä" />
      </div>
      <Collapse open={open}>
        <div className="pb-1 pt-2">
          <GameNotesList notes={notes} />
        </div>
      </Collapse>
    </div>
  );
}
