import { describe, expect, it } from 'vitest';
import { groupChangeState, pendingGroupChange } from './groupChange';
import type { Category, Estimate, TemplateItem } from './types';

const child = { birthYear: 2019, birthMonth: 5, schoolStart: { year: 2026, month: 8 }, createdAt: '2025-11-01T10:00:00.000Z' };

describe('pendingGroupChange', () => {
  it('koulun alku: muistutus aloituskuun 1. päivästä 60 päivän ajan', () => {
    expect(pendingGroupChange(child, '2026-07-31')).toBeNull();
    expect(pendingGroupChange(child, '2026-08-01')).toEqual({ from: 'early_years', to: 'school_age', date: '2026-08-01' });
    expect(pendingGroupChange(child, '2026-09-29')?.date).toBe('2026-08-01');
    expect(pendingGroupChange(child, '2026-09-30')).toBeNull();
  });
  it('18 vuotta: kouluikäisestä aikuiseksi', () => {
    expect(pendingGroupChange({ ...child, birthYear: 2008, schoolStart: { year: 2015, month: 8 } }, '2026-05-20')).toEqual({ from: 'school_age', to: 'adult', date: '2026-05-15' });
  });
  it('65 vuotta ei muuta ryhmää', () => {
    expect(pendingGroupChange({ ...child, birthYear: 1961, schoolStart: undefined }, '2026-05-20')).toBeNull();
  });
  it('käsin valittu ryhmä, uusi profiili ja kuitattu muistutus', () => {
    expect(pendingGroupChange({ ...child, groupOverride: 'early_years' }, '2026-08-05')).toBeNull();
    expect(pendingGroupChange({ ...child, createdAt: '2026-08-03T10:00:00.000Z' }, '2026-08-05')).toBeNull();
    expect(pendingGroupChange({ ...child, groupChangeSeen: '2026-08-01' }, '2026-08-05')).toBeNull();
  });
  it('aiempi kuittaus ei estä seuraavaa vaihtumista', () => {
    expect(pendingGroupChange({ ...child, birthYear: 2008, schoolStart: undefined, groupChangeSeen: '2015-08-01' }, '2026-05-20')?.to).toBe('adult');
  });
});

describe('groupChangeState', () => {
  const est = (category: Category, validTo?: string) => ({ id: category, category, validFrom: '2025-11-01', validTo, updatedAt: '' }) as unknown as Estimate;
  const pe = { active: true, activityTypeId: 'pe' } as unknown as TemplateItem;
  const cat = (id: string): Category | undefined => (id === 'pe' ? 'school_pe' : 'hobby');

  it('päiväkoti yhä arviossa, koululiikunta puuttuu', () => {
    expect(groupChangeState('school_age', [est('daycare')], [], cat, '2026-08-05')).toEqual({ oldEstimate: true, newEstimate: false, schoolPe: false });
  });
  it('päivitetty: päiväkoti päättynyt, välitunnit ja koululiikunta lisätty', () => {
    expect(groupChangeState('school_age', [est('daycare', '2026-08-04'), est('school_recess')], [pe], cat, '2026-08-05')).toEqual({ oldEstimate: false, newEstimate: true, schoolPe: true });
  });
  it('aikuisella välitunnit ovat edellisen ryhmän arvio; päättynyt koululiikunta ei ole mukana', () => {
    expect(groupChangeState('adult', [est('school_recess')], [{ ...pe, validTo: '2026-05-01' }], cat, '2026-05-20')).toEqual({ oldEstimate: true, newEstimate: false, schoolPe: false });
  });
});
