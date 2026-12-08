// Tekee esikatselusivun esikatselu.html (profiilin ruudukko sekä kuvat ja kuvatekstit julkaisupäivineen) ja
// aikataulun aikataulu.csv. Aja kokoa.mjs:n jälkeen: node markkinointi/instagram/esikatselu.mjs
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { POSTS, TIME, fileId, postDate } from './postaukset.mjs';

const HERE = import.meta.dirname;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const WD = ['sunnuntai', 'maanantai', 'tiistai', 'keskiviikko', 'torstai', 'perjantai', 'lauantai'];
const dateText = (d) => `${WD[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
const kind = (p) => (p.tip ? 'vinkkikortti' : 'kuvakaappaus');

const rows = POSTS.map((p, i) => ({ p, i, id: fileId(i), d: postDate(i) }));

// Instagramin profiilissa uusin on ensimmäisenä: ruudukko näytetään siinä järjestyksessä kuin se näkyy kauden lopussa.
const grid = [...rows]
  .reverse()
  .map((r) => `<a href="#p${r.i + 1}" title="${r.i + 1}. ${esc(r.p.title)}"><img src="valmiit/${r.id}.jpg" alt=""></a>`)
  .join('');

const cards = rows
  .map(
    ({ p, i, id, d }) => `<article id="p${i + 1}">
  <header><img class="av" src="../../public/favicon.svg" alt=""><b>liikkumisenseuranta</b><span>${i + 1}/${POSTS.length} · ${dateText(d)} klo ${TIME}</span></header>
  <img class="post" src="valmiit/${id}.jpg" alt="">
  <div class="cap"><b>liikkumisenseuranta</b> ${esc(p.caption).replace(/\n/g, '<br>').replace(/(#[\wäöåÄÖÅ]+)/g, '<span class="tag">$1</span>')}</div>
  <footer>Kuva: valmiit/${id}.jpg · Teksti: valmiit/${id}.txt · ${kind(p)}</footer>
</article>`,
  )
  .join('\n');

const first = dateText(rows[0].d);
const last = dateText(rows.at(-1).d);

writeFileSync(
  join(HERE, 'esikatselu.html'),
  `<!doctype html><html lang="fi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Instagram-postaukset</title><style>
body { margin: 0; background: #f6f5f0; font: 15px/1.45 system-ui, -apple-system, 'Segoe UI', sans-serif; color: #1f2f2a; }
h1 { font-size: 22px; margin: 28px 24px 4px; } h2 { font-size: 17px; margin: 28px 24px 10px; }
p.lead { margin: 0 24px 16px; color: #4a5750; max-width: 75ch; }
.grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; max-width: 560px; margin: 0 24px; }
.grid img { display: block; width: 100%; aspect-ratio: 4 / 5; object-fit: cover; }
main { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 24px; padding: 0 24px 40px; }
article { background: #fff; border-radius: 14px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,.08), 0 8px 24px rgba(0,0,0,.06); scroll-margin-top: 16px; }
header { display: flex; align-items: center; gap: 10px; padding: 10px 12px; } header span { margin-left: auto; color: #7a827b; font-size: 12px; text-align: right; }
.av { width: 32px; height: 32px; border-radius: 50%; }
.post { display: block; width: 100%; aspect-ratio: 4 / 5; }
.cap { padding: 12px 14px; } .tag { color: #1f5f8b; }
footer { padding: 0 14px 14px; color: #7a827b; font-size: 12px; }
</style></head><body>
<h1>Instagram-postaukset: ${POSTS.length} kpl, 3 viikossa</h1>
<p class="lead">Julkaisut tiistaisin, torstaisin ja sunnuntaisin klo ${TIME}, ${first} – ${last}. Aikataulu on myös tiedostossa aikataulu.csv.
Kaikki kuvat ovat sovelluksen esimerkkitilasta: nimet ovat keksittyjä. Kuvat ovat 1080 × 1350 (Instagramin pystykuva 4:5).</p>
<h2>Profiilin ruudukko kauden lopussa</h2>
<div class="grid">${grid}</div>
<h2>Postaukset julkaisujärjestyksessä</h2>
<main>
${cards}
</main></body></html>
`,
);

// Aikataulu taulukkona (Excel avaa puolipisteillä erotetun UTF-8-tiedoston suoraan).
const csv = [
  ['Nro', 'Päivä', 'Viikonpäivä', 'Kello', 'Aihe', 'Otsikko', 'Kuva', 'Kuvateksti'].join(';'),
  ...rows.map(({ p, i, id, d }) =>
    [i + 1, `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`, WD[d.getDay()], TIME, p.kicker, p.title.replace(/ /g, ' '), `valmiit/${id}.jpg`, `valmiit/${id}.txt`]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(';'),
  ),
].join('\r\n');
writeFileSync(join(HERE, 'aikataulu.csv'), '﻿' + csv + '\r\n');
console.log('esikatselu.html ja aikataulu.csv valmiit');
