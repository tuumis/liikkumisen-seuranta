// Lähtö kotoa (15.12.2026, 1.1.214): valinnainen kellonaika menolle (peli, turnaus, treeni, kalenterimerkintä).
// Nukkumaanmenosuositus laskee herätyksen lähtöajasta, kun menoon on esimerkiksi pitkä ajomatka. Näytetään vain,
// kun profiilissa on unen seuranta.

import { Field } from '../../ui/components';
import { TimeField } from '../../ui/TimeField';

export function DepartField({ value, onChange, start }: { value: string; onChange: (v: string) => void; start?: string }) {
  const late = !!value && !!start && /^\d{2}:\d{2}$/.test(start) && value > start;
  return (
    <Field label="Lähtö kotoa (valinnainen)" hint={late ? undefined : 'Esimerkiksi pitkän ajomatkan takia. Nukkumaanmenosuositus laskee herätyksen lähtöajasta.'}>
      <div className="max-w-44">
        <TimeField label="Lähtö kotoa" value={value} onChange={onChange} />
      </div>
      {late && <span className="mt-1.5 block text-xs font-semibold text-red-700">Lähtö kotoa on alkamisajan jälkeen</span>}
    </Field>
  );
}
