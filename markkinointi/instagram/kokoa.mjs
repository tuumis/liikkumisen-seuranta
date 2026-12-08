// Kokoaa Instagram-postausten kuvat (1080 × 1350) tiedostosta postaukset.mjs kansioon valmiit.
// Aja raakakuvien jälkeen: node markkinointi/instagram/kokoa.mjs  (kehityspalvelinta ei tarvita)
// Vain osa: node markkinointi/instagram/kokoa.mjs 05,11  (järjestysnumerot tai aiheen alku)
// Kolme pohjaa: kuvakaappaus alareunan yli (img), koko kuva kehyksessä (img + fit) ja vinkkikortti (tip).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { POSTS, fileId } from './postaukset.mjs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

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

// ---------- selain ja DevTools-yhteys ----------
const port = 9300 + Math.floor(Math.random() * 600);
const profile = mkdtempSync(join(tmpdir(), 'ig-kokoa-'));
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

// ---------- postauspohja ----------
const HERE = import.meta.dirname;
const ROOT = join(HERE, '..', '..');
const url = (p) => pathToFileURL(join(HERE, p)).href;
const font = (pkg, file) => pathToFileURL(join(ROOT, 'node_modules', '@fontsource-variable', pkg, 'files', file)).href;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const THEMES = {
  dark: { bg: 'radial-gradient(120% 80% at 85% 0%, #2a6275 0%, #1f4a5b 45%, #12303b 100%)', ink: '#f6f5f0', soft: '#c5d8de', kicker: '#efbf94', frame: 'rgba(255,255,255,.14)', shadow: '0 40px 90px rgba(3,20,26,.55)', panel: 'rgba(255,255,255,.07)', panelRing: 'rgba(255,255,255,.12)', bubble: 'rgba(239,191,148,.16)' },
  light: { bg: 'radial-gradient(110% 80% at 10% 0%, #ffffff 0%, #f6f5f0 50%, #ece9df 100%)', ink: '#1f2f2a', soft: '#4a5750', kicker: '#b4541a', frame: 'rgba(31,74,91,.14)', shadow: '0 40px 90px rgba(31,47,42,.22)', panel: '#ffffff', panelRing: 'rgba(31,74,91,.10)', bubble: '#f3e6d8' },
};

/** Lähdekuvan rajaus [ylä, oikea, ala, vasen] (vanhat kentät cropTop ja cropSide käyvät edelleen). */
const cropOf = (p) => p.crop ?? [p.cropTop ?? 0, p.cropSide ?? 0, 0, p.cropSide ?? 0];

function tipHtml(p) {
  const tip = p.tip;
  // Iso luku: numero isolla ja yksikkö pienemmällä ("150 min", "≈ 27 min", "3 h"); emoji omalla fontillaan.
  const m = tip.big && /^(.*?\d+)\s*(\D*)$/.exec(tip.big);
  const bigInner = m ? `${esc(m[1])}${m[2] ? `<span class="unit">${esc(m[2])}</span>` : ''}` : esc(tip.big ?? '');
  const big = tip.big
    ? `<div class="big${/^\p{Extended_Pictographic}/u.test(tip.big) ? ' emoji' : ''}">${bigInner}</div>${tip.note ? `<div class="note">${esc(tip.note)}</div>` : ''}`
    : '';
  const items = (tip.items ?? [])
    .map(([icon, text]) => `<li><span class="ic${/^\d+$/.test(icon) ? ' num' : ''}">${esc(icon)}</span><span>${esc(text)}</span></li>`)
    .join('');
  return `<div class="panel">${big}${items ? `<ul>${items}</ul>` : ''}</div>`;
}

