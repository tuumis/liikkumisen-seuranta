// Instagram-postaukset (8.12.2026): 3 kuukauden erä, 3 postausta viikossa (ti, to ja su klo 19). Kuvat kootaan
// skriptillä kokoa.mjs, esikatselu ja aikataulu skriptillä esikatselu.mjs.
// Kaikki kuvat ovat esimerkkitilasta (keksityt nimet), eikä niissä ole oikeiden lasten tietoja.
//
// Postauksen kentät:
//  - theme: 'dark' tai 'light' (vuorottelevat, jotta profiilin ruudukko pysyy tasapainoisena)
//  - kicker, title, sub, source: kuvan tekstit
//  - kuvakaappaus: img (polku tästä kansiosta), width (px), cropTop / cropSide tai crop: [ylä, oikea, ala, vasen]
//    (lähdekuvan pikseleinä); fit: true = koko kuva kehyksessä (leveät PC-kuvat), muuten kuva jatkuu alareunan yli
//  - vinkkikortti (ei kuvaa): tip: { big, unit, note, items: [[ikoni, teksti], ...] }
//  - caption: kuvateksti tunnisteineen

const L = (f) => `../../public/landing/${f}-3x.webp`;

/** Julkaisupäivät: tiistai, torstai ja sunnuntai alkaen tiistaista 15.12.2026. */
export const START = '2026-12-15';
export const WEEKDAYS = [2, 4, 0];
export const TIME = '19.00';

// Kutsukoodi (8.12.2026, käyttäjän valinta): sovellus on kutsupohjainen, joten sovellukseen ohjaavat kuvatekstit
// kertovat, miten koodin saa. Pikatesti ja alkusivu toimivat ilman koodia; esimerkkitila aukeaa vasta koodin jälkeen.
const CODE = '🔑 Sovellus on vielä kutsupohjainen. Kutsukoodin saat laittamalla meille viestin tai sähköpostilla (osoite löytyy profiilin linkistä).';
const CODE_DEMO = `${CODE} Koodin jälkeen voit kokeilla kaikkea esimerkkitilassa ennen omien tietojen lisäämistä.`;

