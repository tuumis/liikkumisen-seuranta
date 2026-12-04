# Liikkumisen seuranta

Offline-PWA lapsen (ja tarvittaessa aikuisen) liikkumisen seurantaan suhteessa suomalaisiin liikkumissuosituksiin. Määrittely: [SPEC.md](SPEC.md).

- Kaikki data pysyy laitteen selaimessa (IndexedDB). Sovellus ei tee verkkokutsuja eikä lähetä tietoja mihinkään.
- PC:n ja puhelimen tiedot yhdistetään käyttäjän omassa pilvikansiossa olevilla tiedostoilla.
- Julkaistu versio: https://liikkumisenseuranta.fi/ (GitHub Pages Cloudflaren välityksellä 4.12.2026 alkaen, oma verkkotunnus 3.12.2026 alkaen; vanha osoite tuumis.github.io/liikkumisen-seuranta ohjaa uuteen)

## Kehitys

```bash
npm install
npm run dev        # kehityspalvelin
npm test           # Vitest (domain, tietokanta, varmuuskopio, synkronointi)
npm run build      # tuotantoversio dist/-kansioon
npm run preview:lan  # tuotantoversio lähiverkkoon (puhelintestaus ilman HTTPS:ää)
```

Push `main`-haaraan ajaa testit ja julkaisee GitHub Pagesiin (`.github/workflows/deploy.yml`).
