// Alkusivun pikatesti (18.11.2026; kaikenikäisille 8.12.2026): muutama nopea kysymys ja arvio suhteessa
// liikkumissuositukseen. Lapselle ikä, harrastukset ja arki; aikuiselle lajit tehoineen, arjen kävely ja lihaskunto.
// Lopuksi kehotus pyytää kutsukoodi; vastaukset esitäyttävät sovelluksen aloituksen (vain muistissa).

import { Art, EmojiArt } from '../../ui/Art';
import { useState, type ReactNode } from 'react';
import {
  ADULT_AGE,
  computeQuick,
  hobbyDef,
  hobbyDefs,
  INTENSITY_CHOICE_LABEL,
  isOlder,
  OLDER_AGE,
  prefillFromQuick,
  quickGroup,
  schoolPeText,
  schoolQuestionNeeded,
  type Commute,
  type HobbyKey,
  type Level,
  type QuickAnswers,
  type QuickGroup,
  type QuickResult,
} from '../../domain/quickCheck';
import { adultRecommendation, RECOMMENDATIONS } from '../../domain/recommendations';
import type { IntensityPreset } from '../../domain/types';
import { today } from '../../ui/today';
import { setQuickPrefill } from './quickPrefill';
import { IconCheck, IconClose } from '../../ui/icons';

type StepId = 'age' | 'school' | 'daycare' | 'hobbies' | 'commute' | 'recess' | 'play' | 'vigorous' | 'strength' | 'everyday';

const START: QuickAnswers = { age: 0, hobbies: [], commute: 'car', commuteMin: 0, recess: 1, daycare: true, play: 1, vigorousDays: 0, strengthDays: 0 };

function stepsFor(a: QuickAnswers, month: number): StepId[] {
  if (!a.age) return ['age'];
  // Aikuinen: neljä kysymystä (ikä, lajit tehoineen, arjen kävely ja pyöräily, lihaskunto).
  if (quickGroup(a.age) === 'adult') return ['age', 'hobbies', 'everyday', 'strength'];
  const head: StepId[] = schoolQuestionNeeded(a.age, month) ? ['age', 'school'] : ['age'];
  if (quickGroup(a.age, a.inSchool) === 'school_age') return [...head, 'hobbies', 'commute', 'recess', 'play', 'vigorous', 'strength'];
  return a.daycare ? [...head, 'daycare', 'hobbies', 'commute', 'play'] : [...head, 'daycare', 'hobbies', 'play'];
}

/** Kuluva vuosi ja kuukausi (koulukysymys ja syntymävuosi). */
function nowYm(): [number, number] {
  const t = today();
  return [Number(t.slice(0, 4)), Number(t.slice(5, 7))];
}

const MINUTES = [20, 30, 45, 60, 75, 90, 120];