function html(p) {
  const t = THEMES[p.theme];
  const [cT, cR, cB, cL] = cropOf(p);
  return `<!doctype html><html lang="fi"><head><meta charset="utf-8"><style>
@font-face { font-family: 'Fraunces'; font-weight: 100 900; src: url('${font('fraunces', 'fraunces-latin-wght-normal.woff2')}') format('woff2'); }
@font-face { font-family: 'Fraunces'; font-weight: 100 900; src: url('${font('fraunces', 'fraunces-latin-ext-wght-normal.woff2')}') format('woff2'); unicode-range: U+0100-024F, U+2013-2014; }
@font-face { font-family: 'Manrope'; font-weight: 200 800; src: url('${font('manrope', 'manrope-latin-wght-normal.woff2')}') format('woff2'); }
@font-face { font-family: 'Manrope'; font-weight: 200 800; src: url('${font('manrope', 'manrope-latin-ext-wght-normal.woff2')}') format('woff2'); unicode-range: U+0100-024F; }
* { margin: 0; box-sizing: border-box; }
html, body { width: 1080px; height: 1350px; overflow: hidden; }
body { position: relative; background: ${t.bg}; color: ${t.ink}; font-family: 'Manrope', sans-serif; }
.top { position: absolute; left: 80px; right: 80px; top: 64px; display: flex; align-items: center; gap: 18px; }
.top img { width: 58px; height: 58px; border-radius: 16px; ${p.theme === 'dark' ? 'box-shadow: 0 0 0 2px rgba(255,255,255,.18);' : ''} }
.brand { font-family: 'Fraunces', serif; font-weight: 600; font-size: 34px; letter-spacing: -.01em; }
.web { margin-left: auto; font-size: 24px; font-weight: 600; color: ${t.soft}; }
.text { position: absolute; left: 80px; right: 80px; top: 178px; }
.kicker { font-size: 25px; font-weight: 800; letter-spacing: .16em; text-transform: uppercase; color: ${t.kicker}; }
h1 { margin-top: 18px; font-family: 'Fraunces', serif; font-weight: 600; font-size: 78px; line-height: 1.04; letter-spacing: -.02em; text-wrap: balance; }
.sub { margin-top: 22px; font-size: 31px; line-height: 1.38; color: ${t.soft}; text-wrap: pretty; }
.source { margin-top: 12px; font-size: 21px; color: ${t.soft}; opacity: .85; }
.shot { position: absolute; left: 50%; bottom: -2px; width: ${p.width}px; transform: translateX(-50%); border-radius: 40px 40px 0 0; overflow: hidden; background: #fbfaf7;
  box-shadow: ${t.shadow}, 0 0 0 10px ${t.frame}; }
.shot img { display: block; width: 100%; }
.shot.fit { bottom: auto; border-radius: 28px; }
.panel { position: absolute; left: 80px; right: 80px; bottom: 80px; padding: 44px 48px; border-radius: 40px; background: ${t.panel}; box-shadow: 0 0 0 2px ${t.panelRing}${p.theme === 'light' ? ', 0 30px 70px rgba(31,47,42,.12)' : ''}; }
.big { font-family: 'Fraunces', serif; font-weight: 600; font-size: 200px; line-height: .95; letter-spacing: -.03em; color: ${t.kicker}; }
.big { white-space: nowrap; } .big .unit { font-size: .42em; margin-left: .18em; letter-spacing: 0; }
.big.emoji { font-family: 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif; font-size: 150px; line-height: 1.1; }
.note { margin-top: 14px; font-size: 32px; line-height: 1.32; font-weight: 600; text-wrap: pretty; }
.big + ul, .note + ul { margin-top: 34px; padding-top: 34px; border-top: 2px solid ${t.panelRing}; }
ul { list-style: none; padding: 0; display: flex; flex-direction: column; gap: 26px; }
li { display: flex; align-items: center; gap: 26px; font-size: 32px; line-height: 1.3; font-weight: 600; text-wrap: pretty; }
.ic { flex: none; width: 76px; height: 76px; border-radius: 24px; display: grid; place-items: center; background: ${t.bubble};
  font-family: 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif; font-size: 42px; }
.roomy li { font-size: 37px; gap: 30px; } .roomy ul { gap: 32px; } .roomy .ic { width: 90px; height: 90px; font-size: 50px; border-radius: 28px; }
.roomy .ic.num { font-size: 46px; } .roomy.panel { padding: 56px 56px; } .roomy .note { font-size: 36px; }
.ic.num { font-family: 'Fraunces', serif; font-weight: 700; font-size: 40px; color: ${t.kicker}; }
</style></head><body>
<div class="top"><img src="${pathToFileURL(join(ROOT, 'public', 'favicon.svg')).href}" alt=""><span class="brand">Liikkumisen seuranta</span><span class="web">liikkumisenseuranta.fi</span></div>
<div class="text"><div class="kicker">${esc(p.kicker)}</div><h1>${esc(p.title)}</h1><p class="sub">${esc(p.sub)}</p>${p.source ? `<p class="source">${esc(p.source)}</p>` : ''}</div>
${p.tip ? tipHtml(p) : `<div class="shot${p.fit ? ' fit' : ''}" id="shot"><img id="img" src="${url(p.img)}" alt=""></div>`}
<script>
  const textBottom = () => document.querySelector('.text').getBoundingClientRect().bottom;
  const img = document.getElementById('img'), box = document.getElementById('shot');
  window.ready = ${p.tip ? `document.fonts.ready.then(() => {
    // Vinkkikortti: väljä tila suurentaa tekstiä, ja paneeli keskitetään tekstin alle jäävään tilaan.
    const panel = document.querySelector('.panel');
    const free = () => 1350 - 80 - (textBottom() + 56) - panel.offsetHeight;
    if (free() > 260) panel.classList.add('roomy');
    const f = free();
    if (f < 0) throw new Error('paneeli tekstin päällä: ' + Math.round(f));
    panel.style.bottom = 'auto';
    panel.style.top = textBottom() + 56 + f * 0.5 + 'px';
    return Math.round(f);
  })` : `img.decode().then(() => document.fonts.ready).then(() => {
    const [cT, cR, cB, cL] = ${JSON.stringify([cT, cR, cB, cL])};
    const k = box.clientWidth / (img.naturalWidth - cL - cR);
    img.style.width = img.naturalWidth * k + 'px';
    img.style.maxWidth = 'none';
    img.style.marginLeft = -cL * k + 'px';
    img.style.marginTop = -(cT * k) + 'px';
    const top = Math.max(textBottom() + 64, 560);
    if (${!!p.fit}) {
      // Koko kuva kehyksessä tekstin alla jäljellä olevan tilan keskellä.
      const h = (img.naturalHeight - cT - cB) * k;
      box.style.height = h + 'px';
      box.style.top = Math.max(top, top + (1350 - 80 - top - h) / 2) + 'px';
      if (top + h > 1350 - 40) throw new Error('kuva ei mahdu: ' + Math.round(top + h));
      return Math.round(top);
    }
    // Kuva alkaa tekstin alta ja jatkuu reunan yli.
    box.style.height = (1352 - top) + 'px';
    return Math.round(top);
  })`};
</script></body></html>`;
}

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1350, deviceScaleFactor: 1, mobile: false });
  const only = process.argv[2]?.split(',');
  // Koko erää koottaessa vanhat tiedostot poistetaan (myös vanhoilla nimillä olevat). Kansio valmiit ei ole Gitissä.
  mkdirSync(join(HERE, 'valmiit'), { recursive: true });
  if (!only) for (const f of readdirSync(join(HERE, 'valmiit'))) rmSync(join(HERE, 'valmiit', f));
  for (const [i, p] of POSTS.entries()) {
    const id = fileId(i);
    if (only && !only.some((o) => id.startsWith(o) || p.id.startsWith(o))) continue;
    const file = join(HERE, 'valmiit', `${id}.html`);
    writeFileSync(file, html(p));
    await send('Page.navigate', { url: pathToFileURL(file).href });
    await sleep(1500);
    const top = await evaluate('window.ready');
    await sleep(300);
    const img = await send('Page.captureScreenshot', { format: 'jpeg', quality: 94, clip: { x: 0, y: 0, width: 1080, height: 1350, scale: 1 } });
    writeFileSync(join(HERE, 'valmiit', `${id}.jpg`), Buffer.from(img.data, 'base64'));
    writeFileSync(join(HERE, 'valmiit', `${id}.txt`), p.caption + '\n');
    rmSync(file);
    console.log('koottu', id, p.tip ? 'väli' : 'kuva alkaa', top);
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
