// "Kuittaa kerrat" (SPEC 12; aiemmin Käy viikko läpi): kaikki kuittaamattomat (open, päivä < tänään, sekä tämän päivän
// jo päättyneet) ja viimeisten päivien vahvistamaton arkiliikunta päivittäin (25.12.2026). Päivän otsikon ✓ kuittaa
// koko päivän; pelit ja turnaukset kuitataan omilta riveiltään tuloksen takia. Rivillä ✓ kuten suunniteltu, ✗ ei tehty →
// valinnainen syy tai kerran poisto (26.12.2026), ✎ kuittaa tiedoilla (24.11.2026). Ilmoituksesta avattaessa päättyneen kerran lomake on auki.

import { clockText } from '../../domain/clock';
import { TypeGlyph } from '../../ui/TypeGlyph';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { recommendationGroup } from '../../domain/groups';
import type { ActivityType, ISODate, PlannedSession, Profile, Session, UUID } from '../../domain/types';
import { Button } from '../../ui/components';
import { dayLabel } from '../../ui/format';
import { categoryLabel } from '../../ui/labels';
import { Sheet } from '../../ui/Sheet';
import { playSound } from '../../ui/sound';
import { today } from '../../ui/today';
import { SkipReasons } from './SkipReasons';
import { usePlanActions } from './usePlanActions';
import { loadUnconfirmed, minutesNow, useMinuteTick, useUnconfirmedCounts } from './unconfirmed';
import { loadPendingArki, nextToReview, quickPlans, reviewDays, type ArkiDay } from './pendingArki';
import { useConfirmEstimates } from '../week/confirmEstimates';
import { IconCheck, IconClose, IconPencil, IconSun } from '../../ui/icons';
import { SwipeRow } from '../../ui/SwipeRow';
import { ConfirmForm } from './ConfirmForm';