/** intro = otsikko ja esittely: kysymysten aikana vierellä (PC), tuloksen aikana yläpuolella. */
export function QuickTest({ intro, invite }: { intro: ReactNode; invite: ReactNode }) {
  const [a, setA] = useState<QuickAnswers>(START);
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<QuickResult>();
  const [year, month] = nowYm();
  const steps = stepsFor(a, month);
  const id = steps[step];
  const group: QuickGroup = a.age ? quickGroup(a.age, a.inSchool) : 'school_age';
  const school = group === 'school_age';
  const adult = group === 'adult';
  const older = adult && isOlder(a.age);
  // Kysymysten määrä näytetään vasta, kun ikä tiedetään (koululaisella 7, pienemmällä 4–5, aikuisella 4).
  const total = a.age ? steps.length : 7;

  function next(patch: Partial<QuickAnswers> = {}) {
    const n = { ...a, ...patch };
    setA(n);
    const s = stepsFor(n, month);
    if (step + 1 >= s.length) {
      setResult(computeQuick(n));
      setQuickPrefill(prefillFromQuick(n, year, month));
    } else setStep(step + 1);
  }

  function restart() {
    setA(START);
    setStep(0);
    setResult(undefined);
    setQuickPrefill(undefined);
  }

  if (result)
    return (
      <>
        {intro}
        <div className="mt-6">
          <Result r={result} age={a.age} invite={invite} onRestart={restart} />
        </div>
      </>
    );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.3fr)] lg:items-start lg:gap-12">
    {intro}
    <div className="card overflow-hidden p-5 sm:p-7">
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1" aria-hidden>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= step ? 'bg-green-700' : 'bg-slate-200'}`} />
          ))}
        </div>
        <span className="text-xs font-semibold tabular-nums text-slate-500">
          {step + 1}/{total}
        </span>
      </div>

      <div key={id} className="lp-caption mt-5">
        {id === 'age' && (
          <Question title="Kenen liikkumista arvioit?" hint="Ikä valitsee suosituksen: pienillä lapsilla kaikki liikkuminen, koululaisilla reipas ja rasittava liikunta päivässä, aikuisilla liikunta viikossa.">
            {/* Yksikkö ruudukon yläpuolella otsikkona (käyttäjän palaute 18.11.2026: "vuotta" alla oli hassussa paikassa). */}
            <p id="quick-age-label" className="mb-2 text-xs font-semibold text-slate-500">
              Lapsen ikä vuosina
            </p>
            <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-9" role="group" aria-labelledby="quick-age-label">
              {Array.from({ length: 17 }, (_, i) => i + 1).map((n) => (
                <Choice key={n} on={a.age === n} onClick={() => next({ age: n, inSchool: undefined })} compact>
                  {n}
                  <span className="sr-only"> vuotta</span>
                </Choice>
              ))}
            </div>
            <p id="quick-adult-label" className="mb-2 mt-4 text-xs font-semibold text-slate-500">
              Aikuinen
            </p>
            <div className="grid grid-cols-2 gap-1.5" role="group" aria-labelledby="quick-adult-label">
              <Choice on={a.age === ADULT_AGE} onClick={() => next({ age: ADULT_AGE, inSchool: undefined, hobbies: [], strengthDays: 0 })}>
                18–64 vuotta
              </Choice>
              <Choice on={a.age === OLDER_AGE} onClick={() => next({ age: OLDER_AGE, inSchool: undefined, hobbies: [], strengthDays: 0 })}>
                65 vuotta tai yli
              </Choice>
            </div>
          </Question>
        )}

        {id === 'school' && (
          <Question title="Käykö lapsi jo koulua?" hint="Koulu alkaa elokuussa sinä vuonna, jona lapsi täyttää 7. Se ratkaisee, kumpaa suositusta käytetään.">
            <Options>
              <Choice on={a.inSchool === true} onClick={() => next({ inSchool: true })}>
                Kyllä, koulussa
              </Choice>
              <Choice on={a.inSchool === false} onClick={() => next({ inSchool: false })}>
                Ei vielä (esikoulu tai päiväkoti)
              </Choice>
            </Options>
          </Question>
        )}

        {id === 'daycare' && (
          <Question title="Onko lapsi päiväkodissa arkisin?">
            <Options>
              <Choice on={false} onClick={() => next({ daycare: true })}>
                Kyllä, päiväkodissa tai perhepäivähoidossa
              </Choice>
              <Choice on={!a.daycare} onClick={() => next({ daycare: false })}>
                Ei, hoidossa kotona
              </Choice>
            </Options>
          </Question>
        )}

        {id === 'hobbies' && <HobbiesStep a={a} group={group} onNext={(hobbies) => next({ hobbies })} />}

        {id === 'everyday' && <EverydayStep a={a} onNext={(everyday) => next({ everyday })} />}

        {id === 'commute' && <CommuteStep school={school} a={a} onNext={(commute, commuteMin) => next({ commute, commuteMin })} />}

        {id === 'recess' && (
          <Question title="Mitä lapsi tekee välitunneilla?">
            <Options>
              {(['Enimmäkseen paikallaan', 'Liikkuu jonkin verran', 'Leikkii, juoksee ja pelaa'] as const).map((t, i) => (
                <Choice key={t} on={false} onClick={() => next({ recess: i as Level })}>
                  {t}
                </Choice>
              ))}
            </Options>
          </Question>
        )}

        {id === 'play' && (
          <Question
            title="Paljonko lapsi leikkii ja touhuaa vapaa-ajalla tavallisena päivänä?"
            hint="Ulkoleikit, pihapelit, pyöräily, trampoliini ja muu oma liikkuminen. Ei ohjattuja harrastuksia."
          >
            <Options>
              {(school ? ['Alle puoli tuntia', 'Noin tunnin', 'Pari tuntia tai enemmän'] : a.daycare ? ['Alle tunnin', '1–2 tuntia', 'Yli 2 tuntia'] : ['Alle 2 tuntia', '2–3 tuntia', 'Yli 3 tuntia']).map((t, i) => (
                <Choice key={t} on={false} onClick={() => next({ play: i as Level })}>
                  {t}
                </Choice>
              ))}
            </Options>
          </Question>
        )}

        {id === 'vigorous' && (
          <Question title="Monenako päivänä viikossa lapsi hengästyy ja hikoilee kunnolla?" hint="Harrastukset mukaan lukien: esim. pallopelit, juoksuleikit, uinti.">
            <DayPicker onPick={(n) => next({ vigorousDays: n })} />
          </Question>
        )}

        {id === 'strength' &&
          (adult ? (
            <Question
              title={older ? 'Monenako päivänä viikossa harjoittelet lihasvoimaa, tasapainoa tai notkeutta?' : 'Monenako päivänä viikossa teet lihaskuntoharjoittelua?'}
              hint={
                older
                  ? 'Esimerkiksi kuntosali, jumppa, tanssi, tasapainoharjoitukset tai tuolilta nousut kotona.'
                  : 'Esimerkiksi kuntosali, kuntopiiri, kehonpainoliikkeet kotona tai raskaat pihatyöt.'
              }
            >
              <DayPicker onPick={(n) => next({ strengthDays: n })} />
            </Question>
          ) : (
            <Question title="Monenako päivänä viikossa lapsi hyppii, juoksee tai kiipeilee?" hint="Nämä vahvistavat lihaksia ja luustoa: trampoliini, kiipeilytelineet, pallopelit, voimistelu.">
              <DayPicker onPick={(n) => next({ strengthDays: n })} />
            </Question>
          ))}
      </div>

      {step > 0 && (
        <button type="button" onClick={() => setStep(step - 1)} className="mt-5 text-sm font-semibold text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline">
          Edellinen
        </button>
      )}
    </div>
    </div>
  );
}

