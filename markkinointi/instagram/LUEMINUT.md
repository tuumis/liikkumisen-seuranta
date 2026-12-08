# Instagram-postaukset (@liikkumisenseuranta)

Postausten kuvat (1080 × 1350) ja kuvatekstit tehdään tämän kansion skripteillä. Kaikki kuvat ovat sovelluksen
esimerkkitilasta, joten nimet ovat keksittyjä.

## Tiedostot

| Tiedosto | Sisältö |
| --- | --- |
| `postaukset.mjs` | Postausten tekstit, kuvat ja aikataulu (alkupäivä, viikonpäivät, kellonaika) |
| `kuvaa.mjs` | Ottaa raakakuvat sovelluksesta kansioon `raaka/` (tarvitsee käynnissä olevan kehityspalvelimen) |
| `kokoa.mjs` | Kokoaa postauskuvat ja kuvatekstit kansioon `valmiit/` |
| `esikatselu.mjs` | Tekee esikatselusivun `esikatselu.html` ja aikataulun `aikataulu.csv` |
| `profiili.txt` | Profiilin tiedot, esittelyteksti ja vastausmalli kutsukoodia pyytävälle |
| `profiilikuva.png` | Profiilikuva (lähde `profiilikuva.svg`) |

Kansio `valmiit/`, `esikatselu.html` ja `aikataulu.csv` eivät ole Gitissä: ne tehdään uudelleen komennoilla alla.

## Valmiit kuvat uudelleen

Komennot ajetaan projektin juurikansiossa; kehityspalvelinta ei tarvita.

```
node markkinointi/instagram/kokoa.mjs
node markkinointi/instagram/esikatselu.mjs
```

Yksittäiset postaukset: `node markkinointi/instagram/kokoa.mjs 05,11` (järjestysnumerot).

## Uudet raakakuvat sovelluksesta

Käynnistä ensin kehityspalvelin (`npm run dev`), sitten esimerkiksi:

```
node markkinointi/instagram/kuvaa.mjs pelaajakortti,huomiot
```

Esimerkkitila luodaan kuvauspäivän mukaan, joten päivämäärät kuvissa muuttuvat.

## Muista

- Kutsukoodia ei kirjoiteta mihinkään tämän kansion tiedostoon.
- Jokainen sovellusta koskeva väite tarkistetaan sovelluksen ohjeesta tai Mitä uutta -listasta ennen julkaisua.
