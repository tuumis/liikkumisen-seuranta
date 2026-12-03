import { describe, expect, it } from 'vitest';
import { deviceText, feedbackBody, feedbackHref, FEEDBACK_SUBJECT } from './feedback';

describe('palaute', () => {
  it('laitetyyppi selaimen tunnisteesta', () => {
    expect(deviceText('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148', true)).toBe('iPhone, asennettu sovellus');
    expect(deviceText('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Mobile/15E148', false)).toBe('iPad, selain');
    expect(deviceText('Mozilla/5.0 (Linux; Android 14; Pixel 8)', false)).toBe('Android, selain');
    expect(deviceText('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/131.0', true)).toBe('Windows, asennettu sovellus');
    expect(deviceText('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', false)).toBe('Mac, selain');
    expect(deviceText('', false)).toBe('muu laite, selain');
  });

  it('runko: kysymykset ja tekniset tiedot', () => {
    const b = feedbackBody('iPhone, selain', '9.9.9');
    expect(b).toContain('Mikä toimii hyvin?');
    expect(b).toContain('Mikä ei toimi tai on hankalaa?');
    expect(b).toContain('Mitä toivoisit lisää?');
    expect(b.endsWith('Versio 9.9.9 · iPhone, selain')).toBe(true);
  });

  it('mailto-linkki koodattuna', () => {
    const h = feedbackHref('a@b.fi', 'Windows, selain', '9.9.9');
    expect(h.startsWith('mailto:a@b.fi?subject=')).toBe(true);
    const u = new URL(h);
    expect(u.searchParams.get('subject')).toBe(FEEDBACK_SUBJECT);
    expect(u.searchParams.get('body')).toBe(feedbackBody('Windows, selain', '9.9.9'));
  });
});