export const POSTS = [
  {
    id: 'esittely',
    theme: 'dark',
    kicker: 'Tervetuloa',
    title: 'Koko perheen liikkuminen yhdellä silmäyksellä',
    sub: 'Treenit, pelit ja arjen liikkuminen yhteen paikkaan, ja vertailu liikkumissuositukseen kertoo loput.',
    img: L('phone-week'),
    width: 720,
    cropTop: 0,
    caption: `Liikkuuko lapsi tarpeeksi? Sitä on yllättävän vaikea sanoa ilman kirjanpitoa. 🤔

Liikkumisen seuranta kokoaa yhteen treenit, pelit, koululiikunnan ja arjen liikkumisen, kuten välitunnit ja koulumatkat. Viikko-näkymä kertoo heti, täyttyykö liikkumissuositus ja mistä liikunta kertyi.

✅ Koko perhe samassa sovelluksessa
✅ Toistuvat treenit viikkorytmiin, kuittaus yhdellä pyyhkäisyllä
✅ Ei tiliä eikä palvelinta: tiedot pysyvät omalla laitteella

Tällä tilillä jaamme vinkkejä liikkumiseen ja esittelemme sovelluksen ominaisuuksia kolmesti viikossa. Tervetuloa mukaan!

${CODE_DEMO}

Profiilin linkistä löytyvät myös esittely ja minuutin pikatesti, jotka toimivat ilman koodia.

#liikkumissuositus #lastenliikunta #perhe #harrastukset #liikunta #junnufutis`,
  },
  {
    id: 'suositus-keskiarvona',
    theme: 'light',
    kicker: 'Vinkki · liikkumissuositus',
    title: '60 minuuttia päivässä – keskimäärin',
    sub: '7–17-vuotiaan suositus on vähintään tunti reipasta ja rasittavaa liikuntaa päivässä viikon keskiarvona.',
    source: 'Lähde: Liikkumissuositus 7–17-vuotiaille, OKM 2021',
    img: L('phone-analysis'),
    width: 780,
    cropTop: 990,
    cropSide: 48,
    caption: `Tiesitkö? Kouluikäisen liikkumissuositus ei vaadi täydellistä joka päivä.

7–17-vuotiaalle suositellaan vähintään 60 minuuttia reipasta ja rasittavaa liikuntaa päivässä keskimäärin viikon aikana. Jos maanantai menee sohvalla, tiistain treenit ja lauantain turnaus paikkaavat.

Lisäksi kolmena päivänä viikossa kannattaa
💨 hengästyä kunnolla
💪 vahvistaa lihaksia
🦴 hyppiä ja juosta luuston hyväksi

Liikkumisen seuranta laskee keskiarvon puolestasi treeneistä, peleistä ja arjen liikkumisesta. Tiedot pysyvät omalla laitteella.

Lähde: Liikkumissuositus 7–17-vuotiaille lapsille ja nuorille, OKM 2021.

#liikkumissuositus #lastenliikunta #koululainen #harrastukset #perhe #liikunta`,
  },
  {
    id: 'pikatesti',
    theme: 'dark',
    kicker: 'Pikatesti · noin minuutti',
    title: 'Liikkuuko lapsesi tarpeeksi?',
    sub: 'Muutama kysymys arjesta, ja saat arvion suhteessa liikkumissuositukseen. Ilman kirjautumista.',
    img: 'raaka/pikatesti-tulos.png',
    width: 720,
    cropTop: 0,
    caption: `Liikkuuko lapsesi tarpeeksi? Tee minuutin pikatesti 👇

Kerro ikä, harrastukset, koulumatkat ja välitunnit, niin saat heti arvion: montako minuuttia reipasta liikuntaa päivässä kertyy ja mistä se koostuu.

Esimerkin 10-vuotias jalkapalloilija ylittää 60 minuutin rajan, mutta hengästyttäviä päiviä on viikossa vain yksi kolmesta. Testi ehdottaa helppoja lisäyksiä.

Testi toimii myös aikuiselle ja yli 65-vuotiaalle. Vastaukset eivät lähde sivulta minnekään.

Pikatesti löytyy profiilin linkistä, eikä se vaadi kutsukoodia.

#liikkumissuositus #lastenliikunta #vanhemmuus #terveys #liikunta #perhe`,
  },
  {
    id: 'joululoma',
    theme: 'light',
    kicker: 'Vinkki · joululoma',
    title: 'Kun treenit ovat tauolla',
    sub: 'Joululomalla seuran treenit usein katkeavat. Nämä pitävät liikkeen yllä ilman suunnitelmia:',
    tip: {
      items: [
        ['🛷', 'Pulkkamäki: ylös kiipeäminen on reipasta liikuntaa'],
        ['⛸️', 'Luistelu tai hiihto lähiradalla koko perheen voimin'],
        ['⚽', 'Pihapeli tai pallottelu kavereiden kanssa'],
        ['🌲', 'Perheretki metsään tai joulukuusen hakuun'],
      ],
    },
    caption: `Joululoma tulee, ja moni seuratreeni jää tauolle pariksi viikoksi. ❄️

Hyvä uutinen: liikkumissuosituksessa ratkaisee viikon keskiarvo, eikä liikunnan tarvitse olla ohjattua. Lumessa leikkiminen, pulkkamäki ja luistelu kerryttävät reipasta liikuntaa siinä missä treenitkin.

Vinkki: kirjaa lomaviikon pulkkamäet ja retket sovellukseen, niin näet, riittikö liike myös ilman treenejä. Jos lomaviikko on matkoilla, päivän voi merkitä matkapäiväksi, jolloin sitä ei lasketa suositusvertailuun.

Millä teillä liikutaan lomalla? Kerro kommenteissa! 👇

#joululoma #lastenliikunta #ulkoilu #perhe #talvi #liikkumissuositus`,
  },
  {
    id: 'hyvaa-joulua',
    theme: 'dark',
    kicker: 'Hyvää joulua',
    title: 'Lumileikit ovat liikuntaa',
    sub: 'Reipas liikunta hengästyttää, mutta puhuminen onnistuu. Lumilinna, lumisota ja pulkkamäki käyvät mainiosti.',
    tip: {
      big: '🎄',
      items: [
        ['☃️', 'Lumiukko tai lumilinna: nostamista, kantamista ja kaivamista'],
        ['❄️', 'Lumisota: juoksua, väistöjä ja heittoja'],
        ['🚶', 'Joulukävely ennen tai jälkeen joulupöydän'],
      ],
    },
    caption: `Hyvää joulua kaikille liikkujille ja kuskeille! 🎄

Joulun liikunnan ei tarvitse olla suunniteltua. Lumilinnan rakentaminen, lumisota ja pulkkamäki ovat reipasta liikuntaa: ne hengästyttävät, mutta juttu luistaa.

Nauttikaa lomasta ja toisistanne. Palataan välipäivinä!

#hyvääjoulua #joulu #lastenliikunta #ulkoilu #perhe #talvi`,
  },
  {
    id: 'perhekalenteri',
    theme: 'light',
    kicker: 'Koko perhe',
    title: 'Kahden lapsen pelit samassa kalenterissa',
    sub: 'Päällekkäiset menot näkyvät heti, ennen kuin kahta kyytiä pitäisi hoitaa yhtä aikaa.',
    img: L('phone-family'),
    // Rajaus kalenteriin ja selitteeseen: päällekkäinen päivä voi olla kuukauden lopussa (22.12.2026).
    width: 680,
    cropTop: 432,
    cropSide: 48,
    caption: `Kaksi lasta, kaksi joukkuetta ja yksi viikonloppu? 🗓️

Perhekalenteri näyttää kaikkien pelit, turnaukset ja muut menot samassa näkymässä, jokainen omalla värillään. Kun menot osuvat päällekkäin, kalenteri merkitsee päivän.

Jokaisella on oma profiili ja oma liikkumissuositus: lapsilla päivässä, aikuisilla viikossa.

Ei tiliä eikä palvelinta: tiedot pysyvät omalla laitteella.

#perhe #harrastukset #kalenteri #junnufutis #arki #lastenliikunta`,
  },
  {
    id: 'kauden-kooste',
    theme: 'dark',
    kicker: 'Vuosi pakettiin',
    title: 'Kauden kooste tarinana',
    sub: 'Tunnit, pelit, maalit ja lajit kortteina, jotka voi tallentaa ja jakaa vaikka isovanhemmille.',
    img: L('phone-story'),
    width: 640,
    cropTop: 180,
    caption: `Vuosi on lopuillaan. Paljonko liikettä siihen mahtui? ✨

Kauden kooste kokoaa kauden tarinaksi, kuten somen tarinat:
⏱️ liikuntaa yhteensä ja siitä reipasta ja rasittavaa
⭐ suosikkilaji ja kauden paras viikko
⚽ pelit, maalit ja treenit joukkueittain
🎯 mitä treeneissä harjoiteltiin

Kortit voi tallentaa kuvina tai jakaa suoraan, esimerkiksi mummolle ja vaarille tai valmentajalle.

Kooste löytyy Jalkapallo-välilehden kausikortista.

${CODE_DEMO}

#kausi #junnufutis #lastenliikunta #vuosikooste #harrastukset #perhe`,
  },
  {
    id: 'uusi-vuosi',
    theme: 'light',
    kicker: 'Uusi vuosi',
    title: 'Lupaus, joka pitää',
    sub: 'Isot tavoitteet hiipuvat helmikuuhun mennessä. Pienet, toistuvat tavat jäävät.',
    tip: {
      items: [
        ['📅', 'Yksi yhteinen liikuntahetki viikossa, aina samana päivänä'],
        ['🚲', 'Lyhyet matkat kävellen tai pyörällä'],
        ['💪', 'Lihaskuntoa kahdesti viikossa myös aikuisille'],
        ['🙌', 'Ei vertailua: jokainen liikkuu omalla tavallaan'],
      ],
    },
    caption: `Hyvää uutta vuotta! 🎉

Liikuntalupaus pitää todennäköisemmin, kun se on pieni ja toistuva. Kokeilkaa perheenä yhtä näistä:

📅 Yksi yhteinen liikuntahetki viikossa, aina samana päivänä (lisää se sovelluksen viikkorytmiin, niin se muistuttaa itsestään)
🚲 Lyhyet matkat kävellen tai pyörällä
💪 Lihaskuntoa kahdesti viikossa myös aikuisille
🙌 Ei vertailua: jokainen liikkuu omalla tavallaan

Sovellus ei kilpailuta eikä jaa pisteitä. Se näyttää, missä mennään suhteessa liikkumissuositukseen.

Mikä on teidän perheen liikuntalupaus? 👇

#uusivuosi #uudenvuodenlupaus #perhe #liikunta #lastenliikunta #hyvinvointi`,
  },
  {
    id: 'otteluennakko',
    theme: 'dark',
    kicker: 'Jalkapallo',
    title: 'Otteluennakko joukkueen viestiryhmään',
    sub: 'Aika, paikka ja kokoontuminen siistinä kuvana tai videona muutamalla napautuksella.',
    img: L('phone-preview'),
    width: 640,
    cropTop: 255,
    caption: `”Mihin aikaan pitikään olla paikalla?” 🙋

Otteluennakko tekee pelin tiedoista siistin kuvan tai lyhyen videon: vastustaja, alkamisaika, kokoontuminen, paikka ja lisätiedot, kuten peliasun väri. Valitse tarina (9:16) tai julkaisu (4:5) ja jaa suoraan joukkueen viestiryhmään.

Pelin jälkeen samalla tavalla syntyy tuloskuva. ⚽

Ennakko löytyy Jalkapallo-välilehdeltä tulevan pelin kohdalta.

#junnufutis #jalkapallo #otteluennakko #joukkueenjohtaja #valmentaja #harrastukset`,
  },
  {
    id: 'reipas-vai-rasittava',
    theme: 'light',
    kicker: 'Vinkki · teho',
    title: 'Reipas vai rasittava?',
    sub: 'Helpoin mittari on puhe. Ei tarvita sykemittaria.',
    tip: {
      items: [
        ['🙂', 'Reipas: hengästyttää, mutta puhuminen onnistuu. Esimerkiksi pyöräily ja pallopelit.'],
        ['😮‍💨', 'Rasittava: puhuminen on hankalaa hengästymisen takia. Esimerkiksi juoksu ja kova peli.'],
        ['🪑', 'Paikallaanolo, kuten tauot, ohjeiden kuuntelu ja vaihtopenkki, ei kerrytä liikuntaa.'],
      ],
    },
    caption: `Liikkumissuositus puhuu reippaasta ja rasittavasta liikunnasta. Mitä ne tarkoittavat käytännössä? 🤔

🙂 Reipas: hengästyttää, mutta puhuminen onnistuu. Esimerkiksi pyöräily, ripeä kävely ja pallopelit.
😮‍💨 Rasittava: puhuminen on hankalaa hengästymisen takia. Esimerkiksi juoksu ja kova peli.
🪑 Paikallaanolo ei kerrytä liikuntaa, vaikka oltaisiinkin treeneissä.

Liikkumisen seuranta arvioi jokaisen kirjauksen tehon lajin tyypillisen tehon perusteella. Jos treeni oli tavallista kevyempi tai kovempi, sen voi valita kirjauksessa.

#liikkumissuositus #lastenliikunta #liikunta #treeni #vinkki #hyvinvointi`,
  },
  {
    id: 'peluutus',
    theme: 'dark',
    kicker: 'Valmentajalle',
    title: 'Tasaiset peliajat ilman ruutupaperia',
    sub: 'Peluutus laskee vaihdot ja pelipaikat turnauksen kaikkiin peleihin. Ruutua napauttamalla muutat suunnitelmaa.',
    img: L('pc-coach').replace('-3x', '-2x'),
    width: 960,
    crop: [150, 50, 430, 880],
    fit: true,
    caption: `Valmentajat, tämä on teille: peluutus ilman ruutupaperia ja laskinta. ⚽📋

Valitse peliin tulevat pelaajat, peliaika ja vaihtoväli, niin sovellus laskee
✅ vaihdot ja pelipaikat kaikkiin turnauksen peleihin
✅ tasaiset kenttäajat, myös koko kauden yli
✅ maalivahtivuorot ja pelaajien vahvuuspaikat

Suunnitelmaa voi muuttaa napauttamalla ruutua, ja sen voi tulostaa tai jakaa. Pelikello muistuttaa vaihdoista kentän laidalla.

${CODE_DEMO}

#valmentaja #junnufutis #peluutus #jalkapallo #seuratoiminta #junioriurheilu`,
  },
  {
    id: 'jaa-valmentajalle',
    theme: 'light',
    kicker: 'Uusi kausi alkaa',
    title: 'Syksyn raportti valmentajalle',
    sub: 'Koko liikunta yhdellä koosteella: jalkapallo, omatoiminen harjoittelu, muut lajit ja arjen liikkuminen.',
    img: L('phone-analysis'),
    width: 760,
    cropTop: 450,
    cropSide: 48,
    caption: `Valmentaja näkee treenit, mutta ei koko viikkoa. 📊

Jaa valmentajalle -toiminto tekee koosteen pelaajan koko liikunnasta: jalkapallo, omatoiminen harjoittelu, muut lajit, koululiikunta ja arkiliikunta viikoittain. Tammikuu on hyvä hetki katsoa syksy taaksepäin ja keskustella kevään kuormasta.

Kauden raportin saa myös PDF-tiedostona.

Vain sinä päätät, mitä jaat: sovellus ei lähetä mitään itsestään.

#valmentaja #junnufutis #kuormitus #lastenliikunta #urheiluvanhempi #jalkapallo`,
  },
  {
    id: 'pelikello',
    theme: 'dark',
    kicker: 'Valmentajalle',
    title: 'Pelikello muistuttaa vaihdoista',
    sub: 'Seuraava vaihto, ketkä sisään ja ketkä ulos. Isot numerot näkyvät kentän laidalla vilkaisulla.',
    img: L('phone-clock'),
    width: 640,
    cropTop: 0,
    caption: `Kentän laidalla ei ehdi laskea minuutteja. ⏱️

Pelikello seuraa peliaikaa ja kertoo seuraavan vaihdon ajoissa:
🔴 kuka tulee ulos
🟢 kuka menee sisään ja mihin paikkaan
🔄 kenen paikka vaihtuu

Kentällä nyt -lista näyttää kokoonpanon linjoittain, ja vaihtoja voi muuttaa lennosta. Kello toimii ilman verkkoyhteyttä.

${CODE_DEMO}

#valmentaja #junnufutis #pelikello #peluutus #jalkapallo #seuratoiminta`,
  },
  {
    id: 'viikon-huomiot',
    theme: 'light',
    kicker: 'Viikon huomiot',
    title: 'Kasvoiko treenimäärä liian nopeasti?',
    sub: 'Huomiot kertovat päättyneeltä viikolta, mikä suosituksesta jäi vajaaksi ja muuttuiko kuormitus.',
    img: 'raaka/huomiot.png',
    width: 760,
    cropTop: 0,
    caption: `Viikko takana. Mitä siitä kannattaa huomata? 🔍

Viikon huomiot kertovat päättyneeltä viikolta
📈 jos ohjatun urheilun määrä kasvoi selvästi edellisistä viikoista
💪 jos lihaksia tai luustoa vahvistavaa liikuntaa jäi vähiin
📅 mihin viikkorytmin vapaisiin päiviin liikuntaa voisi lisätä

Jokaisen huomion takana on perustelu ja lähde (kohta Miksi?). Esimerkiksi viikoittaista harjoitusmäärää suositellaan lisättäväksi kerralla enintään 10–20 % (AAP). Yksittäinen turnausviikko ei silti ole sama asia kuin pysyvä kasvu.

#lastenliikunta #urheiluvanhempi #kuormitus #junnufutis #liikkumissuositus #hyvinvointi`,
  },
  {
    id: 'kirjaus',
    theme: 'dark',
    kicker: 'Näin se toimii',
    title: 'Kirjaus parissa sekunnissa',
    sub: 'Valitse laji ja kesto ja tallenna. Tai käynnistä kello ja valitse laji vasta lopuksi.',
    img: L('phone-add'),
    width: 680,
    cropTop: 255,
    caption: `Liikunnan kirjaaminen ei saa olla työtä. ✍️

Paina +, valitse laji ja kesto ja tallenna. Jalkapallossa treeni, peli, harjoituspeli ja turnaus ovat omat painikkeensa.

⏱️ Käynnistä kello, jos haluat kellottaa todellisen ajan, ja valitse laji vasta lopuksi.
🗓️ Muu merkintä sopii kalenteriin menoille, jotka eivät ole liikuntaa, kuten hammaslääkäri tai kyläily.

Toistuvat treenit kannattaa lisätä viikkorytmiin: silloin ne ovat valmiina ja kuitataan yhdellä pyyhkäisyllä.

#lastenliikunta #harrastukset #perhe #arki #liikunta #junnufutis`,
  },
  {
    id: 'alle-kouluikaiset',
    theme: 'light',
    kicker: 'Vinkki · alle kouluikäiset',
    title: 'Pienille kolme tuntia päivässä',
    sub: 'Kaikki liikkuminen lasketaan: leikki, ulkoilu ja touhuaminen.',
    source: 'Lähde: Varhaisvuosien fyysisen aktiivisuuden suositukset, OKM 2016',
    tip: {
      big: '3 h',
      note: 'liikkumista päivässä, josta 1 tunti vauhdikasta',
      items: [
        ['🧗', 'Kiipeily, hyppiminen ja juoksuleikit'],
        ['🌳', 'Ulkoilu ja leikkipuisto'],
      ],
    },
    caption: `Alle kouluikäisen liikkumissuositus on isompi kuin moni arvaa: 3 tuntia päivässä. 🧒

Kaikki liikkuminen lasketaan, kevyestä touhuamisesta vauhdikkaaseen leikkiin. Kolmesta tunnista vähintään tunnin pitäisi olla vauhdikasta: juoksemista, kiipeilyä ja hyppimistä.

Suurin osa kertyy huomaamatta päiväkodissa ja ulkoleikeissä. Sovelluksessa päiväkotipäivän liikkuminen on valmiina arviona, jonka voi tarkistaa tai korjata, ja erikseen kirjataan vain esimerkiksi liikuntapuisto tai uinti.

Lähde: Iloa, leikkiä ja yhdessä tekemistä – Varhaisvuosien fyysisen aktiivisuuden suositukset, OKM 2016.

#varhaiskasvatus #lastenliikunta #leikki #perhe #liikkumissuositus #pikkulapsiarki`,
  },
  {
    id: 'pelin-kulku',
    theme: 'dark',
    kicker: 'Valmentajalle',
    title: 'Kuka menee mihin – ja milloin?',
    sub: 'Pelin kulku näyttää peluutuksen selkokielellä: aloituskokoonpano ja jokainen vaihto aikoineen.',
    img: 'raaka/pelin-kulku.png',
    width: 700,
    cropTop: 420,
    caption: `Valmentajille: Pelin kulku ⚽

Peluutuksen voi avata pelikohtaisesti selkokielellä. Näet aloituskokoonpanon linjoittain, ketkä aloittavat vaihdossa ja jokaisen vaihdon ajan kanssa:

”7:00 Aino sisään keskikentälle, Nella vaihtoon”

Kätevä, kun käytte peluutuksen läpi yhdessä pelaajien kanssa ennen peliä. Peluutus tasaa peliajat koko kauden yli, ja pelikello muistuttaa vaihdoista kentän laidalla.

${CODE_DEMO}

#jalkapallo #junnufutis #valmentaja #peluutus #junioriurheilu #seuratoiminta`,
  },
  {
    id: 'arkiliikunta',
    theme: 'light',
    kicker: 'Arkiliikunta',
    title: 'Välitunnit ja koulumatkat lasketaan',
    sub: 'Tavallisen arjen liikkuminen on valmiina arviona. Kuittaa tai korjaa, kun ehdit.',
    img: L('phone-week'),
    width: 820,
    cropTop: 1160,
    cropSide: 30,
    caption: `Kaikki liikunta ei tapahdu treeneissä. 🎒

Koulumatkat, välitunnit ja leikit kerryttävät monelle lapselle ison osan päivän liikunnasta. Niitä ei kuitenkaan jaksa kirjata joka päivä.

Siksi sovelluksessa arkiliikunta on valmiina arviona, joka lasketaan mukaan. Arvion voi vahvistaa tai korjata päiväkohtaisesti, ja oletusminuutit asetetaan kerran omaan arkeen sopiviksi.

Aikuisilla arkiliikuntaa ovat esimerkiksi työmatkat, kävely sekä koti- ja pihatyöt.

#lastenliikunta #koulumatka #arki #liikkumissuositus #perhe #koululainen`,
  },
  {
    id: 'tunnin-treeni',
    theme: 'dark',
    kicker: 'Tiesitkö?',
    title: 'Tunnin treeni ei ole tunti liikuntaa',
    sub: 'Treenissä on ohjeiden kuuntelua, jonottamista ja taukoja.',
    tip: {
      big: '≈ 27 min',
      note: 'reipasta ja rasittavaa liikuntaa 60 minuutin jalkapallotreenistä (sovelluksen arvio)',
      items: [
        ['🏃', 'Pelit ja kilpailuharjoitteet nostavat sykkeen'],
        ['🧍', 'Ohjeet, jonot ja tekniikkaharjoitteet ovat kevyempiä'],
      ],
    },
    caption: `Lapsi treenaa kolmesti viikossa tunnin kerrallaan. Riittääkö se suositukseen? 🤔

Ei välttämättä. Treenissä on ohjeiden kuuntelua, jonottamista, tekniikkaharjoitteita ja juomataukoja. Liikkumisen seuranta arvioi, että tunnin jalkapallotreenistä noin 27 minuuttia on reipasta tai rasittavaa.

Siksi arjen liikunnalla on niin iso merkitys: koulumatkat, välitunnit ja pihapelit täydentävät treenejä.

Jokaisella lajilla on sovelluksessa oma perusteltu oletusjako (kohta ”Miksi tämä jako?”). Jos treeni oli tavallista kovempi tai kevyempi, sen voi valita kirjauksessa.

#junnufutis #lastenliikunta #treeni #liikkumissuositus #urheiluvanhempi #jalkapallo`,
  },
  {
    id: 'kolme-kertaa-viikossa',
    theme: 'light',
    kicker: 'Vinkki · liikkumissuositus',
    title: 'Kolmesti viikossa myös näitä',
    sub: 'Minuuttien lisäksi 7–17-vuotiaan suositus pyytää vähintään kolmena päivänä viikossa:',
    source: 'Lähde: Liikkumissuositus 7–17-vuotiaille, OKM 2021',
    tip: {
      items: [
        ['💨', 'Rasittavaa: hengästytään niin, ettei puhuminen onnistu'],
        ['💪', 'Lihaksia vahvistavaa: kiipeilyä, punnertamista, oman kehon liikkeitä'],
        ['🦴', 'Luustoa vahvistavaa: hyppimistä, juoksua ja suunnanmuutoksia'],
      ],
    },
    caption: `60 minuuttia päivässä on vain osa liikkumissuositusta. 📋

Kouluikäisen kannattaa lisäksi vähintään kolmena päivänä viikossa
💨 hengästyä kunnolla
💪 vahvistaa lihaksia, esimerkiksi kiipeilemällä tai oman kehon liikkeillä
🦴 vahvistaa luustoa hyppimällä, juoksemalla ja tekemällä suunnanmuutoksia

Moni pallopeli hoitaa kaikki kolme samalla kertaa. Sovellus laskee, montako tällaista päivää viikkoon kertyi, ja kertoo Viikon huomioissa, jos jokin jäi vajaaksi.

Lähde: Liikkumissuositus 7–17-vuotiaille lapsille ja nuorille, OKM 2021.

#liikkumissuositus #lastenliikunta #lihaskunto #koululainen #liikunta #perhe`,
  },
  {
    id: 'aikuiset',
    theme: 'dark',
    kicker: 'Entä vanhemmat itse?',
    title: 'Aikuisen suositus on viikossa',
    sub: 'Reipasta 2 h 30 min tai rasittavaa 1 h 15 min viikossa sekä lihaskuntoa ja liikehallintaa kahdesti.',
    source: 'Lähde: UKK-instituutti, liikkumisen suositus 18–64-vuotiaille (2019)',
    tip: {
      big: '150 min',
      note: 'reipasta viikossa, rasittava minuutti lasketaan kahtena',
    },
    caption: `Lasten liikkumista seurataan tarkasti. Entä oma? 🙋

Aikuisen liikkumisen suositus lasketaan viikossa:
🚶 reipasta liikuntaa vähintään 2 h 30 min, tai
🏃 rasittavaa vähintään 1 h 15 min (tai yhdistelmä: rasittava minuutti vastaa kahta reipasta)
💪 lihaskuntoa ja liikehallintaa vähintään kahdesti viikossa

Liikkumisen seurannassa jokaisella perheenjäsenellä on oma profiili ja oma suositus: lapsilla päivässä, aikuisilla viikossa ja yli 65-vuotiailla heidän oman suosituksensa mukaan.

Lähde: UKK-instituutti, viikoittainen liikkumisen suositus 18–64-vuotiaille (2019).

#liikkumissuositus #aikuisliikunta #hyvinvointi #perhe #liikunta #lihaskunto`,
  },
  {
    id: 'pikatesti-65',
    theme: 'light',
    kicker: 'Pikatesti kaikenikäisille',
    title: 'Nyt myös aikuiselle ja yli 65-vuotiaalle',
    sub: 'Kerro lajit, kerrat ja teho sekä arjen kävely, niin saat arvion viikon liikunnasta suositukseen verrattuna.',
    img: 'raaka/pikatesti-65.png',
    width: 640,
    cropTop: 0,
    caption: `Pikatesti on nyt kaikenikäisille: lapselle, aikuiselle ja yli 65-vuotiaalle. 👵👴

Aikuisen testissä valitaan lajit, kerrat, kesto ja teho sekä arjen kävely ja pyöräily. Tuloksena on arvio reippaan liikunnan minuuteista viikossa suositukseen verrattuna.

Kuvan esimerkissä yli 65-vuotias kävelee reippaasti kolmesti viikossa ja käy uimassa. Minuutit riittävät, mutta lihasvoimaa ja tasapainoa harjoitetaan vain kerran viikossa. Testi ehdottaa helpon lisäyksen: tuolilta nousuja ja yhdellä jalalla seisomista kotona.

Testaa vaikka isovanhempien kanssa, linkki profiilissa. Pikatesti ei vaadi kutsukoodia, eivätkä vastaukset lähde sivulta minnekään.

#ikäihmiset #liikkumissuositus #hyvinvointi #liikunta #isovanhemmat #tasapaino`,
  },
  {
    id: 'taktiikkataulu',
    theme: 'dark',
    kicker: 'Valmentajalle',
    title: 'Taktiikkataulu taskussa',
    sub: 'Oma kokoonpano numeroin kentälle, juoksut ja syötöt sormella. Tilanteet tallessa seuraavaan peliin.',
    img: L('phone-board'),
    width: 640,
    cropTop: 0,
    caption: `Puoliajan palaveri, eikä taulua mukana? 📱

Taktiikkataulu avautuu suoraan pelikellosta tai peluutuksesta, ja kentällä on valmiiksi oma kokoonpano numeroin ja pelipaikan värein.

✏️ Piirrä kynällä, syötöillä ja juoksuilla
🔁 Siirrä pelaajia ja vastustajia sormella
💾 Tallenna tilanteet, kuten aloitus tai kulmapotku
📤 Jaa kuvana joukkueen viestiryhmään

${CODE_DEMO}

#valmentaja #junnufutis #taktiikka #jalkapallo #seuratoiminta #junioriurheilu`,
  },
  {
    id: 'monipuolisuus',
    theme: 'light',
    kicker: 'Vinkki · monipuolisuus',
    title: 'Yksi laji ei tee kaikkea',
    sub: 'Monipuolinen liikkuminen kehittää taitoja laajasti ja jakaa kuormaa eri tavoin.',
    tip: {
      items: [
        ['⛷️', 'Talvella hiihto ja luistelu tukevat tasapainoa ja kestävyyttä'],
        ['🤸', 'Voimistelu ja kiipeily kehittävät kehonhallintaa'],
        ['🏊', 'Uinti on kevyt nivelille'],
        ['📊', 'Sovellus muistuttaa, jos jalkapallo on vähintään 80 % kirjatusta liikunnasta'],
      ],
    },
    caption: `Jalkapalloa viisi kertaa viikossa ja ei mitään muuta? ⚽⚽⚽⚽⚽

Monipuolinen liikkuminen kehittää taitoja laajasti ja jakaa kuormaa eri tavoin. Talvi on hyvä hetki kokeilla jotain muuta: hiihtoa, luistelua, uintia tai kiipeilyä.

Liikkumisen seurannan Analyysi-sivun Monipuolisuus ja lajit -kortti näyttää, mistä lajeista liikunta koostuu. Kun jalkapallon osuus kirjatusta liikunnasta on vähintään 80 %, kortti muistuttaa monipuolisuudesta.

Mitä muuta teillä harrastetaan oman päälajin lisäksi? 👇

#monipuolisuus #lastenliikunta #junnufutis #harrastukset #urheiluvanhempi #talviliikunta`,
  },
  {
    id: 'pelaajakortti',
    theme: 'dark',
    kicker: 'Jalkapallo',
    title: 'Kausi yhdellä pelaajakortilla',
    sub: 'Pelit, maalit, peliaika, treenit ja osallistuminen. Jaa kuvana, kun kausi on pulkassa.',
    img: 'raaka/pelaajakortti.png',
    width: 760,
    cropTop: 0,
    caption: `Pelaajakortti kokoaa kauden yhdelle kortille. 🃏

📸 profiilikuva, pelinumero, seura ja joukkue
⚽ pelit, omat maalit ja voitot, tasapelit ja tappiot
⏱️ peliaika ja treenien määrä
✅ osallistuminen kalenterin jalkapallokertoihin

Harjoitusmuodot-osio näyttää, mitä treeneissä on harjoiteltu, ja pelien muistiinpanot kulkevat mukana.

Kortin voi jakaa kuvana. Se löytyy Jalkapallo-välilehden Tulokset-kohdasta.

#junnufutis #jalkapallo #pelaajakortti #urheiluvanhempi #kausi #harrastukset`,
  },
  {
    id: 'sairaspaivat',
    theme: 'light',
    kicker: 'Vinkki · poissaolot',
    title: 'Flunssa ei pilaa keskiarvoa',
    sub: 'Merkitse päivä sairaaksi, matkapäiväksi tai loukkaantumiseksi, niin sitä ei lasketa suositusvertailuun.',
    tip: {
      items: [
        ['🤒', 'Sairaspäivä: lepo on silloin oikea valinta'],
        ['🧳', 'Matkapäivä: autossa tai lentokoneessa istutaan'],
        ['🩹', 'Loukkaantuminen jaksona: suunnitellut treenit ja pelit merkitään poissaoloiksi'],
        ['📒', 'Päivän kirjaukset säilyvät'],
      ],
    },
    caption: `Helmikuu ja flunssa-aalto. 🤧

Sairaana ei liikuta, eikä pidäkään. Jotta sairaat päivät eivät vääristä keskiarvoa, ne voi merkitä sovelluksessa:

🤒 sairaspäivä
🧳 matkapäivä
🩹 loukkaantuminen jaksona, arvioidulla paluupäivällä

Merkittyjä päiviä ei lasketa mukaan suositusvertailuun, ja päivän kirjaukset säilyvät. Loukkaantumisjakson suunnitellut treenit ja pelit merkitään poissaoloiksi automaattisesti.

Pikakeino puhelimella: pitkä painallus päivään.

Pikaista paranemista kaikille sairastuneille! 💚

#lastenliikunta #flunssa #perhe #arki #urheiluvanhempi #liikkumissuositus`,
  },
  {
    id: 'ystavanpaiva',
    theme: 'dark',
    kicker: 'Ystävänpäivä',
    title: 'Parasta liikuntaa on yhdessä',
    sub: 'Kaveri pihalle, perheretki tai pallottelu. Liikunta on ihan parasta, kun siitä tulee hyvä mieli.',
    tip: {
      big: '💚',
      items: [
        ['🤝', 'Kutsu kaveri pihapeliin tai pulkkamäkeen'],
        ['👨‍👩‍👧', 'Perheretki: kävely, hiihto tai luistelu'],
        ['👵', 'Ota isovanhemmat mukaan kävelylle'],
      ],
    },
    caption: `Hyvää ystävänpäivää! 💚

Liikunnasta tulee helpommin tapa, kun se on yhteistä hauskaa. Tänään voisi
🤝 kutsua kaverin pihapeliin tai pulkkamäkeen
👨‍👩‍👧 lähteä perheretkelle hiihtämään, luistelemaan tai kävelemään
👵 ottaa isovanhemmat mukaan kävelylle

Kenen kanssa sinä liikut mieluiten? Tägää hänet! 👇

#ystävänpäivä #liikunta #perhe #lastenliikunta #ulkoilu #yhdessä`,
  },
  {
    id: 'tietosuoja',
    theme: 'light',
    kicker: 'Tietosuoja',
    title: 'Lapsen tiedot pysyvät omalla laitteella',
    sub: 'Ei tiliä, ei palvelinta, ei mainosseurantaa. Sovellus ei lähetä tietoja minnekään.',
    tip: {
      items: [
        ['📱', 'Kaikki tiedot ovat vain laitteen selaimessa'],
        ['☁️', 'PC ja puhelin yhdistetään tiedostolla omassa pilvikansiossa (OneDrive tai iCloud)'],
        ['💾', 'Varmuuskopio tiedostona aina kun haluat'],
      ],
    },
    caption: `Lapsen terveys- ja harrastustiedot ovat arkaluonteisia. Siksi ne eivät lähde mihinkään. 🔒

Liikkumisen seuranta toimii ilman tiliä ja palvelinta:
📱 kaikki tiedot ovat vain oman laitteen selaimessa
☁️ jos haluat käyttää sekä puhelinta että PC:tä, tiedot yhdistetään tiedostolla omassa pilvikansiossasi (OneDrive tai iCloud)
💾 varmuuskopion saat tiedostona milloin vain

Kun jaat ennakon, tuloksen tai koosteen, päätät itse, minne se menee.

#tietosuoja #yksityisyys #perhe #lastenliikunta #sovellus #vanhemmuus`,
  },
  {
    id: 'viikkorytmi',
    theme: 'dark',
    kicker: 'Näin se toimii',
    title: 'Viikkorytmi hoitaa toistuvat treenit',
    sub: 'Lisää treenit kerran, ja ne ovat valmiina joka viikko.',
    tip: {
      items: [
        ['1', 'Lisää treeni ja valitse Toistuu joka viikko: viikonpäivät, aika ja kesto'],
        ['2', 'Treeni näkyy viikolla suunniteltuna kertana'],
        ['3', 'Kuittaa tehdyksi pyyhkäisemällä oikealle, tai merkitse poissaolo'],
      ],
    },
    caption: `Samat treenit joka viikko? Lisää ne kerran. 🔁

Viikkorytmi on perheen toistuvien menojen pohja:
1️⃣ Lisää treeni ja valitse Toistuu joka viikko: viikonpäivät, kellonaika, kesto ja halutessa päättymispäivä.
2️⃣ Treeni näkyy viikolla suunniteltuna kertana.
3️⃣ Kun treeni on tehty, kuittaa se pyyhkäisemällä oikealle. Jos se jäi väliin, merkitse poissaolo.

Viikkorytmin pohjalta Viikon huomiot myös ehdottavat, mihin vapaisiin päiviin liikuntaa voisi lisätä.

#lastenliikunta #harrastukset #arki #perhe #kalenteri #junnufutis`,
  },
  {
    id: 'hiihtoloma',
    theme: 'light',
    kicker: 'Vinkki · hiihtoloma',
    title: 'Hiihtoloman liikuntabingo',
    sub: 'Montako ruutua teidän perhe saa täyteen lomaviikon aikana?',
    tip: {
      items: [
        ['⛷️', 'Hiihtolenkki tai laskettelurinne'],
        ['⛸️', 'Luistelu tai kaukalopeli'],
        ['🏊', 'Uimahalli'],
        ['🛷', 'Pulkkamäki'],
        ['🥾', 'Retki eväiden kanssa'],
      ],
    },
    caption: `Hiihtoloma lähestyy! Tässä perheen liikuntabingo lomaviikolle 🎯

⛷️ hiihtolenkki tai laskettelurinne
⛸️ luistelu tai kaukalopeli
🏊 uimahalli
🛷 pulkkamäki
🥾 retki eväiden kanssa

Tallenna postaus ja ruksi tehdyt. Kirjaa samalla lomaviikon liikunnat sovellukseen, niin näet viikon lopussa, miten hyvin liikkumissuositus täyttyi.

Kuinka monta saitte? 👇

#hiihtoloma #talviloma #perhe #lastenliikunta #ulkoilu #talviliikunta`,
  },
  {
    id: 'ulkoasu',
    theme: 'dark',
    kicker: 'Oman näköinen',
    title: 'Väriteemat ja tumma tila',
    sub: 'Valitse väriteema, lajien kuvat, fontti ja tausta. Tumma tila on silmille armollinen iltaisin.',
    img: L('phone-theme'),
    width: 700,
    cropTop: 345,
    caption: `Sovelluksen saa oman näköiseksi. 🎨

Asetusten Ulkoasu-kohdasta valitaan
🌗 vaalea, tumma tai laitteen mukainen tila
🎨 väriteema, kuten Vuono, Metsä tai Kanerva
⚽ lajien kuvien tyyli
🔤 fontti ja tausta

Jokaisella profiililla on lisäksi oma värinsä, joka toistuu kalenterissa ja perhenäkymissä. Valinnat koskevat vain kyseistä laitetta.

Kumpi teillä, vaalea vai tumma? 👇

#sovellus #perhe #lastenliikunta #ulkoasu #tummatila #harrastukset`,
  },
  {
    id: 'lihaskunto',
    theme: 'light',
    kicker: 'Vinkki · lihaskunto',
    title: 'Lihaskuntoa ilman salia',
    sub: 'Lapselle lihaskunto on leikkiä, aikuiselle pari tuttua liikettä kotona.',
    tip: {
      items: [
        ['🧗', 'Lapset: kiipeily, roikkuminen ja kottikärryt'],
        ['🐸', 'Lapset: sammakkohypyt ja yhdellä jalalla hyppely'],
        ['🪑', 'Aikuiset: tuolilta nousut ja seinäpunnerrukset'],
        ['🦩', 'Kaikki: yhdellä jalalla seisominen hampaita pestessä'],
      ],
    },
    caption: `Lihaskunto kuuluu liikkumissuositukseen jokaisessa iässä. Salia ei tarvita. 💪

👧 Lapsille (vähintään 3 päivänä viikossa): kiipeily, roikkuminen, kottikärryt, sammakkohypyt ja yhdellä jalalla hyppely.
🧑 Aikuisille (vähintään 2 kertaa viikossa): tuolilta nousut, seinäpunnerrukset, porraskävely.
👵 Yli 65-vuotiaille lihasvoiman lisäksi tasapaino: yhdellä jalalla seisominen esimerkiksi hampaita pestessä.

Tehkää yhdessä: lapsi näyttää liikkeen, aikuinen yrittää perässä. 😄

Lähteet: Liikkumissuositus 7–17-vuotiaille (OKM 2021), UKK-instituutin liikkumisen suositukset aikuisille ja yli 65-vuotiaille (2019).

#lihaskunto #liikkumissuositus #perhe #kotijumppa #lastenliikunta #hyvinvointi`,
  },
  {
    id: 'asennus',
    theme: 'dark',
    kicker: 'Näin se toimii',
    title: 'Asenna puhelimeen kuin sovellus',
    sub: 'Ei sovelluskauppaa. Asennettuna se aukeaa omasta kuvakkeesta ja toimii ilman verkkoyhteyttä.',
    tip: {
      items: [
        ['🍎', 'iPhone: Safarin Jaa-painike → Lisää Koti-valikkoon. Asenna ennen omien tietojen lisäämistä.'],
        ['🤖', 'Android: Chromen valikko ⋮ → Asenna sovellus'],
        ['💻', 'PC: osoiterivin asennuskuvake Edgessä tai Chromessa'],
      ],
    },
    caption: `Liikkumisen seuranta asennetaan suoraan selaimesta, ei sovelluskaupasta. 📲

🍎 iPhone ja iPad: napauta Safarissa Jaa-painiketta ja valitse Lisää Koti-valikkoon. Tärkeää: asenna ennen omien tietojen lisäämistä, koska Koti-valikon sovellus ja Safari eivät jaa tietoja keskenään.
🤖 Android: Chromen valikko ⋮ ja Asenna sovellus.
💻 PC: osoiterivin asennuskuvake Edgessä tai Chromessa.

Asennettuna sovellus aukeaa omasta kuvakkeestaan, omaan ikkunaansa, ja toimii myös ilman verkkoyhteyttä, vaikka kentän laidalla.

#sovellus #vinkki #perhe #junnufutis #lastenliikunta #älypuhelin`,
  },
  {
    id: 'istumisen-tauotus',
    theme: 'light',
    kicker: 'Vinkki · arki',
    title: 'Katkaise pitkä istuminen',
    sub: 'Pienetkin tauot lasketaan. Arjen liike kertyy pienistä paloista.',
    tip: {
      items: [
        ['📚', 'Läksyjen väliin muutama hyppy tai venytys'],
        ['📺', 'Jakson välissä jumppatauko koko perheelle'],
        ['🚶', 'Puhelut kävellen'],
        ['🛒', 'Kauppaan kävellen tai pyörällä'],
      ],
    },
    caption: `Koulupäivä, läksyt, ruutuaika. Istumista kertyy helposti tunteja. 🪑

Pitkät istumisjaksot kannattaa katkaista, ja pienetkin tauot ovat hyödyksi:
📚 läksyjen väliin muutama hyppy tai venytys
📺 jakson välissä jumppatauko koko perheelle
🚶 puhelut kävellen
🛒 kauppaan kävellen tai pyörällä

Mitkä keinot toimivat teillä? Jaa kommenteissa, vinkit ovat kultaa muillekin! 👇

#arki #lastenliikunta #istuminen #perhe #hyvinvointi #liikunta`,
  },
  {
    id: 'kevatkausi',
    theme: 'dark',
    kicker: 'Valmentajalle',
    title: 'Kevätkauden muistilista',
    sub: 'Kun pelit alkavat, nämä kannattaa olla valmiina.',
    tip: {
      items: [
        ['👥', 'Pelaajat ja pelinumerot sekä pelipaikat, joille kukin sopii'],
        ['📋', 'Peluutuspohja: vaihtoväli, muodostelma ja maalivahtivuorot'],
        ['⏱️', 'Pelikello vaihtomuistutuksineen'],
        ['🧭', 'Taktiikkataulun tilanteet: aloitus, kulmat ja vapaapotkut'],
      ],
    },
    caption: `Kevätkausi lähestyy! Valmentajan muistilista ennen ensimmäistä peliä 📋

👥 Pelaajat ja pelinumerot sekä pelipaikat, joille kukin sopii
📋 Peluutuspohja: vaihtoväli, muodostelma ja maalivahtivuorot
⏱️ Pelikello, joka muistuttaa vaihdoista
🧭 Taktiikkataulun tilanteet: aloitus, kulmat ja vapaapotkut

Kaikki nämä löytyvät Liikkumisen seurannan valmentajan työkaluista. Peluutus tasaa peliajat koko kauden yli, ja Pelin kulku näyttää jokaisen pelin vaihdot selkokielellä pelaajien kanssa läpikäyntiin.

${CODE_DEMO}

#valmentaja #junnufutis #kevätkausi #jalkapallo #seuratoiminta #junioriurheilu`,
  },
  {
    id: 'pelipaiva',
    theme: 'light',
    kicker: 'Vinkki · pelipäivä',
    title: 'Pelipäivän muistilista vanhemmalle',
    sub: 'Kun aamu on kiireinen, tarkistuslista pelastaa.',
    tip: {
      items: [
        ['🧃', 'Juomapullo ja välipala'],
        ['👕', 'Oikean värinen peliasu ja säärisuojat'],
        ['🕘', 'Kokoontumisaika ennakosta, ei pelin alkamisajasta'],
        ['✍️', 'Pelin jälkeen tulos ja peliaika Pelipäivä-korttiin'],
      ],
    },
    caption: `Turnauspäivän aamu ja kaikilla kiire? Tässä pelipäivän muistilista ⚽

🧃 juomapullo ja välipala
👕 oikean värinen peliasu ja säärisuojat
🕘 kokoontumisaika, ei pelin alkamisaika (otteluennakossa näkyvät molemmat)
✍️ pelin jälkeen tulos, omat maalit ja peliaika

Pelipäivänä sovelluksen Jalkapallo-välilehden ylimpänä on Pelipäivä-kortti: päivän pelit, aika seuraavan pelin alkuun ja Kirjaa-painike tuloksille. Turnauksessa kaikki pelit kirjataan samasta kortista.

Mitä teiltä on joskus unohtunut kotiin? 😅👇

#junnufutis #pelipäivä #urheiluvanhempi #turnaus #jalkapallo #harrastukset`,
  },
  {
    id: 'koko-perhe',
    theme: 'dark',
    kicker: 'Koko perhe',
    title: 'Lapsesta isovanhempaan',
    sub: 'Jokaisella perheenjäsenellä on oma profiili ja oma, ikään sopiva liikkumissuositus.',
    tip: {
      items: [
        ['🧒', 'Alle kouluikäinen: 3 h liikkumista päivässä'],
        ['🎒', '7–17-vuotias: 60 min reipasta ja rasittavaa päivässä keskimäärin'],
        ['🧑', 'Aikuinen: 150 min reipasta viikossa ja lihaskuntoa kahdesti'],
        ['👵', 'Yli 65-vuotias: lisäksi tasapaino ja notkeus'],
      ],
    },
    caption: `Liikkumisen seuranta on koko perheelle, lapsesta isovanhempaan. 👨‍👩‍👧‍👦

Jokaisella on oma profiili ja ikään sopiva suositus:
🧒 alle kouluikäinen: 3 h liikkumista päivässä, josta tunti vauhdikasta
🎒 7–17-vuotias: vähintään 60 min reipasta ja rasittavaa päivässä keskimäärin
🧑 aikuinen: 150 min reipasta viikossa ja lihaskuntoa kahdesti
👵 yli 65-vuotias: samat minuutit sekä lihasvoimaa, tasapainoa ja notkeutta

Profiili vaihtuu oikeaan suositukseen automaattisesti iän mukaan. Koko perheen viikon ja kalenterin näkee myös rinnakkain.

Lähteet: OKM 2016 ja 2021, UKK-instituutti 2019.

#perhe #liikkumissuositus #lastenliikunta #isovanhemmat #hyvinvointi #liikunta`,
  },
  {
    id: 'ei-pisteita',
    theme: 'light',
    kicker: 'Meidän periaate',
    title: 'Ei pisteitä, ei pokaaleja',
    sub: 'Sovellus ei kilpailuta lapsia eikä palkitse suorituksista. Se näyttää, missä mennään.',
    tip: {
      items: [
        ['🙅', 'Ei vertailua muihin lapsiin'],
        ['🔓', 'Liikunnalle ei ole ylärajaa'],
        ['📖', 'Jokaisen luvun takana on lähde: Mihin luvut perustuvat'],
      ],
    },
    caption: `Liikkumisen seuranta ei jaa pisteitä, merkkejä eikä pokaaleja. Miksi? 🤔

Lasten liikunnan tärkein polttoaine on ilo. Siksi sovellus
🙅 ei vertaa lasta muihin
🏆 ei palkitse eikä kilpailuta
🔓 ei aseta liikunnalle ylärajaa
📖 kertoo jokaisen luvun lähteen (Analyysi-sivun ”Mihin luvut perustuvat”)

Tavoite on, että aikuinen näkee kokonaisuuden: täyttyykö liikkumissuositus, onko liikunta monipuolista ja kasvaako kuorma liian nopeasti.

#lastenliikunta #liikunnanilo #urheiluvanhempi #perhe #liikkumissuositus #junnufutis`,
  },
  {
    id: 'esimerkkitila',
    theme: 'dark',
    kicker: 'Kokeile',
    title: 'Kurkkaa valmiiseen esimerkkiin',
    sub: 'Esimerkkitilassa on kaksi keksittyä lasta ja heidän viikkonsa, pelinsä ja analyysinsä. Se aukeaa kutsukoodilla.',
    tip: {
      items: [
        ['🎒', 'Koululainen jalkapalloilija ja alle kouluikäinen sisarus'],
        ['⚽', 'Pelit, turnaus, peluutus ja pelikello'],
        ['📊', 'Analyysi, huomiot ja kauden kooste'],
        ['🔑', 'Kutsukoodin saat viestillä tai sähköpostilla'],
      ],
    },
    caption: `Haluatko nähdä, miltä sovellus näyttää täynnä tietoa? 👀

Esimerkkitilassa on kaksi keksittyä lasta, koululainen jalkapalloilija ja alle kouluikäinen sisarus, sekä heidän viikkonsa, pelinsä ja analyysinsä. Voit kokeilla kaikkea: kirjata, kuitata, tehdä peluutuksen ja käynnistää pelikellon.

Esimerkki on erillään omista tiedoista, eikä mikään muutu niissä. Poistu esimerkistä -painike palaa omiin tietoihin.

Esimerkkitila aukeaa kutsukoodin syöttämisen jälkeen, ennen omien tietojen lisäämistä.

${CODE}

Kiitos, että olet seurannut tiliä! Kerro kommenteissa, mistä aiheesta haluaisit seuraavaksi vinkkejä. 💚

#lastenliikunta #junnufutis #perhe #valmentaja #liikkumissuositus #sovellus`,
  },
];

/** Postauksen julkaisupäivä (Date) järjestysnumeron mukaan: ti, to ja su alkaen päivästä START. */
export function postDate(i) {
  const d = new Date(START + 'T12:00:00');
  let n = -1;
  for (;;) {
    if (WEEKDAYS.includes(d.getDay())) n++;
    if (n === i) return d;
    d.setDate(d.getDate() + 1);
  }
}

/** Tiedostonimi: järjestysnumero ja aihe (esim. 01-esittely). */
export const fileId = (i) => `${String(i + 1).padStart(2, '0')}-${POSTS[i].id}`;