function Question({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="font-display text-xl font-semibold leading-snug text-slate-900 sm:text-2xl">{title}</legend>
      {hint && <p className="mt-1.5 text-sm leading-snug text-slate-500">{hint}</p>}
      <div className="mt-4">{children}</div>
    </fieldset>
  );
}

function Options({ children }: { children: ReactNode }) {
  return <div className="grid gap-2">{children}</div>;
}

function Choice({ on, onClick, children, compact }: { on: boolean; onClick: () => void; children: ReactNode; compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`press min-h-12 rounded-2xl font-semibold ring-1 transition-colors ${compact ? 'px-0 text-base tabular-nums' : 'px-4 text-left text-[15px]'} ${
        on ? 'bg-green-700 text-white ring-green-700' : 'bg-[var(--surface-sunk)] text-slate-800 ring-slate-200 hover:ring-green-700'
      }`}
    >
      {children}
    </button>
  );
}

function DayPicker({ onPick }: { onPick: (n: number) => void }) {
  return (
    <>
      <div className="grid grid-cols-8 gap-1.5">
        {Array.from({ length: 8 }, (_, n) => (
          <Choice key={n} on={false} onClick={() => onPick(n)} compact>
            {n}
          </Choice>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-500">päivänä viikossa</p>
    </>
  );
}

/** Aikuisen lajin oletuskesto: kävely ja juoksu lyhyempiä, jalkapallo pidempi. */
function defaultMinutes(key: HobbyKey, adult: boolean): number {
  if (key === 'football') return adult ? 60 : 90;
  if (!adult) return 60;
  return key === 'walking' || key === 'running' || key === 'cycling' ? 45 : 60;
}

function HobbiesStep({ a, group, onNext }: { a: QuickAnswers; group: QuickGroup; onNext: (h: QuickAnswers['hobbies']) => void }) {
  const adult = group === 'adult';
  const max = adult ? 4 : 3;
  const defs = hobbyDefs(group);
  const [sel, setSel] = useState(a.hobbies);
  const toggle = (key: HobbyKey) =>
    setSel((s) =>
      s.some((h) => h.key === key)
        ? s.filter((h) => h.key !== key)
        : s.length >= max
          ? s
          : [...s, { key, perWeek: 2, minutes: defaultMinutes(key, adult), ...(adult ? { intensity: hobbyDef(key, group).intensity } : {}) }],
    );
  const set = (key: HobbyKey, patch: Partial<QuickAnswers['hobbies'][number]>) => setSel((s) => s.map((h) => (h.key === key ? { ...h, ...patch } : h)));

  return (
    <Question
      title={adult ? 'Mitä liikuntaa harrastat tavallisella viikolla?' : 'Onko lapsella ohjattuja harrastuksia?'}
      hint={
        adult
          ? 'Valitse enintään neljä ja kerro kerrat, kesto ja teho. Kevyt: ei hengästytä. Reipas: hengästyttää hieman, mutta puhe onnistuu. Hengästyttävä: puhuminen on vaikeaa.'
          : 'Valitse enintään kolme ja kerro, kuinka usein ja kauan. Tehon voi jättää lajin mukaiseksi tai valita itse.'
      }
    >
      <div className="flex flex-wrap gap-1.5">
        {defs.map((h) => {
          const on = sel.some((x) => x.key === h.key);
          return (
            <button
              key={h.key}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(h.key)}
              className={`press min-h-11 rounded-full px-3.5 text-sm font-semibold ring-1 ${on ? 'bg-green-700 text-white ring-green-700' : 'bg-[var(--surface-sunk)] text-slate-800 ring-slate-200 hover:ring-green-700'}`}
            >
              <span aria-hidden><EmojiArt emoji={h.icon} /></span> {h.label}
            </button>
          );
        })}
      </div>
      {sel.length > 0 && (
        <ul className="mt-4 space-y-2">
          {sel.map((h) => {
            const d = hobbyDef(h.key, group);
            return (
              <li key={h.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-[var(--surface-sunk)] p-3">
                <span className="min-w-0 basis-full text-sm font-semibold text-slate-900 sm:flex-1 sm:basis-auto">
                  <EmojiArt emoji={d.icon} /> {d.label}
                </span>
                <span className="flex items-center gap-1">
                  <Step label={`${d.label}: vähemmän kertoja`} onClick={() => set(h.key, { perWeek: Math.max(1, h.perWeek - 1) })}>
                    −
                  </Step>
                  <span className="w-16 text-center text-sm tabular-nums text-slate-800" aria-live="polite">
                    {h.perWeek} × vko
                  </span>
                  <Step label={`${d.label}: enemmän kertoja`} onClick={() => set(h.key, { perWeek: Math.min(7, h.perWeek + 1) })}>
                    +
                  </Step>
                </span>
                <label className="flex items-center gap-1.5 text-sm text-slate-700">
                  <span className="sr-only">{d.label}: kesto</span>
                  <select
                    value={h.minutes}
                    onChange={(e) => set(h.key, { minutes: Number(e.target.value) })}
                    className="min-h-10 rounded-xl border-0 bg-[var(--surface-raised)] px-2.5 text-sm text-slate-900 ring-1 ring-slate-200"
                  >
                    {MINUTES.map((m) => (
                      <option key={m} value={m}>
                        {m} min
                      </option>
                    ))}
                  </select>
                </label>
                <IntensityPicker label={d.label} value={h.intensity} optional={!adult} onChange={(intensity) => set(h.key, { intensity })} />
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onNext(sel)}
          disabled={sel.length === 0}
          className="press min-h-12 rounded-full bg-green-700 px-6 font-bold text-white shadow disabled:opacity-40"
        >
          Seuraava
        </button>
        <button type="button" onClick={() => onNext([])} className="press min-h-12 rounded-full px-4 font-semibold text-slate-600 ring-1 ring-slate-200 hover:text-slate-900">
          {adult ? 'En liiku säännöllisesti' : 'Ei ohjattuja harrastuksia'}
        </button>
      </div>
    </Question>
  );
}

/** Teho yhdellä napautuksella (sama esiasetus kuin kirjauksessa). Lapsella myös "Lajin mukaan" (lajin oma arvio). */
function IntensityPicker({ label, value, optional, onChange }: { label: string; value?: IntensityPreset; optional: boolean; onChange: (v?: IntensityPreset) => void }) {
  const options: { v?: IntensityPreset; text: string }[] = [
    ...(optional ? [{ v: undefined, text: 'Lajin mukaan' }] : []),
    ...(['light', 'moderate', 'vigorous'] as const).map((v) => ({ v, text: INTENSITY_CHOICE_LABEL[v] })),
  ];
  return (
    <div className="flex basis-full flex-wrap items-center gap-1.5" role="group" aria-label={`${label}: teho`}>
      <span className="text-xs font-semibold text-slate-500">Teho</span>
      {options.map((o) => {
        const on = o.v === value;
        return (
          <button
            key={o.text}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.v)}
            className={`press min-h-9 rounded-full px-3 text-xs font-semibold ring-1 ${on ? 'bg-green-700 text-white ring-green-700' : 'bg-[var(--surface-raised)] text-slate-700 ring-slate-200 hover:ring-green-700'}`}
          >
            {o.text}
          </button>
        );
      })}
    </div>
  );
}

const EVERYDAY_MIN = [0, 10, 20, 30, 45, 60, 90];

/** Aikuinen: kävely tai pyöräily arjessa (työ- ja asiointimatkat, koiran ulkoilutus), arkena ja viikonloppuna erikseen. */
function EverydayStep({ a, onNext }: { a: QuickAnswers; onNext: (e: NonNullable<QuickAnswers['everyday']>) => void }) {
  const [mode, setMode] = useState<'walk' | 'bike'>(a.everyday?.mode ?? 'walk');
  const [weekdayMin, setWeekday] = useState(a.everyday?.weekdayMin ?? 20);
  const [weekendMin, setWeekend] = useState(a.everyday?.weekendMin ?? 20);
  const row = (id: string, title: string, value: number, set: (n: number) => void) => (
    <div className="mt-4">
      <p id={id} className="text-sm font-semibold text-slate-800">
        {title}
      </p>
      <div className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-7" role="group" aria-labelledby={id}>
        {EVERYDAY_MIN.map((m) => (
          <Choice key={m} on={value === m} onClick={() => set(m)} compact>
            {m === 90 ? '90+' : m} min
          </Choice>
        ))}
      </div>
    </div>
  );
  return (
    <Question title="Paljonko kävelet tai pyöräilet arjessa?" hint="Työ- ja asiointimatkat, koiran ulkoilutus ja muu arjen kulkeminen yhteensä päivässä, molemmat suunnat. Ei edellisen kysymyksen liikuntaa.">
      <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Enimmäkseen">
        <Choice on={mode === 'walk'} onClick={() => setMode('walk')}>
          Enimmäkseen kävellen
        </Choice>
        <Choice on={mode === 'bike'} onClick={() => setMode('bike')}>
          Enimmäkseen pyörällä
        </Choice>
      </div>
      {row('quick-ev-weekday', 'Tavallisena arkipäivänä', weekdayMin, setWeekday)}
      {row('quick-ev-weekend', 'Viikonloppuna päivässä', weekendMin, setWeekend)}
      <div className="mt-4">
        <button type="button" onClick={() => onNext({ mode, weekdayMin, weekendMin })} className="press min-h-12 rounded-full bg-green-700 px-6 font-bold text-white shadow">
          Seuraava
        </button>
      </div>
    </Question>
  );
}

function Step({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="press flex size-9 items-center justify-center rounded-full bg-[var(--surface-raised)] text-lg font-bold text-slate-700 ring-1 ring-slate-200">
      {children}
    </button>
  );
}

function CommuteStep({ school, a, onNext }: { school: boolean; a: QuickAnswers; onNext: (c: Commute, min: number) => void }) {
  const [mode, setMode] = useState<Commute>();
  const where = school ? 'Koulumatka' : 'Päiväkotimatka';
  return (
    <Question title={`Miten ${school ? 'koulu' : 'päiväkoti'}matka kuljetaan?`}>
      <Options>
        <Choice on={false} onClick={() => onNext('car', 0)}>
          Autolla, bussilla tai kyydillä
        </Choice>
        <Choice on={mode === 'walk'} onClick={() => setMode('walk')}>
          Kävellen
        </Choice>
        <Choice on={mode === 'bike'} onClick={() => setMode('bike')}>
          Pyörällä tai potkulaudalla
        </Choice>
      </Options>
      {mode && (
        <div className="lp-caption mt-4">
          <p className="text-sm font-semibold text-slate-800">{where} yhteensä päivässä, molemmat suunnat:</p>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {[10, 20, 30, 45].map((m) => (
              <Choice key={m} on={a.commuteMin === m && a.commute === mode} onClick={() => onNext(mode, m)} compact>
                {m === 45 ? '45+' : m} min
              </Choice>
            ))}
          </div>
        </div>
      )}
    </Question>
  );
}

const STATUS: Record<QuickResult['status'], { text: string; cls: string }> = {
  meets: { text: 'Suositus näyttää täyttyvän', cls: 'bg-green-100 text-green-900 ring-green-300' },
  near: { text: 'Lähellä suositusta', cls: 'bg-amber-100 text-amber-950 ring-amber-300' },
  below: { text: 'Alle suosituksen', cls: 'bg-rose-100 text-rose-950 ring-rose-300' },
};

function Result({ r, age, invite, onRestart }: { r: QuickResult; age: number; invite: ReactNode; onRestart: () => void }) {
  const school = r.group === 'school_age';
  const adult = r.group === 'adult';
  const unit = r.unit === 'week' ? 'min/vko' : 'min/pv';
  const scale = Math.max(r.headlineTarget * 1.25, r.headline);
  const st = STATUS[r.status];
  const parts = r.parts.filter((p) => p.shown > 0);
  const source = adult
    ? adultRecommendation(r.over64).weightedMinPerWeek.source.title
    : school
      ? RECOMMENDATIONS.school_age.mvpaAvgMinPerDay.source.title
      : RECOMMENDATIONS.early_years.totalMinPerDay.source.title;

  return (
    <div className="lp-caption grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="card p-5 sm:p-7" role="status" aria-live="polite">
        <span className={`inline-flex rounded-full px-3 py-1 text-sm font-bold ring-1 ${st.cls}`}>{st.text}</span>
        <p className="mt-4 flex items-baseline gap-2 text-slate-900">
          <span className="text-lg font-semibold">noin</span>
          <span className="font-display text-6xl font-semibold tabular-nums leading-none">{r.headline}</span>
          <span className="text-lg font-semibold">min</span>
        </p>
        <p className="mt-1 text-sm text-slate-600">
          {r.headlineLabel} · suositus vähintään {r.headlineTarget} min{adult ? ' viikossa' : ''}
          {r.over64 ? ' (65+)' : ''}
        </p>
        <div className="relative mt-4 h-3 rounded-full bg-slate-200" aria-hidden>
          <div className="absolute inset-y-0 left-0 rounded-full bg-green-700" style={{ width: `${Math.min(100, (r.headline / scale) * 100)}%` }} />
          <div className="absolute -inset-y-1 w-0.5 rounded bg-slate-900" style={{ left: `${(r.headlineTarget / scale) * 100}%` }} />
        </div>

        <h3 className="mt-6 text-sm font-bold text-slate-900">Mistä arvio koostuu</h3>
        {/* Käyttäjän kysymys 18.11.2026: "mitä tuo 7 min/pv harrastusta oikein tarkoittaa". Luvut ovat viikon keskiarvoja ja vain liikkumisen osuus. */}
        <p className="mt-1 text-xs leading-snug text-slate-500">
          {adult ? (
            <>Viikon minuutit. Mukana on vain arvioitu reippaan ja rasittavan liikunnan osuus valitulla teholla, ei koko kestoa. Rasittava minuutti lasketaan kahtena, kuten suosituksessa.</>
          ) : (
            <>
              Viikon keskiarvo päivää kohden: viikon minuutit jaettuna seitsemälle päivälle, myös viikonloput. Mukana on vain arvioitu{' '}
              {school ? 'reippaan ja rasittavan liikunnan' : 'liikkumisen'} osuus, ei koko kestoa.
            </>
          )}
        </p>
        <ul className="mt-2 divide-y divide-slate-100 text-sm">
          {parts.map((p) => (
            <li key={p.key} className="flex items-start justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block text-slate-700">{p.label}</span>
                <span className="block text-xs leading-snug text-slate-500">{p.basis}</span>
              </span>
              <span className="shrink-0 whitespace-nowrap tabular-nums font-semibold text-slate-900">
                {p.shown} {unit}
              </span>
            </li>
          ))}
        </ul>

        <ul className="mt-4 space-y-1.5 text-sm">
          {r.checks.map((c) => (
            <li key={c.label} className="flex items-center gap-2">
              <span className={`flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${c.ok ? 'bg-green-700 text-white' : 'bg-slate-200 text-slate-600'}`} aria-hidden>
                {c.ok ? <IconCheck size="0.75rem" strokeWidth={3} /> : <IconClose size="0.7rem" strokeWidth={2.5} />}
              </span>
              <span className="flex-1 text-slate-700">{c.label}</span>
              <span className="tabular-nums font-semibold text-slate-900">
                {c.done} / {c.target}
              </span>
            </li>
          ))}
        </ul>

        {r.tips.length > 0 && (
          <>
            <h3 className="mt-6 text-sm font-bold text-slate-900">Helppoja lisäyksiä</h3>
            <ul className="mt-2 space-y-2 text-sm leading-snug text-slate-700">
              {r.tips.map((t) => (
                <li key={t.text} className="flex gap-2 rounded-xl bg-[var(--surface-sunk)] p-3">
                  <Art name="bulb" />
                  <span className="min-w-0">{t.text}</span>
                </li>
              ))}
            </ul>
          </>
        )}

        <p className="mt-5 text-xs leading-snug text-slate-500">
          Karkea arvio vastaustesi perusteella, ei mittaus. Muistinvarainen arvio menee helposti yläkanttiin.{' '}
          {school ? `Koulun liikuntatunneiksi oletetaan ${schoolPeText(age)} (perusopetuksen tuntijako). ` : ''}
          {adult ? 'Tehot ovat valintojesi mukaan, arjen kulkeminen sovelluksen arviolla. ' : 'Lajien teho on sovelluksen oma arvio, ellei sitä valittu. '}Suositus: {source}.
        </p>
        <button type="button" onClick={onRestart} className="mt-3 text-sm font-semibold text-green-800 underline underline-offset-2">
          Tee testi uudelleen
        </button>
      </div>

      <div className="lp-hero flex flex-col justify-center rounded-[1.75rem] p-6 sm:p-8">
        <div className="relative z-10">
          <h3 className="font-display text-2xl font-semibold leading-tight sm:text-3xl">Näe todellinen viikko</h3>
          <p className="mt-3 text-[15px] leading-relaxed text-[var(--hero-ink-soft)]">
            Arvio perustuu muistiin. Sovelluksessa kirjaat kerrat ja näet joka viikko, miten suositus oikeasti täyttyy ja mikä liikunta sitä kerryttää.
          </p>
          <p className="mt-3 flex gap-2 text-sm text-[var(--hero-ink)]">
            {adult ? 'Vastauksesi tulevat valmiiksi sovelluksen aloitukseen: lajit tehoineen ja arjen kävely.' : 'Vastauksesi tulevat valmiiksi sovelluksen aloitukseen: ikä, harrastukset ja arkiliikunta.'}
          </p>
          <div className="mt-5">{invite}</div>
        </div>
      </div>
    </div>
  );
}