export function ReviewSheet({
  open,
  onClose,
  profile,
  profiles = [],
  types,
  onOpenSession,
  onEstimate,
  onNext,
  focusPlanId,
}: {
  open: boolean;
  onClose: () => void;
  profile: Profile;
  /** Perheen profiilit: listan tyhjennyttyä siirrytään seuraavaan, jolla on kuitattavaa. */
  profiles?: Profile[];
  types: Map<UUID, ActivityType>;
  onOpenSession: (s: Session) => void;
  /** Arkiliikunnan Tarkista: minuuttien muutos ja "Ei tänä päivänä". */
  onEstimate: (date: ISODate) => void;
  onNext?: (profileId: UUID) => void;
  /** Ilmoituksen kerta: ensimmäisenä ja kuittauslomake auki. */
  focusPlanId?: string;
}) {
  const minute = useMinuteTick();
  const data = useLiveQuery(async () => {
    const [plans, arki] = await Promise.all([loadUnconfirmed(profile.id, today()), open ? loadPendingArki(profile, today(), minutesNow()) : Promise.resolve([] as ArkiDay[])]);
    return { profileId: profile.id, plans, arki };
  }, [profile, minute, open]);
  // Henkilön vaihtuessa edellisen lista ei saa näkyä uuden nimellä.
  const fresh = data?.profileId === profile.id ? data : undefined;
  const plans = fresh?.plans;
  const actions = usePlanActions(onOpenSession);
  const confirmArki = useConfirmEstimates(profile.id);
  const counts = useUnconfirmedCounts(open && profiles.length > 1);
  const next = onNext && counts ? nextToReview(profiles, profile.id, counts) : undefined;
  const group = recommendationGroup(profile, today());

  // Lista tyhjeni omasta toiminnasta (lista auki): "valmis"-ääni kuittausäänen perään.
  const count = fresh && fresh.plans.length + fresh.arki.length;
  const prevCount = useRef<number | undefined>(undefined);
  useEffect(() => {
    const prev = prevCount.current;
    prevCount.current = open ? count : undefined;
    if (open && prev !== undefined && prev > 0 && count === 0) playSound('allDone', 0.28);
  }, [open, count]);

  // Ensin päivät, joilla on kuittaamattomia kertoja; muiden päivien arkiliikunta tiiviinä ryhmänä lopussa.
  const days = fresh ? reviewDays(fresh.plans, fresh.arki, focusPlanId) : [];
  const planDays = days.filter((d) => d.plans.length > 0);
  const arkiDays = days.flatMap((d) => (d.plans.length === 0 && d.arki ? [d.arki] : []));
  const arkiRow = (arki: ArkiDay, title: string) => (
    <ArkiRow
      key={arki.date}
      arki={arki}
      title={title}
      names={arki.categories.map((c) => categoryLabel(c, group).toLowerCase()).join(', ')}
      onConfirm={() => void confirmArki(arki.date, arki.categories)}
      onEdit={() => onEstimate(arki.date)}
    />
  );

  const nextButton = (variant: 'primary' | 'secondary') =>
    next && (
      <Button variant={variant} className="w-full" onClick={() => onNext!(next.id)}>
        Seuraavaksi {next.name} ({counts!.get(next.id)})
      </Button>
    );

  return (
    <Sheet open={open} onClose={onClose} title={`Kuittaa kerrat · ${profile.name}`}>
      {count === 0 ? (
        <div className="space-y-3 py-2 text-center">
          <p className="text-sm text-slate-700">Kaikki on kuitattu.</p>
          {nextButton('primary')}
          <Button variant={next ? 'secondary' : 'primary'} className={next ? 'w-full' : ''} onClick={onClose}>
            Valmis
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          {planDays.map((d) => {
              const quick = quickPlans(d.plans, types);
              const label = dayLabel(d.date);
              return (
                <section key={d.date} aria-label={label}>
                  <div className="mb-1.5 flex min-h-9 items-center justify-between gap-2 px-1">
                    <h3 className="text-sm font-bold text-slate-900">
                      {d.date === today() ? 'Tänään' : label}
                    </h3>
                    {quick.length + (d.arki ? 1 : 0) > 1 && (
                      <button
                        type="button"
                        onClick={() => void actions.confirmDay(profile.id, d.date, quick, d.arki?.categories ?? [])}
                        className="press hit inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-green-100 px-3 text-xs font-bold text-green-900 hover:bg-green-200"
                        aria-label={`Kuittaa koko päivä: ${label}`}
                      >
                        <IconCheck size="0.85rem" /> Koko päivä
                      </button>
                    )}
                  </div>
                  <ul className="space-y-2">
                    {d.plans.map((p) => (
                      <ReviewRow key={p.id} plan={p} type={types.get(p.activityTypeId)} actions={actions} focused={p.id === focusPlanId} />
                    ))}
                    {d.arki && arkiRow(d.arki, 'Arkiliikunta')}
                  </ul>
                </section>
              );
            })}
          {plans && plans.length > 1 && (
            <Button variant="secondary" className="w-full" onClick={() => actions.confirmAll(plans)}>
              Merkitse kaikki kerrat tehdyiksi ({plans.length})
            </Button>
          )}
          {arkiDays.length > 0 && (
            <section aria-label="Arkiliikunta">
              <h3 className="px-1 text-sm font-bold text-slate-900">{planDays.length ? 'Muiden päivien arkiliikunta' : 'Arkiliikunta'}</h3>
              <p className="mb-2 px-1 text-xs text-slate-600">Arvio on luvuissa mukana, vaikka et vahvistaisi sitä.</p>
              <ul className="space-y-1.5">{arkiDays.map((a) => arkiRow(a, a.date === today() ? 'Tänään' : dayLabel(a.date)))}</ul>
            </section>
          )}
          {/* Pelkkä arkiliikunta jäljellä: sen voi jättää arvioksi ja siirtyä seuraavaan. */}
          {plans?.length === 0 && nextButton('secondary')}
        </div>
      )}
    </Sheet>
  );
}

/** Päivän vahvistamaton arkiliikunta: ✓ arvion mukaan, Tarkista muuttaa. */
function ArkiRow({ arki, title, names, onConfirm, onEdit }: { arki: ArkiDay; title: string; names: string; onConfirm: () => void; onEdit: () => void }) {
  return (
    <SwipeRow className="card-sunk" innerClassName="flex items-center gap-3 px-3 py-2" right={{ label: 'Tehty', icon: <IconCheck />, tone: 'green', run: onConfirm }}>
      <span className="text-xl text-amber-700" aria-hidden>
        <IconSun size="1.25rem" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-slate-900">{title}</span>
        <span className="line-clamp-2 text-xs text-slate-600">
          arvio {arki.min} min: {names}
        </span>
      </span>
      <div className="flex shrink-0 items-center gap-1">
        <IconButton label={`Vahvista arkiliikunta ${dayLabel(arki.date)}, ${arki.min} min arvion mukaan`} onClick={onConfirm} tone="green">
          <IconCheck />
        </IconButton>
        <button type="button" onClick={onEdit} className="press min-h-10 rounded-xl bg-amber-100 px-3 text-xs font-bold text-amber-900 hover:bg-amber-200 dark:hover:bg-amber-900">
          Tarkista
        </button>
      </div>
    </SwipeRow>
  );
}

