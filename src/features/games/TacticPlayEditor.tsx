// Oman taktiikkakuvion teko ja muokkaus (1.1.268): alkupaikat, vaiheet, pallon haltija ja tekstit. Säännöt
// domain/tacticPlays. Muutokset tallentuvat vasta Tallenna-painikkeesta.

import { useRef, useState } from 'react';
import { TACTIC_BOARD_NAME_MAX } from '../../db/repositories';
import { addPlayStep, ballTarget, canAddStep, canShoot, carrierAt, isOppId, MAX_PLAY_STEPS, movePlayToken, oppHasBall, PLAY_TEXT_MAX, removePlayStep, setPlayBall, setStepText, stepText, type PlayData, type PlayTokenId, type RoleMap } from '../../domain/tacticPlays';
import type { UUID } from '../../domain/types';
import { IconClose, IconPause, IconPlay, IconPlus, IconTarget, IconTrash, IconUndo, IconUsers } from '../../ui/icons';
import type { SimPlayer } from './LineupSimulation';
import { PlayPitch, playBtn, playBtnPlain, usePlayback } from './PlayPitch';

const HISTORY_MAX = 60;

export interface PlayDraft {
  /** Muokattavan kuvion tunniste; uusi kuvio ilman. */
  id?: UUID;
  name: string;
  play: PlayData;
}

