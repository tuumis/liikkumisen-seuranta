// Instagram-postausten raakakuvat (8.12.2026): pikatestin tulokset alkusivulta sekä Pelin kulku, pelaajakortti ja
// Viikon huomiot esimerkkitilasta. Aja kehityspalvelimen ollessa käynnissä: node markkinointi/instagram/kuvaa.mjs
// Vain osa kuvista: node markkinointi/instagram/kuvaa.mjs pikatesti-65,huomiot
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const URL_ = process.argv[2] && !process.argv[2].includes(',') && process.argv[2].startsWith('http') ? process.argv[2] : 'http://localhost:5173/';
const ONLY = process.argv.slice(2).find((a) => !a.startsWith('http'))?.split(',');
const OUT = join(import.meta.dirname, 'raaka');
const Q = 0.9;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CANDIDATES = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];
const BROWSER = CANDIDATES.find((p) => p && existsSync(p));
if (!BROWSER) throw new Error('Selainta ei löytynyt: anna polku ympäristömuuttujassa BROWSER.');
try {
  await fetch(URL_);
} catch {
  throw new Error(`Kehityspalvelin ei vastaa osoitteessa ${URL_}: käynnistä se ensin (npm run dev).`);
}

// ---------- selain ja DevTools-yhteys ----------
const port = 9300 + Math.floor(Math.random() * 600);
const profile = mkdtempSync(join(tmpdir(), 'ig-shots-'));
const browser = spawn(
  BROWSER,
  [`--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--headless=new', '--no-first-run', '--hide-scrollbars', '--window-size=1400,1000', 'about:blank'],
  { stdio: 'ignore' },
);
let list;
for (let i = 0; i < 80 && !list?.some((t) => t.type === 'page'); i++) {
  await sleep(250);
  list = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json(), () => undefined);
}
const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let seq = 0;
const waiting = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waiting.has(m.id)) {
    waiting.get(m.id)(m);
    waiting.delete(m.id);
  }
});
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const id = ++seq;
    waiting.set(id, (m) => (m.error ? rej(new Error(`${method}: ${JSON.stringify(m.error)}`)) : res(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 600));
  return r.result.value;
};

// ---------- apufunktiot ----------
// Kuvissa ei animaatioita eikä esimerkkitilan palkkia.
const STILL = `(() => { const s = document.createElement('style'); s.textContent = '*{animation:none!important;transition:none!important;caret-color:transparent!important} [data-demo-banner]{display:none!important}'; document.head.appendChild(s); return 1; })()`;
const PREFS = ['theme', 'accent', 'background', 'calendarFamily', 'calendarTrainings', 'calendarMode', 'sidebarMini', 'diaryView'];
const click = (pred) =>
  evaluate(`(async () => { const el = [...document.querySelectorAll('button, [role=radio], a')].find((b) => ${pred}); el?.click(); await new Promise((r) => setTimeout(r, 900)); return !!el; })()`);
/** Kuvaa elementin (CSS-valitsin) kokonaan, myös näkymän ulkopuolelta, 3x-tarkkuudella. */
// Elementti vieritetään näkyviin ja kuvataan näkymästä: alkusivun korkeus riippuu näkymän korkeudesta, joten
// koko sivun kuvaus (captureBeyondViewport) siirtäisi elementtiä.
async function shotEl(name, selector) {
  const rect = await evaluate(`(async () => { const e = ${selector}; if (!e) return null; e.scrollIntoView({ block: 'start' }); scrollBy(0, -140); await new Promise((r) => setTimeout(r, 600)); const r = e.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: Math.min(r.height, innerHeight - r.y) }; })()`);
  if (!rect) throw new Error('ei löydy: ' + name);
  const img = await send('Page.captureScreenshot', { format: 'png', clip: { ...rect, scale: 1 } });
  writeFileSync(join(OUT, `${name}.png`), Buffer.from(img.data, 'base64'));
  console.log('kuvattu', name, Math.round(rect.width), 'x', Math.round(rect.height));
}

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 1600, deviceScaleFactor: 3, mobile: true });

  const want = (n) => !ONLY || ONLY.includes(n);
  // ---------- 1. pikatesti alkusivulla (10-vuotias jalkapalloilija) ----------
  await send('Page.navigate', { url: URL_ });
  await sleep(3500);
  await evaluate(STILL);
  if (want('pikatesti-tulos')) {
  const quiz = await evaluate(`(async () => { const q = document.getElementById('pikatesti'); const W = (ms) => new Promise((r) => setTimeout(r, ms));
    const btns = () => [...q.querySelectorAll('button')]; const by = async (t) => { const b = btns().find((x) => x.textContent.trim() === t || x.textContent.trim().endsWith(t)); b?.click(); await W(500); return !!b; };
    await by('10 vuotta'); await by('Jalkapallo'); await by('Seuraava'); await by('Pyörällä tai potkulaudalla'); await by('20 min');
    await by('Liikkuu jonkin verran'); await by('Noin tunnin');
    for (let i = 0; i < 2; i++) { const b = btns().find((x) => x.textContent.trim() === '1'); b?.click(); await W(500); }
    return !!q.querySelector('[role=status]'); })()`);
  if (!quiz) throw new Error('pikatestin tulos ei näy');
  await sleep(800);
  await shotEl('pikatesti-tulos', `document.querySelector('#pikatesti [role=status]')`);
  }

  // ---------- 1b. pikatesti yli 65-vuotiaalle (kävely ja uinti, lihasvoimaa 1 päivä) ----------
  if (want('pikatesti-65')) {
    await send('Page.reload');
    await sleep(3500);
    await evaluate(STILL);
    const ok = await evaluate(`(async () => { const q = document.getElementById('pikatesti'); const W = (ms) => new Promise((r) => setTimeout(r, ms));
      const nth = async (t, i = 0) => { const b = [...q.querySelectorAll('button')].filter((x) => x.textContent.trim() === t || x.textContent.trim().endsWith(' ' + t))[i]; b?.click(); await W(450); return !!b; };
      await nth('65 vuotta tai yli'); await nth('Kävelylenkki'); await nth('Uinti'); await nth('+'); await nth('Reipas'); await nth('−', 1); await nth('Reipas', 1);
      await nth('Seuraava'); await nth('Enimmäkseen kävellen'); await nth('20 min'); await nth('30 min', 1); await nth('Seuraava'); await nth('1');
      return !!q.querySelector('[role=status]'); })()`);
    if (!ok) throw new Error('65+ pikatestin tulos ei näy');
    await sleep(800);
    await shotEl('pikatesti-65', `document.querySelector('#pikatesti [role=status]')`);
  }

  // ---------- 2. Pelin kulku esimerkkitilassa ----------
  await evaluate(`(() => { localStorage.setItem('inviteAccepted', '1'); sessionStorage.setItem('demoMode', '1'); sessionStorage.setItem('demoCoachHidden', '1'); return 1; })()`);
  await send('Page.reload');
  await sleep(1000);
  await evaluate(`(async () => { const { db } = await import('/src/db/schema.ts'); if (!db.name.endsWith('esimerkki')) throw new Error('ei esimerkkitilassa');
    for (let i = 0; i < 60; i++) { if (await db.meta.get('demoSeeded')) break; await new Promise((r) => setTimeout(r, 250)); }
    const p = (await db.profiles.orderBy('sortOrder').toArray())[0]; localStorage.setItem('selectedProfileId', p.id); localStorage.setItem('tab', 'games'); return 1; })()`);
  await send('Page.reload');
  await sleep(4500);
  await evaluate(STILL);
  if (want('pelin-kulku')) {
  console.log('peluutus', await click(`b.textContent.trim() === 'Tee peluutus'`), await evaluate(`[...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 3).join(' | ')`));
  await sleep(2000);
  console.log('laske', await click(`b.textContent.trim() === 'Laske suunnitelma'`));
  await sleep(2500);
  console.log('kulku', await click(`b.textContent.trim() === 'Pelin kulku'`));
  await sleep(2000);
  await evaluate(STILL);
  await shotEl('pelin-kulku', `[...document.querySelectorAll('[role=dialog]')].find((d) => d.getAttribute('aria-label') === 'Pelin kulku')`);
  }

  // ---------- 3. pelaajakortti (Jalkapallo → Tulokset) ----------
  if (want('pelaajakortti')) {
    // Kortissa pelinumero (esimerkissä sitä ei ole), jottei kuvassa näy "lisää numero".
    await evaluate(`(async () => { const { db } = await import('/src/db/schema.ts'); const id = localStorage.getItem('selectedProfileId'); await db.profiles.update(id, { shirtNumber: 9 }); return 1; })()`);
    await send('Page.reload');
    await sleep(4500);
    await evaluate(STILL);
    console.log('tulokset', await click(`b.textContent.trim().startsWith('Tulokset')`));
    await sleep(1500);
    await shotEl('pelaajakortti', `document.querySelector('section[aria-label^="Pelaajakortti"]')`);
  }

  // ---------- 4. Viikon huomiot (Analyysi, edellinen viikko) ----------
  if (want('huomiot')) {
    await evaluate(`(() => { localStorage.setItem('tab', 'analysis'); return 1; })()`);
    await send('Page.reload');
    await sleep(4500);
    await evaluate(STILL);
    console.log('edellinen', await click(`b.getAttribute('aria-label') === 'Edellinen viikko'`));
    await sleep(1500);
    await shotEl('huomiot', `[...document.querySelectorAll('h2')].find((e) => e.textContent.trim() === 'Huomiot')?.closest('section')`);
  }
} finally {
  ws.close();
  browser.kill();
  await sleep(800);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // Väliaikainen selainprofiili jää käyttöjärjestelmän tyhjennettäväksi.
  }
}
process.exit(0);