function ReviewRow({
  plan,
  type,
  actions,
  focused = false,
}: {
  plan: PlannedSession;
  type?: ActivityType;
  actions: ReturnType<typeof usePlanActions>;
  focused?: boolean;
}) {
  const [mode, setMode] = useState<'idle' | 'skip' | 'edit'>(focused ? 'edit' : 'idle');
  useEffect(() => {
    if (focused) setMode('edit');
  }, [focused]);

  // Pyyhkäisy (kosketus): oikealle = tehty, vasemmalle = ei tehty (syyn valinta); vain perustilassa.
  const idle = mode === 'idle';
  return (
    <SwipeRow
      className="card-sunk"
      innerClassName="p-3"
      right={idle ? { label: 'Tehty', icon: <IconCheck />, tone: 'green', run: () => void actions.confirm(plan) } : undefined}
      left={idle ? { label: 'Ei tehty', icon: <IconClose />, tone: 'red', run: () => setMode('skip') } : undefined}
    >
      <div className="flex items-center gap-3 max-[22rem]:gap-2">
        <span className="art-ink text-xl" aria-hidden>
          <TypeGlyph t={type} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 break-words hyphens-auto text-sm font-medium text-slate-900">{plan.label ? `${plan.label} · ${type?.name ?? 'Laji'}` : (type?.name ?? 'Laji')}</span>
          <span className="block text-xs text-slate-600">
            {plan.startTime && `klo ${clockText(plan.startTime)} · `}
            {plan.durationMin} min
          </span>
        </span>
        {mode === 'idle' && (
          <div className="flex shrink-0 gap-1">
            <IconButton label="Tehty kuten suunniteltu" onClick={() => actions.confirm(plan)} tone="green">
              <IconCheck />
            </IconButton>
            <IconButton label="Ei tehty" onClick={() => setMode('skip')} tone="red">
              <IconClose />
            </IconButton>
            <IconButton label="Kuittaa tiedoilla (kesto, teho, lihas/luusto, verryttely)" onClick={() => setMode('edit')}>
              <IconPencil />
            </IconButton>
          </div>
        )}
      </div>
      {mode === 'skip' && (
        <div className="mt-2">
          <div className="mb-1 text-xs text-slate-600">Syy (valinnainen)</div>
          <SkipReasons onPick={(r, note) => actions.skip(plan, r, note)} onCancel={() => setMode('idle')} onRemove={() => void actions.remove(plan, plan.label ?? type?.name ?? 'suunnitelma')} />
        </div>
      )}
      {mode === 'edit' && (
        <div className="mt-3 border-t border-[var(--line)] pt-3">
          <ConfirmForm plan={plan} type={type} onConfirm={(d) => actions.confirm(plan, undefined, d)} onCancel={() => setMode('idle')} />
        </div>
      )}
    </SwipeRow>
  );
}

export function IconButton({
  label,
  onClick,
  children,
  tone = 'slate',
  disabled,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  tone?: 'green' | 'red' | 'slate';
  disabled?: boolean;
}) {
  const tones = {
    green: 'bg-green-700 text-white shadow-[0_6px_14px_-6px_rgb(var(--accent-rgb)/0.7)] hover:bg-green-800',
    red: 'bg-[var(--surface-raised)] text-red-700 shadow-xs ring-1 ring-red-200 hover:bg-red-50',
    slate: 'bg-[var(--surface-raised)] text-slate-700 shadow-xs ring-1 ring-slate-200 hover:bg-slate-100',
  };
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`press hit flex size-10 items-center justify-center rounded-xl text-base font-bold disabled:opacity-30 disabled:shadow-none ${tones[tone]}`}
    >
      {children}
    </button>
  );
}