export function TacticPlayEditor({
  initial,
  roles,
  byId,
  onDraft,
  onSave,
  onDelete,
  onCancel,
}: {
  initial: PlayDraft;
  roles: RoleMap;
  byId: ReadonlyMap<UUID, SimPlayer>;
  /** Keskeneräinen kuvio (palautetaan, jos muokkaus suljetaan vahingossa). */
  onDraft: (d: PlayDraft) => void;
  onSave: (d: PlayDraft) => Promise<void>;
  onDelete?: () => void;
  onCancel: () => void;
}) {
  const [play, setPlayState] = useState(initial.play);
  const [name, setNameState] = useState(initial.name);
  const [nameError, setNameError] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const history = useRef<PlayData[]>([]);
  const [undoable, setUndoable] = useState(false);
  const last = play.steps.length;
  const pb = usePlayback(last);
  const step = Math.min(pb.to, last);
  const [drag, setDrag] = useState<{ id: PlayTokenId; x: number; y: number } | null>(null);
  const [ball, setBall] = useState<{ x: number; y: number; target?: PlayTokenId | 'goal' } | null>(null);
  const shown = drag ? movePlayToken(play, step, drag.id, drag.x, drag.y) : ball?.target ? setPlayBall(play, step, ball.target) : play;
  const busy = pb.playing || pb.moving;

  const set = (next: PlayData) => {
    setPlayState(next);
    onDraft({ ...initial, name, play: next });
  };
  const commit = (next: PlayData) => {
    if (next === play) return;
    history.current = [...history.current, play].slice(-HISTORY_MAX);
    setUndoable(true);
    set(next);
  };
  const undo = () => {
    const prev = history.current.pop();
    setUndoable(history.current.length > 0);
    if (!prev) return;
    if (step > prev.steps.length) pb.jump(prev.steps.length);
    set(prev);
  };
  const setName = (v: string) => {
    setNameState(v);
    setNameError(false);
    onDraft({ ...initial, name: v, play });
  };
  const save = async () => {
    if (!name.trim()) {
      setNameError(true);
      nameRef.current?.focus();
      return;
    }
    await onSave({ ...initial, name, play });
  };
  const add = () => {
    if (busy || !canAddStep(play)) return;
    const next = addPlayStep(play);
    commit(next);
    pb.jump(next.steps.length);
  };
  const remove = () => {
    if (busy || step === 0 || last < 2) return;
    commit(removePlayStep(play, step));
    pb.jump(step - 1);
  };
  const oppBall = oppHasBall(play);
  const oppNow = isOppId(carrierAt(play, Math.max(0, step - 1)) ?? '');
  const shot = step > 0 && carrierAt(play, step) === undefined;
  const toggleShot = () => commit(setPlayBall(play, step, shot ? (carrierAt(play, step - 1) ?? 'gk') : 'goal'));
  const giveBall = (to: PlayTokenId | 'goal' | undefined) => {
    if (to && (carrierAt(play, step) ?? 'goal') !== to) commit(setPlayBall(play, step, to));
  };
  const tap = (id: PlayTokenId) => {
    if (!busy) giveBall(id);
  };

  const tab = (on: boolean) => `press min-h-10 short:min-h-8 min-w-10 rounded-full px-3 text-sm font-semibold ring-1 ${on ? 'bg-[#ffffff] text-[#0b1712] ring-white' : 'bg-white/[0.06] text-white/85 ring-white/15 hover:bg-white/[0.1]'}`;
  const input = 'min-w-0 rounded-xl bg-white/[0.07] px-3 text-base text-white ring-1 placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-white/60 sm:text-sm';

  return (
    <>
      <header className="flex items-center gap-2 px-3 pb-2 pt-2.5 short:pb-1 short:pt-1.5 sm:px-4">
        <button type="button" onClick={onCancel} aria-label="Peruuta muokkaus" title="Peruuta" className="press grid size-11 shrink-0 place-items-center rounded-xl bg-white/[0.07] ring-1 ring-white/15 short:size-9">
          <IconClose size="1.2rem" />
        </button>
        <input
          ref={nameRef}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={TACTIC_BOARD_NAME_MAX}
          placeholder={nameError ? 'Anna kuviolle nimi' : 'Kuvion nimi'}
          aria-label="Kuvion nimi"
          aria-invalid={nameError}
          enterKeyHint="done"
          className={`${input} h-11 flex-1 font-semibold short:h-9 sm:max-w-md ${nameError ? 'ring-2 ring-[#f87171] placeholder:text-[#fca5a5]' : 'ring-white/15'}`}
        />
        <div className="hidden flex-1 sm:block" />
        {onDelete && (
          <button type="button" onClick={onDelete} aria-label="Poista kuvio" title="Poista kuvio" className="press grid size-11 shrink-0 place-items-center rounded-xl bg-white/[0.07] text-white/75 ring-1 ring-white/15 short:size-9">
            <IconTrash size="1.1rem" />
          </button>
        )}
        <button type="button" onClick={() => void save()} className="press min-h-11 shrink-0 rounded-xl bg-[#ffffff] px-4 text-sm font-semibold text-[#0b1712] short:min-h-9">
          Tallenna
        </button>
      </header>

      <div className="flex flex-wrap items-center gap-1.5 px-3 pb-2 short:pb-1 sm:justify-center" role="group" aria-label="Vaihe">
        {Array.from({ length: last + 1 }, (_, i) => (
          <button key={i} type="button" aria-pressed={i === step} aria-label={i ? `Vaihe ${i}` : 'Alkuasetelma'} onClick={() => pb.jump(i)} className={tab(i === step)}>
            {i || 'Alku'}
          </button>
        ))}
        {last < MAX_PLAY_STEPS && (
          <button
            type="button"
            onClick={add}
            disabled={!canAddStep(play) || busy}
            title={canAddStep(play) ? 'Lisää vaihe loppuun' : 'Laukaus päättää kuvion'}
            className={`${tab(false)} inline-flex items-center gap-1 disabled:opacity-35`}
          >
            <IconPlus size="1rem" /> Vaihe
          </button>
        )}
      </div>

      <PlayPitch
        play={shown}
        name={name || 'oma kuvio'}
        pb={pb}
        roles={roles}
        byId={byId}
        ball={ball ?? undefined}
        edit={
          busy
            ? undefined
            : {
                onDrag: (id, x, y, done) => {
                  if (!done) return setDrag({ id, x, y });
                  setDrag(null);
                  commit(movePlayToken(play, step, id, x, y));
                },
                onTap: tap,
                onBall: (x, y, done) => {
                  const target = ballTarget(play, step, x, y);
                  if (!done) return setBall({ x, y, target });
                  setBall(null);
                  giveBall(target);
                },
                onCancel: () => {
                  setDrag(null);
                  setBall(null);
                },
              }
        }
      />

      <div className="mx-auto w-full max-w-2xl px-3 pt-2 short:pt-1">
        <p className="min-h-8 text-center text-sm leading-snug text-white/80 short:min-h-0 short:text-xs sm:min-h-5">
          {step === 0 ? 'Vedä pelaajat alkupaikoille ja pallo sille, joka aloittaa. Puolustuskuviossa pallo on vastustajalla.' : oppNow ? 'Vastustaja syöttää tai pallo riistetään: vedä pallo pelaajalle. Liike: vedä pelaajaa.' : 'Syöttö: vedä pallo pelaajalle. Juoksu tai kuljetus: vedä pelaajaa.'}
        </p>
        {step === 0 ? (
          <div className="mt-1 flex h-11 items-center justify-center text-sm font-semibold short:hidden">Alkuasetelma</div>
        ) : (
          <input
            key={step}
            value={play.steps[step - 1].text ?? ''}
            // Teksti ei täytä kumoushistoriaa kirjain kerrallaan.
            onChange={(e) => set(setStepText(play, step, e.target.value))}
            maxLength={PLAY_TEXT_MAX}
            placeholder={stepText({ ...shown, steps: shown.steps.map((s) => ({ ...s, text: undefined })) }, step)}
            aria-label={`Vaiheen ${step} teksti`}
            enterKeyHint="done"
            className={`${input} mt-1 h-11 w-full text-center ring-white/15 short:h-9`}
          />
        )}
      </div>

      <div className="grid grid-cols-5 gap-1.5 px-2 pb-2.5 pt-1.5 short:py-1 sm:flex sm:justify-center">
        <button type="button" onClick={undo} disabled={!undoable || busy} className={playBtnPlain}>
          <IconUndo size="1.2rem" /> Kumoa
        </button>
        <button type="button" onClick={pb.toggle} className={`${playBtn} bg-[#ffffff] text-[#0b1712]`}>
          {pb.playing ? <IconPause size="1.2rem" /> : <IconPlay size="1.2rem" />}
          {pb.playing ? 'Tauko' : 'Toista'}
        </button>
        <button
          type="button"
          onClick={toggleShot}
          disabled={busy || !(shot || canShoot(play, step))}
          aria-pressed={shot}
          title={step !== last ? 'Laukaus lisätään viimeiseen vaiheeseen' : oppNow ? 'Pallo on vastustajalla' : 'Laukaus maaliin päättää kuvion'}
          className={shot ? `${playBtn} bg-white/[0.2] text-white ring-1 ring-white/50` : playBtnPlain}
        >
          <IconTarget size="1.2rem" /> Laukaus
        </button>
        <button type="button" onClick={() => commit(play.noOpp ? (({ noOpp: _n, ...p }) => p)(play) : { ...play, noOpp: true })} aria-pressed={!play.noOpp} disabled={oppBall && !play.noOpp} title={oppBall ? 'Pallo on vastustajalla, joten vastustajat näkyvät' : 'Näytä tai piilota vastustajat'} className={play.noOpp ? playBtnPlain : `${playBtn} bg-white/[0.2] text-white ring-1 ring-white/50`}>
          <IconUsers size="1.2rem" /> Vastustaja
        </button>
        <button type="button" onClick={remove} disabled={busy || step === 0 || last < 2} className={playBtnPlain}>
          <IconTrash size="1.1rem" /> Poista vaihe
        </button>
      </div>
    </>
  );
}
