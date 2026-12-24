// Profiilin perustietojen lomake asetuksissa. Tallentamattomista muutoksista kysytään ennen poistumista (24.12.2026).
// Kaksi käyttöä (1.1.226): uusi tai listalta avattu profiili (suljetaan tallennuksen jälkeen) ja valitun henkilön
// Perustiedot-sivu (`stay`: lomake jää auki).

import { useEffect, useRef, useState } from 'react';
import type { Profile } from '../../domain/types';
import { Button, Card } from '../../ui/components';
import { Sheet } from '../../ui/Sheet';
import { guardLeave, setLeaveGuard } from '../../ui/unsaved';
import { ProfileForm, type ProfileFormValues } from './ProfileForm';

export function ProfileEditor({
  initial,
  title,
  stay,
  onSave,
  onDone,
  onDirty,
}: {
  initial?: Profile;
  title?: string;
  stay?: boolean;
  /** Palauttaa tallennetun profiilin tunnisteen. */
  onSave: (v: ProfileFormValues) => Promise<string>;
  /** Tallennuksen (tunniste) tai hylkäämisen jälkeen, kun poistumisvahti on jo purettu. */
  onDone: (savedId?: string) => void;
  onDirty?: (dirty: boolean) => void;
}) {
  const [dirty, setDirty] = useState(false);
  const [leaving, setLeaving] = useState<{ go: () => void } | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const afterSave = useRef<(() => void) | undefined>(undefined);
  useEffect(() => onDirty?.(dirty), [dirty, onDirty]);
  const finish = (savedId?: string) => {
    setLeaveGuard(null);
    setDirty(false);
    onDone(savedId);
  };
  useEffect(() => {
    if (!dirty) return;
    setLeaveGuard((go) => setLeaving({ go }));
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => {
      setLeaveGuard(null);
      window.removeEventListener('beforeunload', warn);
    };
  }, [dirty]);
  /** Jatkaa matkaa vasta, kun paneeli on sulkeutunut (se palauttaa sivun vierityskohdan sulkeutuessaan). */
  const answer = (then: () => void) => {
    setLeaving(null);
    window.setTimeout(then, 0);
  };

  return (
    <Card title={title}>
      <ProfileForm
        initial={initial}
        basicsOnly={!!initial}
        stay={stay}
        onSubmit={async (v) => {
          const next = afterSave.current;
          const id = await onSave(v);
          finish(id);
          next?.();
        }}
        onCancel={() => guardLeave(() => finish())}
        onDirty={setDirty}
        formRef={form}
      />
      <Sheet open={!!leaving} onClose={() => setLeaving(null)} title="Tallennetaanko muutokset?">
        <div className="space-y-2">
          <p className="pb-2 text-sm text-slate-600">{initial ? `Profiilin ${initial.name} muutoksia` : 'Uutta profiilia'} ei ole vielä tallennettu.</p>
          <Button
            className="w-full"
            onClick={() =>
              answer(() => {
                // Lähetys kutsuu tallennusta heti, joten matka jatkuu vain tästä tallennuksesta (ei virheen korjauksen jälkeen).
                afterSave.current = leaving?.go;
                form.current?.requestSubmit();
                afterSave.current = undefined;
              })
            }
          >
            Tallenna
          </Button>
          <Button
            variant="secondary"
            className="w-full"
            onClick={() =>
              answer(() => {
                finish();
                leaving?.go();
              })
            }
          >
            Hylkää muutokset
          </Button>
          <Button variant="ghost" className="w-full" onClick={() => setLeaving(null)}>
            Jatka muokkausta
          </Button>
        </div>
      </Sheet>
    </Card>
  );
}
