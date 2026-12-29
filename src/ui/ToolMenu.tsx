// Näkymän toiminnot (29.12.2026): leveällä painikkeina rivissä, puhelimella yhden ⋯-painikkeen takana, jotta sisältö
// alkaa heti eikä vasta kahden painikerivin jälkeen.

import { useState, type ReactNode } from 'react';
import { Button } from './components';
import { IconChevronRight } from './icons';
import { Sheet } from './Sheet';

export interface ToolItem {
  key: string;
  icon: ReactNode;
  label: string;
  /** Lyhyt selitys puhelimen valikossa. */
  hint?: string;
  onClick: () => void;
}

export function ToolMenu({ items }: { items: ToolItem[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className="ml-auto hidden flex-wrap gap-2 sm:flex">
        {items.map((t) => (
          <Button key={t.key} variant="secondary" onClick={t.onClick}>
            {t.icon} {t.label}
          </Button>
        ))}
      </span>
      <Button variant="secondary" className="size-12 shrink-0 rounded-2xl! px-0! sm:hidden" aria-label="Näkymän toiminnot" onClick={() => setOpen(true)}>
        <span aria-hidden className="-mt-2 text-xl leading-none">
          …
        </span>
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Toiminnot">
        <ul className="divide-y divide-[var(--line)]">
          {items.map((t) => (
            <li key={t.key}>
              <button
                type="button"
                className="press flex min-h-14 w-full items-center gap-3 py-2 text-left"
                onClick={() => {
                  setOpen(false);
                  t.onClick();
                }}
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-sage)] text-green-800" aria-hidden>
                  {t.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold text-slate-900">{t.label}</span>
                  {t.hint && <span className="block text-sm text-slate-600">{t.hint}</span>}
                </span>
                <IconChevronRight size="1.1rem" className="shrink-0 text-slate-400" />
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}
