// Mitä uutta: lyhyt muutosloki käyttäjälle (uusin ensin). Lisää rivi jokaiseen julkaisuun, jossa käyttäjä huomaa muutoksen.
// 29.12.2026: muutokset ryhmissä uutta / parannukset / korjaukset, näkymä ReleaseNotes.tsx.

export interface Release {
  version: string;
  /** Julkaisupäivä muodossa p.k.vvvv */
  date: string;
  /** Uudet ominaisuudet ja valinnat. */
  uutta?: string[];
  /** Aiempi toimii tai näyttää paremmalta. */
  parannukset?: string[];
  /** Jokin toimi väärin ja on nyt korjattu. */
  korjaukset?: string[];
}

export const CHANGELOG: Release[] = [
  {
    version: '1.1.272',
    date: '1.1.2027',
    uutta: [
      'Taktiikkakuvion voi jakaa videona, esimerkiksi joukkueen viestiryhmään: avaa kuvio ja valitse Jaa. Videossa ovat kenttä, liikkeet ja vaiheiden tekstit, ja se kestää noin puoli minuuttia. Nimet ovat oletuksena pois. Myös yhden vaiheen voi jakaa kuvana.',
      'Puolustuskuviot 5v5-, 7v7- ja 8v8-peleihin: Prässi avaukseen, Tiivis puolustus, Kulman puolustus ja Paluu puolustukseen.',
      'Omassa kuviossa pallo voi olla myös vastustajalla, joten voit tehdä omia puolustuskuvioita. Päivitä sovellus kaikilla laitteilla ennen kuin synkronoit niitä.',
    ],
  },
  {
    version: '1.1.271',
    date: '1.1.2027',
    uutta: [
      'Taktiikat myös 7v7- ja 8v8-peleihin: kahdeksan uutta liikkuvaa kuviota, esimerkiksi Puolen vaihto, Laitapakin nousu ja Kulmapotku. Pelimuodon valitset Taktiikat-näkymän yläreunasta, ja joukkueen pelimuoto on valmiina.',
      'Omia kuvioita voi tehdä myös 7v7- ja 8v8-pelimuodoissa. Päivitä sovellus kaikilla laitteilla ennen kuin synkronoit niitä.',
    ],
  },
  {
    version: '1.1.270',
    date: '1.1.2027',
    uutta: ['Jalkapallo-sivun yläkortin luvut voi näyttää kuluvalta kaudelta, edelliseltä kaudelta, viimeisiltä 12 kuukaudelta tai koko ajalta. Vaihda aikaväli napauttamalla kortin otsikkoa.'],
    korjaukset: ['Oma taktiikkakuvio muistaa pelaajansa, joten samat pelaajat näkyvät myös toisella laitteella. Aiemmin tallennettuun kuvioon pelaajat saa mukaan avaamalla sen Muokkaa-painikkeesta ja tallentamalla uudelleen sillä laitteella, jossa pelaajat ovat oikein.'],
  },
  {
    version: '1.1.269',
    date: '1.1.2027',
    parannukset: [
      'Omassa taktiikkakuviossa syötetään vetämällä pallo pelaajalle. Pelaajan napautus toimii edelleen. Viimeisessä vaiheessa pallon voi vetää myös maaliin.',
      'Valmis kuvio KK haastaa on poistettu.',
    ],
  },
  {
    version: '1.1.268',
    date: '1.1.2027',
    uutta: [
      'Taktiikoihin voi tehdä omia kuvioita. Uusi aloittaa taulun pelaajista, ja Muokkaa tekee valmiista kuviosta oman kopion. Vedä pelaajaa, niin hän juoksee tai kuljettaa, ja napauta pelaajaa, jolle syötetään.',
      'Omat kuviot tallentuvat joukkueelle ja siirtyvät synkronoinnissa toiselle laitteelle.',
      'Uusi valmis kuvio KK haastaa: avaus laitaan pakille, syöttö keskikentälle, ja KK haastaa itse.',
    ],
    parannukset: ['Puhelimella kuvio valitaan valikosta, joten kentälle jää enemmän tilaa.'],
  },
  {
    version: '1.1.267',
    date: '1.1.2027',
    korjaukset: ['Taktiikoissa liikkuvat nyt ne pelaajat, jotka olet laittanut taululla kentälle. Aiemmin kuvio otti pelaajat kokoonpanosta. Takimmainen on pakki, etummainen hyökkääjä ja reunimmaiset laitureita.'],
  },
  {
    version: '1.1.266',
    date: '1.1.2027',
    uutta: [
      'Taktiikkataulun Taktiikat-painike näyttää valmiit 5v5-kuviot liikkuvina: Avaus laitaan, Seinäsyöttö, Lyhyt kulma ja Vastahyökkäys. Kuvion voi katsoa kerralla tai vaihe kerrallaan, ja jokaisesta vaiheesta on lyhyt selitys.',
      'Kuvioissa liikkuvat oman joukkueen pelaajat numeroineen. Voit vaihtaa, kuka on missäkin tehtävässä, ja katsoa saman kuvion toiselta laidalta. Oma taulu säilyy ennallaan.',
    ],
    parannukset: ['Ohjeessa kerrotaan, mistä taulun Palauta-painike ottaa pelaajat.', 'Etusivun kuva ja teksti taktiikkataulusta ovat ajan tasalla.'],
  },
  {
    version: '1.1.265',
    date: '31.12.2026',
    uutta: ['Taktiikkataulun Vaihtoon-painike vie kaikki omat pelaajat pois kentältä yhdellä painalluksella. Kumoa tuo heidät takaisin.'],
    parannukset: ['Taktiikkataulussa vaihdosta kentälle tuotu pelaaja saa merkityn pelipaikkansa värin. Harmaa jää vain pelaajalle, jolle ei ole merkitty pelipaikkaa. Sama koskee taulusta jaettavaa kuvaa.', 'Etusivun kuva taktiikkataulusta vastaa uutta painiketta.'],
  },
  {
    version: '1.1.264',
    date: '31.12.2026',
    uutta: [
      'Valmentajalle: taktiikkataulu avautuu Jalkapallo-sivun Taulu-painikkeesta. Pelipäivänä avautuu päivän pelin taulu, muulloin joukkueen oma taulu. PC:llä taulu löytyy myös haulla (Ctrl K).',
    ],
    parannukset: [
      'Pelikellon yläpalkissa ja joukkueiden listassa Taulu, Peluutus ja Pelaajat näkyvät puhelimellakin teksteinä, eivät pelkkinä kuvakkeina.',
      'Etusivun jalkapallokuvat vastaavat uusia painikkeita.',
    ],
    korjaukset: ['Pelikellon Käynnistä-teksti mahtuu painikkeeseen myös hyvin kapealla puhelimella.'],
  },
  {
    version: '1.1.263',
    date: '31.12.2026',
    uutta: ['Viikon pääkortissa (PC) näkyy seuraava kerta ja aika sen alkuun, lajista riippumatta. Napautus avaa kerran tiedot.'],
    parannukset: ['Viikon tilan merkki (esimerkiksi Tahdissa) on PC:llä tavoitteen vieressä.', 'Etusivun viikkokuvat ja asennuksen kuva vastaavat uutta pääkorttia.'],
  },
  {
    version: '1.1.262',
    date: '31.12.2026',
    parannukset: [
      'PC:n kavennetussa sivupalkissa sivujen nimet näkyvät kuvakkeiden alla.',
      'Valittu profiili ja sivu on merkitty samalla tavalla leveässä ja kavennetussa palkissa: profiililla on ohut rengas, ja sivun kuvake on värillinen.',
      'Nuoli, jolla kavennetun palkin saa taas leveäksi, on palkin alimpana.',
      'Etusivun ja asennuksen PC-kuvat vastaavat uutta sivupalkkia.',
    ],
    korjaukset: [
      'Matalassa ikkunassa sivupalkin kaikki painikkeet mahtuvat näkyviin tai palkkia voi vierittää. Aiemmin osa jäi piiloon.',
      'Asennetussa PC-sovelluksessa sivupalkin reuna ei enää katkea ikkunan yläreunassa.',
    ],
  },
  {
    version: '1.1.261',
    date: '31.12.2026',
    parannukset: ['Jalkapallon Seuraava peli -kortti on selkeämpi: laskurin numerot ovat isommat ja ilman laatikoita, ja painikkeet ovat samanlevyisinä yhdellä rivillä.'],
  },
  {
    version: '1.1.260',
    date: '30.12.2026',
    parannukset: ['Etusivun ja asennuksen kuvat vastaavat nykyistä ulkoasua: päivän ✓-merkki ja liikuntapuiston uusi kuva.'],
  },
  {
    version: '1.1.259',
    date: '30.12.2026',
    parannukset: ['Päivän Suositus-merkki on nyt pelkkä ✓, joten päivän otsikkorivi on väljempi. Selitys avautuu napauttamalla merkkiä.'],
  },
  {
    version: '1.1.258',
    date: '30.12.2026',
    parannukset: ['Liikuntapuistolla on uusi kuva: liukumäki. Sen tunnistaa myös pienenä, ja se vaihtuu kaikkiin kuvatyyleihin.'],
  },
  {
    version: '1.1.257',
    date: '30.12.2026',
    korjaukset: [
      'Päivä kerrallaan -kortin väli on nyt sama kuin muiden korttien välit.',
      'Valitun päivän merkki viikon päivien rivissä näkyy vaaleana myös tummassa teemassa.',
    ],
  },
  {
    version: '1.1.256',
    date: '30.12.2026',
    uutta: [
      'PC:n Viikko-näkymään voi lisätä kortin Päivä kerrallaan: viikon päivät ovat yhtenä rivinä ja valittu päivä sen alla, joten esimerkiksi lauantain voi kuitata vierittämättä. Kortti otetaan käyttöön Muokkaa näkymää -painikkeesta.',
    ],
  },
  {
    version: '1.1.255',
    date: '29.12.2026',
    parannukset: [
      'PC:llä Viikko-näkymän otsikko, viikon valinta ja painikkeet ovat yhdellä rivillä, joten pääkortti ja päivät näkyvät ylempänä. Kuukausinäkymässä valinnat ovat samoilla paikoilla.',
    ],
  },
  {
    version: '1.1.254',
    date: '29.12.2026',
    uutta: [
      'Viikon pääkorttiin voi valita värin lisäksi kuvion: kaaret, aallot, pisteet tai kenttäviivat. Valinta on kortin alakulman paletissa ja kohdassa Asetukset → Viikko-näkymä. Kuvio on profiilikohtainen ja näkyy myös jalkapallon kausikortissa.',
    ],
  },
  {
    version: '1.1.253',
    date: '29.12.2026',
    parannukset: [
      'Viikon pääkortti ja jalkapallon kausikortti ovat rauhallisempia: tasainen väri ilman hehkua ja kaaria. Tila, esimerkiksi Tahdissa, lukee kortissa vain kerran.',
      'Uuden profiilin pääkortti on tummassa teemassa sovelluksen värinen. Nykyisen kortin väri ei vaihdu itsestään: valitse kortin alakulman paletista Sovelluksen väri.',
    ],
  },
  {
    version: '1.1.252',
    date: '29.12.2026',
    uutta: [
      'Uusi oletustausta Teeman sävy: yksi rauhallinen väri, joka vaihtuu väriteeman mukaan. Se on käytössä myös etusivulla ja aloituksessa.',
    ],
    parannukset: [
      'Jos valitsit taustan itse, se pysyy. Muuten aiemman taustan saa takaisin kohdasta Asetukset → Ulkoasu ja äänet → Tausta: Revontulet tai Hiekka (ennen nimellä Oletus).',
    ],
  },
  {
    version: '1.1.251',
    date: '29.12.2026',
    parannukset: ['Etusivun kuvat Viikosta, Analyysista ja Jalkapallosta on otettu uudelleen, ja viikon huomioista on oma kuvansa.'],
  },
  {
    version: '1.1.250',
    date: '29.12.2026',
    parannukset: [
      'Viikko-näkymä PC:llä: päivät näkyvät ylempänä. Viime viikon kooste on yhtenä rivinä, joka aukeaa napauttamalla, ja Kuittaa kerrat on Päivät-otsikon rivillä.',
      'Peluutus-painike on kaikkialla samannäköinen. Täytetty väri jää sille, mitä seuraavaksi kannattaa tehdä, esimerkiksi Tee peluutus tai pelipäivänä Pelikello.',
      'Pelikalenterin lista: vastustaja on kuvakkeen vieressä ja oma joukkue omalla rivillään, joten nimet eivät katkea. PC:llä lista on leveämpi, kun mikään peli ei odota tulosta.',
      'Tulokset-sivulla samat luvut eivät toistu: Maalit ja peliaika -kortti näyttää vain sen, mitä pelaajakortissa ei ole.',
      'Analyysi puhelimella: raportti, jakaminen ja näkymän muokkaus ovat …-painikkeen takana, joten tulokset alkavat heti. Selitykset aukeavat napauttamalla (esimerkiksi Miten lasketaan?), ja osa pienestä tekstistä on suurempaa.',
      'Analyysi PC:llä: Jaksaminen ja liikunta on oma korttinsa, ja palstat täyttyvät tasaisemmin.',
    ],
    korjaukset: ['Raporttien ja tulosteiden taustalta ei enää näy sovelluksen sivua läpi.'],
  },
  {
    version: '1.1.249',
    date: '29.12.2026',
    parannukset: [
      'Mitä uutta (Ohjeen lopussa) on selkeämpi: versiot ovat kuukausittain omassa listassaan ja jokaisella muutoksella on merkki Uutta, Parannus tai Korjaus. Puhelimella version voi valita yläreunan valikosta.',
    ],
  },
  {
    version: '1.1.248',
    date: '27.12.2026',
    parannukset: [
      'Turnauksen pelien kentät näkyvät selityksen kanssa, esimerkiksi Kenttä: C A2, Pelit ja pelaajat -listassa, pelikalenterissa, kalenterin tulosteessa ja kalenteriviennissä. Aiemmin niissä luki pelkkä tunnus.',
    ],
  },
  {
    version: '1.1.247',
    date: '27.12.2026',
    korjaukset: [
      'Pelit ja pelaajat -listan ajat korjattu: turnauksessa näkyvät Paikalla ja Päättyy noin, ja loppu lasketaan viimeisestä pelistä. Aiemmin loppuaika oli liian aikainen, koska pelien väliset tauot puuttuivat siitä.',
      'Sama korjaus koskee koko perheen päällekkäisten menojen varoitusta ja turnauksen loppuaikaa kalenteriviennissä. Jos olet jo vienyt turnauksen puhelimen kalenteriin, vie se uudelleen.',
    ],
  },
  {
    version: '1.1.246',
    date: '27.12.2026',
    uutta: [
      'Peluutukseen voi merkitä, missä peleissä pelaaja on mukana: uusi Mukana peleissä -osio, kun päivässä on monta peliä. Osan päivästä mukana oleva saa oman osuutensa omista peleistään.',
    ],
    parannukset: [
      'Kun pelaaja ei ole pelissä, taulukossa lukee Ei mukana, eikä hän näy vaihtopelaajissa pelikellossa, tulosteissa eikä kentällä. Pelit ja pelaajat -listassa ja Paikalla?-rivillä näkyvät hänen pelinsä, esimerkiksi pelit 2 ja 3.',
      'Kun kirjaat jalkapallon omatoimisen ja toinen lapsi oli mukana, lisätiedot avautuvat vuorotellen kummallekin. Treenin sisältö on toisella lapsella valmiina samana.',
    ],
  },
  {
    version: '1.1.245',
    date: '27.12.2026',
    parannukset: [
      'Peluutuksen pelien valinta (Kaikki pelit, Peli 1, Peli 2…) jatkuu tarvittaessa toiselle riville. Vierityspalkkia ei enää ole, ja kaikki pelit näkyvät kerralla.',
    ],
  },
  {
    version: '1.1.244',
    date: '27.12.2026',
    uutta: [
      'Peluutuksessa laidan voi asettaa ruutu kerrallaan: napauta ruutua ja valitse Vasen, Keski tai Oikea. Valinta pysyy, ja linjan toinen pelaaja siirtyy vastapuolelle, vaikka kummallekin olisi aiemmin valittu sama laita.',
      'Saman laidan voi viedä yhdellä napautuksella koko peliin tai kaikkiin peleihin, ja kaikki laidat voi palauttaa vahvemman jalan mukaan.',
      'Peluutuksen Jaa ja tulosta -valikossa on uusi Pelit ja pelaajat: perustiedot, pelien ajat, kentät ja kesto sekä pelaajalista ilman kokoonpanoa. Sen saa PDF:nä tai tekstinä viestiryhmään.',
    ],
    parannukset: [
      'Käsin asetetut laidat säilyvät, kun suunnitelma lasketaan uudelleen ja linjalla on samat pelaajat.',
    ],
    korjaukset: [
      'Tulostus toimii nyt puhelimella: peluutuksen tulosteista, raporteista ja pelikalenterista tulee valmis PDF, jonka voi jakaa, tallentaa tai tulostaa jakovalikosta. Aiemmin painike ei tehnyt mitään iPhonen Koti-valikon sovelluksessa.',
    ],
  },
  {
    version: '1.1.243',
    date: '27.12.2026',
    uutta: [
      'Peluutuksen Lukitut paikat: pelaajalle voi valita useita paikkoja, esimerkiksi puolustus ja keskikenttä. Hänet sijoitetaan vain niille.',
    ],
    parannukset: [
      'Paikat valitaan painikkeista pelaajan riviltä. Ylhäältä valitset, koskeeko valinta kaikkia pelejä vai yhtä peliä, ja pelikohtaisen valinnan voi palauttaa yhdellä painalluksella.',
      'Ristiriidat kerrotaan lukitusten yhteydessä ja suunnitelman yläpuolella: missä pelissä, kuka, mihin hän päätyi ja miksi. Lisäksi näet, jos samoille paikoille lukitut joutuvat vuorottelemaan.',
    ],
  },
  {
    version: '1.1.242',
    date: '27.12.2026',
    uutta: [
      'Peluutukseen voi valita kaksi puoliaikaa: Valinnat → Pelin pituus → 2 puoliaikaa ja puoliajan pituus. Vaihdot suunnitellaan puoliajoittain, ja puoliaika näkyy taulukossa, Pelin kulussa ja tulosteissa.',
      'Maalivahti voi vaihtua puoliajalla: Pelit-osion 2. puoliaika -valinnasta sama maalivahti, toinen vuorotellen tai valittu pelaaja.',
      'Pelin pituuden voi nyt valita myös yksittäiselle sarjapelille.',
    ],
    parannukset: [
      'Pelikello pysähtyy itse puoliajalle, näyttää tauon keston ja puoliajalla tehtävät vaihdot ja jatkuu, kun painat Aloita 2. puoliaika. Jos tuomari viheltää puoliajan etuajassa, valitse Muutos → Puoliaika nyt.',
    ],
  },
  {
    version: '1.1.241',
    date: '27.12.2026',
    parannukset: [
      'Valmis peluutus avautuu puhelimella suoraan suunnitelmaan. Valinnat avautuvat yläreunan Valinnat-riviltä, ja Näytä suunnitelma vie takaisin.',
      'Peluutuksen taulukossa on samat värit kuin kentällä ja pelikellossa: maalivahti keltainen, puolustus sininen, keskikenttä limenvihreä ja hyökkäys punainen.',
      'Valmiissa peluutuksessa valintojen osiot ovat aluksi kiinni ja otsikossa näkyy, mitä on valittu. Pelaajien lisäys ja muokkaus ovat yhdellä rivillä.',
    ],
  },
  {
    version: '1.1.240',
    date: '27.12.2026',
    uutta: [
      'Peluutuksessa voi rajata, kuinka pitkään pelaaja on enintään yhtäjaksoisesti kentällä ja vaihdossa: Vaihtoväli → Enintään yhtäjaksoisesti kentällä / vaihdossa. Peliaika tasataan kuten ennenkin, ja jos raja ei onnistu, suunnitelman yläpuolella kerrotaan, kenellä se ylittyy.',
    ],
  },
  {
    version: '1.1.239',
    date: '26.12.2026',
    parannukset: [
      'Turnausennakon kuvassa ja videossa vastustajan rivillä on nyt ensin paikkakunta ja sitten kenttä muodossa Kenttä: C A2. Kentät saa pois kuvasta kohdasta Tiedot kuvassa → Pelien kentät.',
    ],
  },
  {
    version: '1.1.238',
    date: '26.12.2026',
    uutta: [
      'Peluutuksen Pelaajat-kohdassa on nyt Poista valinnat ja Valitse kaikki. Isosta joukkueesta on helpompi valita pelipäivän pelaajat, kun kaikki valinnat saa pois yhdellä painalluksella. Kumoa palauttaa aiemmat valinnat.',
    ],
    parannukset: [
      'Turnauksen otteluohjelma on siistimpi: jokaisella pelillä on oma numeroitu kortti, ja vastustajan nimi, ryhmä, ikäluokka ja kenttä näkyvät kokonaan. Koti, Vieras ja Seuran sisäinen valitaan pienillä painikkeilla, myös turnauksen tuloksia kirjatessa.',
    ],
  },
  {
    version: '1.1.237',
    date: '26.12.2026',
    parannukset: [
      'Suunnitellun kerran poisto on nyt lyhyempi: paina kerran ✕-painiketta ja valitse Poista kerta. Sama onnistuu myös Kuittaa kerrat -listasta ja tulosta odottavasta pelistä (Ei pelattu). Kumoa palauttaa kerran.',
      'Tulevan kerran ✕ kysyy nyt, miksi kerta jää väliin, eikä puhu jo menneestä.',
    ],
  },
  {
    version: '1.1.236',
    date: '25.12.2026',
    parannukset: [
      'Lajien kuvat näkyvät nyt oletuksena värikkäinä Emoji-kuvina. Jos olit valinnut muun tyylin, se pysyy. Aiemman tyylin saa takaisin kohdasta Asetukset → Ulkoasu ja äänet → Lajien kuvat → Kaksivärinen.',
      'Etusivun kuvat on otettu uudelleen uudella tyylillä.',
    ],
  },
  {
    version: '1.1.235',
    date: '25.12.2026',
    parannukset: [
      'Ohjeessa kerrotaan nyt, miksi tietokoneella voi näkyä pystyviiva tekstien kohdalla ja miten sen saa pois (F7).',
    ],
  },
  {
    version: '1.1.234',
    date: '25.12.2026',
    parannukset: [
      'Analyysin viikon Suositus-kortti on nyt selkeämpi: tärkein luku on renkaana, kirjattu liikunta ja arkiliikunnan arvio näkyvät eri väreillä ja selitykset avautuvat kohdasta Miten lasketaan?',
    ],
  },
  {
    version: '1.1.233',
    date: '25.12.2026',
    parannukset: [
      'Käy viikko läpi on nyt nimeltään Kuittaa kerrat. Puhelimella se näkyy heti päivän kortin alla, kun jokin kerta odottaa kuittausta.',
      'Listassa on nyt myös viimeisten päivien arkiliikunta, ja Koko päivä kuittaa päivän kerrat ja arkiliikunnan kerralla. Tarkista-painikkeella muutat arkiliikunnan minuutteja.',
      'Kun lista on kuitattu, siitä pääsee suoraan seuraavaan perheenjäseneen, jolla on kuitattavaa.',
    ],
  },
  {
    version: '1.1.232',
    date: '25.12.2026',
    uutta: [
      'Arkiliikunnan voi nyt kuitata suoraan päivän kortista: rivin ✓ vahvistaa kaikki päivän arviot kerralla. Tarkista-painikkeella muutat minuutteja kuten ennenkin.',
    ],
  },
  {
    version: '1.1.231',
    date: '25.12.2026',
    parannukset: [
      'Etusivun esittelyssä näkyvät nyt uudet kuvatyylit: kuukausi Emoji-kuvilla ja kuuden tyylin valinta puhelimella.',
    ],
  },
  {
    version: '1.1.230',
    date: '25.12.2026',
    uutta: [
      'Lajien kuviin tuli kolme uutta moniväristä tyyliä: Emoji, Sarjakuva ja Tarra. Valittavana on nyt kuusi tyyliä: Asetukset → Ulkoasu ja äänet → Lajien kuvat.',
    ],
  },
  {
    version: '1.1.229',
    date: '25.12.2026',
    uutta: [
      'Kun lapsi aloittaa koulun tai täyttää 18 vuotta, Viikko-näkymä muistuttaa tarkistamaan arkiliikunnan arvion, viikkorytmin ja unirytmin. Suositus vaihtuu edelleen itsestään.',
    ],
  },
  {
    version: '1.1.228',
    date: '25.12.2026',
    korjaukset: [
      'Pelikalenterissa Tietoja puuttuu -merkki näkyy vain pelin tai turnauksen omalla rivillä, ei enää loman nimen vieressä.',
    ],
  },
  {
    version: '1.1.227',
    date: '24.12.2026',
    parannukset: [
      'Kuukausinäkymässä (PC ja tabletti) kuvake ja kellonaika ovat aina näkyvissä, ja pitkät lajien nimet tavutetaan.',
      'Puhelimella viime viikon kooste on keskiviikosta alkaen yhtenä rivinä, jotta kuluva viikko näkyy ylempänä. Rivistä kooste aukeaa kokonaan.',
      'Puhelimella Muokkaa-painike on Viikko / Kuukausi -valinnan vieressä. Päivän pyyhkäisyohje poistuu, kun olet vaihtanut päivää pyyhkäisemällä kolme kertaa tai painanut Selvä.',
      'Jalkapallon päiväkirjan suodattimet ovat puhelimella yhdellä sivusuunnassa vieritettävällä rivillä.',
    ],
  },
  {
    version: '1.1.226',
    date: '24.12.2026',
    parannukset: [
      'Asetukset on ryhmitelty uudelleen: henkilön, koko perheen ja tämän laitteen asetukset ovat omina ryhminään.',
      'Uni, jalkapallo ja Viikko-näkymä (viikon huomiot ja pääkortin teema) ovat omilla sivuillaan, ja muutokset niissä tallentuvat heti. Valikosta näkee, ovatko uni ja jalkapallo käytössä.',
      'Lomat ja pyhäpäivät löytyvät nyt omasta kohdastaan. Synkronointi ja varmuuskopio sekä asennus ja ilmoitukset ovat erillään.',
      'Perustiedot-sivulla on vain nimi, ikä, koulun aloitus, suositusryhmä, seurannan alku, kuva ja väri.',
    ],
  },
  {
    version: '1.1.225',
    date: '24.12.2026',
    uutta: [
      'Myös tulevat pelit, harjoituspelit ja turnaukset voi lisätä plussasta. Jos kerta on vasta tulossa tänään, valitse Lisää suunnitelmaan.',
      'Poissaolon voi merkitä kerralla usealle päivälle: sairaus, loukkaantuminen, matka tai muu syy (päivän ⋯ → Merkitse poissaolo). Jakson suunnitellut treenit ja pelit saa samalla poissaoloiksi, eikä niitä tarvitse kuitata yksitellen.',
      'Kun olet palannut aiemmin, paina Viikko-näkymässä Palasi jo: loput kerrat palaavat suunnitelmaan.',
    ],
    parannukset: [
      'Yläreunan + lisää kerran viikolta tai kuukaudesta valitulle päivälle, ja päivän voi vaihtaa heti ikkunan alusta. Tulevalle päivälle kerta tallentuu suunnitelmaksi.',
    ],
  },
  {
    version: '1.1.224',
    date: '24.12.2026',
    parannukset: [
      'Tietosuojatekstit ajan tasalle: niissä kerrotaan nyt myös kuvista, unesta sekä sairaus- ja loukkaantumispäivistä. Mikään tallennuksessa ei muuttunut.',
      'Ohjeet neuvovat nyt oikeisiin paikkoihin asetuksissa, ja arkiliikunnan arvion selitys vastaa nykyistä laskentaa.',
    ],
    korjaukset: [
      'Profiilin muutokset eivät enää katoa huomaamatta: jos lähdet lomakkeelta ennen tallennusta, sovellus kysyy, tallennetaanko ne. Tallenna-painike pysyy näkyvissä heti, kun jotain on muutettu.',
    ],
  },
  {
    version: '1.1.223',
    date: '24.12.2026',
    uutta: [
      'Uusi valinta: Näytä Suomen pyhäpäivät (Asetukset → Arkiliikunta). Nimet näkyvät viikolla, kuukauden kalenterissa, pelikalenterissa ja sen tulosteessa. Mukana ovat myös jouluaatto ja juhannusaatto. Valinta on oletuksena pois päältä.',
    ],
    parannukset: [
      'Kun valinta on päällä, arkipyhä lasketaan lomapäiväksi: arkiliikunta viikonlopun arvoilla, avoin koululiikunta ohitetaan, ja uni esitäytetään viikonlopun ajoilla. Treenit ja pelit pysyvät ennallaan.',
      'Omat lomajaksot näkyvät nyt nimellä viikolla ja kalentereissa.',
    ],
  },
  {
    version: '1.1.222',
    date: '22.12.2026',
    parannukset: [
      'Ohjeessa on nyt kohta "Miten ulkoasua muutetaan?" (väriteema, lajien kuvat ja fontti) sekä ohje päiväkirjan ja pelien viennistä Exceliin.',
      'Alkusivulla kerrotaan nukkumaanmenosuosituksesta, lähtöajasta kotoa ja viennistä Exceliin.',
    ],
  },
  {
    version: '1.1.221',
    date: '22.12.2026',
    parannukset: [
      'Jalkapallon välilehdet (Päiväkirja, Kalenteri, Tulokset, Joukkueet) mahtuvat kapeankin puhelimen näytölle.',
    ],
    korjaukset: [
      'Korjattu: Jalkapallo-sivun kauden kortissa pitkä V–T–H (esim. 16–5–10) ja maalit (esim. 217–159) menivät ruutujensa yli. Ruutu levenee nyt luvun mukaan, ja teksti pienenee tarvittaessa.',
      'Sama korjaus kauden koosteessa ja sen tallennettavassa kuvassa, pelaajakortissa ja vastustajan tiedoissa.',
    ],
  },
  {
    version: '1.1.220',
    date: '22.12.2026',
    uutta: [
      'Lajien kuville voi valita tyylin: Asetukset → Ulkoasu → Lajien kuvat. Vaihtoehdot ovat Kaksivärinen (oletus), Viivapiirros ja Väriruudut, jossa väri kertoo lajin tyypin. Valinta koskee vain tätä laitetta.',
    ],
  },
  {
    version: '1.1.219',
    date: '22.12.2026',
    parannukset: [
      'Lajeilla, kalenterin tapahtumilla ja fiiliksillä on nyt sovelluksen omat kaksiväriset kuvat emojien tilalla. Itse lisättyjen lajien emojit ja omat kuvat säilyvät ennallaan.',
      'Puhelimella on yksi plussa: se on aina yläpalkissa, myös vierittäessä, eikä enää peitä sivun sisältöä.',
      'Alavalikon pohja on peittävämpi, joten sivun teksti ei sekoitu valikon nimiin.',
      'Jalkapallon päiväkirjan kortit ovat matalampia. Napauta korttia, niin kommentti on heti ensimmäisenä ja Tallenna-painike aina näkyvissä.',
      'Viikon liikuntatunnit ja Liikuntaa viikossa ovat nyt yksi kortti. Kouluikäisen liikunnan määrän luokat avautuvat kohdasta Näytä luokat.',
      'Viimeistelyä: tekstikoot ovat yhtenäisemmät, eikä päiväkaavion tavoiteviiva enää kulje lukujen yli.',
    ],
  },
  {
    version: '1.1.218',
    date: '22.12.2026',
    uutta: [
      'Lähtö kotoa näkyy menon rivillä (esim. lähtö 7.45), kuukausinäkymässä, perheen viikossa ja kalenteriin viedyissä tiedoissa. Sen voi antaa myös viikkorytmin riville, ja muutettu aika siirtyy tuleviin kertoihin.',
      'Analyysin Uni-kortissa on uusi kaavio Jaksaminen ja liikunta: neljän viikon jaksaminen ja saman päivän kirjattu liikunta allekkain. Se näkyy, kun jaksaminen on merkitty vähintään viitenä päivänä.',
    ],
    parannukset: [
      'Uni: sovellus huomauttaa, jos ajoissa on luultavasti näppäilyvirhe. Nukkumaanmenosuositus kertoo, jos suositeltu aika meni jo, ja jättää sairaana suunnitellut kerrat pois. PC:llä se on oikeassa palstassa.',
      'Harmaat tekstit erottuvat paremmin, ja sovellus käynnistyy kevyemmin.',
    ],
    korjaukset: [
      'Päivä vaihtuu nyt myös, kun sovellus on jäänyt auki: Viikko-näkymä, kalenteri ja Analyysi siirtyvät itse uuteen päivään, viikkoon ja kuukauteen.',
      'Korjauksia: kahdesta saman lajin kerrasta toinen ei enää putoa viikon arviosta, kun ensimmäinen kuitataan, ja turnauksen peliaikaosuus lasketaan myös ilman annettua pelin pituutta.',
    ],
  },
  {
    version: '1.1.217',
    date: '16.12.2026',
    parannukset: [
      'Jaksaminen merkitään nyt patterikuvilla hymiöiden sijaan: väsynyt on lähes tyhjä punainen patteri, ok puoliksi ladattu keltainen ja pirteä täysi vihreä. Kuvat näyttävät samalta kaikilla laitteilla.',
    ],
  },
  {
    version: '1.1.216',
    date: '16.12.2026',
    parannukset: [
      'Puhelimella unen kortti näkyy vain tämän päivän kohdalla. Toista päivää katsottaessa tämän aamun uni ei enää näytä kuuluvan sille päivälle.',
    ],
  },
  {
    version: '1.1.215',
    date: '16.12.2026',
    parannukset: [
      'PC:llä myös aamun kortti Miten X nukkui? on pienenä oikean palstan yläosassa, eikä vie koko sivun leveyttä.',
    ],
  },
  {
    version: '1.1.214',
    date: '16.12.2026',
    uutta: [
      'Lähtö kotoa: peliin, turnaukseen, treeniin ja kalenterimerkintään voi antaa lähtöajan, esimerkiksi pitkän ajomatkan takia. Nukkumaanmenosuositus laskee silloin herätyksen lähtöajasta: turnaus klo 9.00 ja lähtö 7.15 tarkoittaa herätystä viimeistään 6.15. Aamutoimien ajan (oletus 1 h) voi muuttaa profiilin asetuksista (Uni).',
    ],
    parannukset: [
      'PC:llä kuitattu yö ja jaksaminen näkyvät pienenä palkkina oikean palstan yläosassa, eivätkä vie koko sivun leveyttä.',
    ],
  },
  {
    version: '1.1.213',
    date: '15.12.2026',
    uutta: [
      'Unirytmi: profiilin asetuksiin (Uni) voi asettaa tavalliset nukkumaanmeno- ja heräämisajat arki- ja viikonloppuaamuille tai joka aamulle erikseen, alle kouluikäisille myös päiväunet. Aamun kortissa ajat ovat valmiina rytmin mukaan, joten yleensä riittää Kuittaa.',
      'Kuittaamatta jääneet yöt (viikon ajalta) näkyvät aamun kortissa, ja ne voi kuitata kerralla. Yksittäisen yön saa auki päivää napauttamalla.',
      'Nukkumaanmenosuositus: jos huomenna on aikainen meno, esimerkiksi turnaus klo 8.00, Viikko-näkymä kertoo iltapäivästä alkaen, milloin pitäisi herätä ja mihin aikaan kannattaa mennä nukkumaan, jotta yöunta tulee tavallisen verran. Aamun valmistautumisajan (oletus 1 h 30 min) voi muuttaa profiilin asetuksista.',
    ],
  },
  {
    version: '1.1.212',
    date: '15.12.2026',
    parannukset: [
      'Päivän rivin unimerkki on lyhyempi (esimerkiksi 😴 12 h 50) ja tulee viimeisenä, joten puhelimella Suositus-merkki pysyy päivän nimen vieressä. Merkin napautus ei enää osu viereisiin teksteihin, eikä pitkä painallus avaa unipaneelia päivän valikon perään.',
    ],
  },
  {
    version: '1.1.211',
    date: '15.12.2026',
    uutta: [
      'Uusi valinnainen unen seuranta: kytke se päälle profiilin asetuksista (Uni). Aamulla Viikko-näkymässä kysytään, miten yö meni. Ajat ovat valmiina edellisen samanlaisen aamun mukaan, joten yleensä riittää Kuittaa. Samalla voi merkitä päivän jaksamisen: väsynyt, ok tai pirteä. Alle kouluikäisille kirjataan myös päiväunet.',
    ],
    parannukset: [
      'Unta verrataan ikäryhmän unisuositukseen. Yön pituus näkyy päivän rivillä, viikon yöt ja edelliset viikot Analyysin Uni-kortissa, ja Viikon huomiot kertovat, jos uni jäi alle suosituksen tai jos lyhyiden öiden jälkeen jaksaminen on ollut selvästi useammin väsynyt.',
      'Uni näkyy vain perheen omassa sovelluksessa: se ei ole mukana valmentajalle jaettavassa koosteessa eikä PDF-raportissa.',
    ],
  },
  {
    version: '1.1.210',
    date: '15.12.2026',
    parannukset: [
      'Tulosten Vastustajat-, Turnaukset- ja muut tilastokortit näyttävät aluksi 10 pelatuinta riviä. Loput saa esiin Näytä kaikki -painikkeella, joten kortit pysyvät lyhyinä vuosienkin jälkeen.',
    ],
  },
  {
    version: '1.1.209',
    date: '15.12.2026',
    uutta: [
      'Päiväkirjan voi viedä Exceliin: Vie Exceliin -painike tallentaa hakuun ja valintoihin osuvat merkinnät tiedostoksi (esimerkiksi vain kommentoidut tai vain pelit). Tulosten pelilistan vienti tallentaa puhelimella nyt jakovalikon kautta.',
    ],
    parannukset: [
      'Jalkapallon päiväkirja ja tulokset näyttävät ensin uusimmat merkinnät, ja loput saa esiin Näytä lisää -painikkeella. Pitkäkään historia ei hidasta sivun avaamista eikä hakua; haku ja suodattimet etsivät silti kaikista merkinnöistä.',
    ],
  },
  {
    version: '1.1.208',
    date: '8.12.2026',
    uutta: [
      'Sovelluksella on Instagram-tili @liikkumisenseuranta: vinkkejä liikkumiseen ja uudet ominaisuudet. Linkki löytyy Ohjeen alareunasta ja alkusivulta, ja kutsukoodia voi pyytää myös Instagram-viestillä.',
    ],
  },
  {
    version: '1.1.207',
    date: '8.12.2026',
    uutta: [
      'Peluutukseen Pelin kulku: pelikohtainen suunnitelma selkokielellä omassa ikkunassaan pelaajien kanssa läpikäyntiin. Aloituskokoonpano linjoittain, vaihdossa aloittavat ja jokainen vaihto ajan kanssa: kuka menee sisään mihin, kuka vaihtoon ja kuka siirtyy paikalta toiselle.',
    ],
    korjaukset: [
      'Korjattu: puhelimella peluutuksessa joutui välillä painamaan kahdesti. Vahinkopainallussuoja reagoi nyt vain näkyvään vieritykseen, ei vierityksen hiipuvaan loppuun.',
    ],
  },
  {
    version: '1.1.206',
    date: '8.12.2026',
    korjaukset: [
      'Korjattu: puhelimella peluutuksen ja Pelaajat-näkymän painikkeet saattoivat lakata reagoimasta, vaikka sivua pystyi vierittämään. Vahinkopainallussuoja katsoo nyt vain napautetun kohdan vieritystä, ja toinen napautus samaan kohtaan menee aina läpi.',
    ],
  },
  {
    version: '1.1.205',
    date: '8.12.2026',
    uutta: [
      'Pikatesti kaikenikäisille: aikuinen ja yli 65-vuotias valitsevat lajit, kerrat, keston ja tehon (kevyt, reipas tai hengästyttävä) sekä arjen kävelyn ja pyöräilyn. Tulos on viikon minuutteina suositukseen verrattuna, ja lihaskunto tarkistetaan erikseen.',
      'Lasten pikatestissä koululiikunta luokka-asteen mukaan, harrastuksen tehon voi valita, ja lajeissa on myös koripallo, yleisurheilu ja kamppailulajit.',
      'Uudet lajit: kävely, koripallo, yleisurheilu ja kamppailulajit.',
    ],
    parannukset: [
      'Aikuisen arkiliikunnassa ehdotetaan työ- ja asiointimatkoja, kävelyä sekä koti- ja pihatöitä välituntien ja koulumatkojen sijaan.',
    ],
  },
  {
    version: '1.1.204',
    date: '8.12.2026',
    uutta: [
      'Aikuinen voi valmentaa omaa joukkuettaan: joukkueelle valitaan Valmennan tai Pelaan itse. Valmennettavan joukkueen pelit, turnaukset ja treenit näkyvät kalenterissa ja peluutuksessa, mutta niitä ei lasketa valmentajan omaksi liikunnaksi.',
      'Uusi Valmennus-kerta aikuisen valmentajan valikoissa ja viikkorytmissä, joukkueen valinnalla.',
    ],
    parannukset: [
      'Valmennettavan joukkueen pelaajalistalla ei ole valmentajan omaa riviä, eikä tulosten kirjauksessa kysytä pelasiko tai omia maaleja.',
    ],
  },
  {
    version: '1.1.203',
    date: '8.12.2026',
    uutta: [
      'Yli 65-vuotiaille oma liikkumissuositus (UKK-instituutti 2019): reipasta 2 h 30 min tai rasittavaa 1 h 15 min viikossa sekä lihasvoimaa, tasapainoa ja notkeutta kahdesti viikossa. Profiili vaihtuu siihen automaattisesti 65 vuoden iässä.',
    ],
    parannukset: [
      'Profiilin luonnista pääsee takaisin etusivulle (Etusivulle), ja etusivulta jatketaan samasta kohdasta.',
    ],
  },
  {
    version: '1.1.202',
    date: '8.12.2026',
    parannukset: [
      'Etusivulla ja aloituksen ensimmäisellä sivulla on sama tausta kuin muualla sovelluksessa (oletuksena revontulet).',
      'Etusivun tekstit koko perheelle, lapsesta isovanhempaan: otsikko, kuvaus ja suositukset myös aikuisille.',
    ],
  },
  {
    version: '1.1.201',
    date: '8.12.2026',
    parannukset: [
      'Tulokset-sivun harjoituspeleissä rivit ovat nyt Peli 1, Peli 2 jne. kuten turnauksissa (ennen 1., 2.).',
    ],
  },
  {
    version: '1.1.200',
    date: '8.12.2026',
    parannukset: [
      'Tulokset-sivun pelilistassa näkyy keltaisella "Pelasi osan, minuutit puuttuvat" niissä peleissä, joiden peliaika ei ole kentällä-prosentissa. Pelin napautus avaa sen muokattavaksi suoraan, joten minuutit tai Koko pelin -merkinnän voi lisätä heti.',
    ],
  },
  {
    version: '1.1.199',
    date: '8.12.2026',
    uutta: [
      'Profiilin asetuksissa voi valita Seuran sisäiset pelit tuloksiin: silloin oman seuran joukkuetta vastaan pelatut pelit lasketaan tuloksiin, maaleihin ja tilastoihin kuten muutkin. Oletuksena ne eivät ole tuloksissa.',
      'Kun päivän pelit on pelattu, Pelipäivä-kortin Sulje pelipäivä -painike piilottaa kortin ja lukitsee peluutuksen. Pelatun päivän peluutuksen saa myöhemmin auki Tulokset-sivun Peluutus-painikkeesta.',
    ],
    parannukset: [
      'Pelipaikat ja peliaika -kortti kertoo selvemmin, mistä peleistä kentällä-prosentti on laskettu ja miksi osa peleistä puuttuu (esim. Pelasiko-merkintä Osan ilman minuutteja).',
    ],
  },
  {
    version: '1.1.198',
    date: '8.12.2026',
    uutta: [
      'Peluutuksen voi lukita suunnitelman yläpalkin Lukitse-painikkeella. Lukittuna valinnat, taulukon vaihdot ja Pelipäivä-kortin Paikalla?-rivi eivät muuta suunnitelmaa, eikä pelikello tasaa sitä itsestään seuraavan pelin alussa. Pelinaikaiset muutokset tehdään yhä pelikellon Muutos-painikkeesta.',
    ],
    korjaukset: [
      'Tulokset vastustajittain, joukkueittain ja tapahtumittain eivät enää näytä riviä "Ei pelejä" oman seuran sisäisille peleille.',
    ],
  },
  {
    version: '1.1.197',
    date: '8.12.2026',
    parannukset: [
      'Pelipäivä-kortin Paikalla?-rivillä näkyvät vain peluutukseen valitut pelaajat. Kortista poissa olevaksi merkitty näkyy yliviivattuna ja palaa napauttamalla.',
    ],
    korjaukset: [
      'Arkiliikunta ei enää katoa päivältä, kun kirjaat esimerkiksi liikuntapuiston tai leikin. Rivi jää kuitattavaksi, ja kuittauksessa näkyy, mitä samaan aikaan kirjattiin, joten voit pienentää minuutteja tai valita Ei tänä päivänä.',
      'Pelipäivä-kortti ei enää jää näyttämään "Seuraava peli 1", jos pelikello oli avattu mutta sitä ei käynnistetty: tila tulee silloin otteluohjelman kellonajoista.',
    ],
  },
  {
    version: '1.1.196',
    date: '8.12.2026',
    parannukset: [
      'Turnauksen pelit ovat aina kellonajan mukaisessa järjestyksessä, vaikka ne olisi lisätty eri järjestyksessä. Peluutus siirtyy pelien mukana.',
      'Pelipäivänä Jalkapallo-sivun ylimpänä on yksi tummanvihreä Pelipäivä-kortti kaikille: seuraava peli, aika alkuun ja päivän pelit. Tulos kirjataan pelirivin Kirjaa-painikkeella suoraan kortissa, ja kirjatut tulokset näkyvät riveillä.',
      'Viikko-sivulla ei ole enää pelipäivän pikakirjausta. PC:n ilmoitus pelin päättymisestä avaa Jalkapallo-sivun ja sen pelin lomakkeen.',
    ],
  },
  {
    version: '1.1.195',
    date: '8.12.2026',
    uutta: [
      'Peluutus: uusi valinta Kaikki käyvät vaihdossa (Vaihtoväli-osiossa). Kukaan kenttäpelaaja ei pelaa koko peliä, vaan jokainen on vaihdossa vähintään kerran joka pelissä, jos vaihtopelaajia riittää.',
      'Peluutuksen taulukko: turnauksessa voit valita yhden pelin kerrallaan. Silloin sarakkeet ovat leveät ja jaksojen ajat näkyvät kokonaan, ja mukana on pelin ja koko päivän kenttäaika.',
      'Laita näkyy yhden pelin taulukossa (V = vasen, K = keski, O = oikea). Napauttamalla ruutua voit siirtää pelaajan toiselle laidalle; valinta näkyy myös kentällä, Pelipäivä-kortissa, tulosteessa ja taktiikkataululla.',
      'Pelien pikakirjauksessa voi kirjata tarkat pelatut minuutit. Jos oma lapsi on peluutuksessa, minuutit saa täytettyä peluutuksen tai pelikellon mukaan yhdellä napautuksella.',
    ],
  },
  {
    version: '1.1.194',
    date: '8.12.2026',
    parannukset: [
      'Yhteysosoite vaihtui: kutsun pyytäminen, palaute ja tietosuojaseloste käyttävät nyt sovelluksen omaa sähköpostiosoitetta.',
    ],
  },
  {
    version: '1.1.193',
    date: '4.12.2026',
    parannukset: [
      'Esittelysivu puhelimella: tumma alku sovelluksen omalla vihreällä, lyhyt lause ja tunnisteet, ja esittelykuvat näkyvät heti otsikon alla.',
      'Puhelimella tosiasiat ovat pyyhkäistävä nauha, ja alareunaan tulee vierittäessä Syötä kutsukoodi- ja Pikatesti-painikkeet.',
    ],
  },
  {
    version: '1.1.192',
    date: '4.12.2026',
    uutta: [
      'Esittelysivulla on Asennus-osio: ohjeet iPhonelle, Androidille ja PC:lle. Tämä laite on merkitty.',
    ],
    parannukset: [
      'iPhonella tervetulosivu neuvoo asentamaan sovelluksen ensin Koti-valikkoon, koska Koti-valikon sovellus ei näe Safariin syötettyjä tietoja.',
      'Aloituksen ja asetusten asennusohjeessa on tämän laitteen askeleet ja Asenna sovellus -painike, kun selain tarjoaa asennusta. Ohjeessa on uusi kohta Miten sovellus asennetaan?',
    ],
  },
  {
    version: '1.1.191',
    date: '4.12.2026',
    parannukset: [
      'Esittelysivu: alku ja lyhyet tosiasiat mahtuvat yhteen näkymään myös läppärillä ja skaalatulla näytöllä, ja sovelluksen nimi mahtuu yläpalkkiin kaikilla leveyksillä.',
    ],
  },
  {
    version: '1.1.190',
    date: '4.12.2026',
    parannukset: [
      'Esittelysivu: otsikon alla kerrotaan, mihin suosituksiin sovellus vertaa ja kuka ne on julkaissut, ja linkki vie UKK-instituutin oppaaseen.',
      'Esittelysivu: tekijän tarina siitä, miksi sovellus tehtiin. Pikatestin iso painike poistui alusta, ja kutsukoodin voi syöttää yläpalkissa.',
    ],
  },
  {
    version: '1.1.189',
    date: '4.12.2026',
    parannukset: [
      'Sovellus ladataan nyt Cloudflaren välityksellä. Tekijä näkee vain koostetut kävijämäärät; sovelluksessa ei edelleenkään ole analytiikkaa, mainoksia tai evästeitä. Tietosuojaseloste päivitetty.',
    ],
  },
  {
    version: '1.1.188',
    date: '3.12.2026',
    uutta: [
      'Anna palautetta: Ohjeen alussa (ja PC:n komentovalikossa) avautuu sähköposti valmiilla pohjalla. Kerro, mikä toimii, mikä ei ja mitä toivoisit.',
    ],
  },
  {
    version: '1.1.187',
    date: '3.12.2026',
    korjaukset: [
      'iPhone: aloitussivun Tuo tiedosto -painike avaa taas tiedostonvalinnan, joten varmuuskopion voi palauttaa heti kutsukoodin jälkeen.',
    ],
  },
  {
    version: '1.1.186',
    date: '3.12.2026',
    parannukset: [
      'Sovelluksella on oma osoite: liikkumisenseuranta.fi. Vanha osoite ohjaa uuteen. Tiedot siirtyvät uuteen osoitteeseen varmuuskopiolla tai yhdistämällä sama synkronointikansio.',
    ],
  },
  {
    version: '1.1.185',
    date: '3.12.2026',
    parannukset: [
      'Otteluennakon ja tuloksen jakokuvissa kellonajat ovat samassa muodossa kuin muualla sovelluksessa (esim. 9.45).',
      'Esittelysivun kuvat ja asennuskuvat päivitetty vastaamaan nykyistä sovellusta. Esittelysivulla mainitaan myös Toista joka viikko ja peluutuksen lukitut paikat.',
    ],
  },
  {
    version: '1.1.184',
    date: '3.12.2026',
    korjaukset: [
      'Taktiikkataulun vaihtopenkin rivi vierii puhelimella sivuttain pyyhkäisemällä myös pelaajan nimen päältä. Ylöspäin veto tai napautus vie pelaajan kentälle kuten ennenkin.',
    ],
  },
  {
    version: '1.1.183',
    date: '3.12.2026',
    parannukset: [
      'Puhelin vaakatasossa: yläpalkki vierii pois näkyvistä ja alavalikko on matalampi, joten sisällölle jää selvästi enemmän tilaa. Taktiikkataulun työkalut mahtuvat yhdelle riville, ja kenttä on isompi.',
      'Viikkoraportin kellonajat ovat samassa muodossa kuin muualla (esim. 17.30).',
      'Jaksoraportti kertoo, mitä treenien tunnit sisältävät (verryttely, omatoimiset), joten eri taulukoiden luvut eivät näytä ristiriitaisilta. Viimeiselle sivulle ei jää pelkkää alaviitettä.',
    ],
    korjaukset: [
      'Pelikalenterin tulosteessa pelipaikan nimi näkyy kokonaan.',
    ],
  },
  {
    version: '1.1.182',
    date: '3.12.2026',
    parannukset: [
      'Tabletilla ja kapeammalla PC-näytöllä Jalkapallon välilehtien nimet näkyvät kokonaan (Pelaajat ja Lisää kalenteriin siirtyvät tarvittaessa alle), samoin Liikuntaa viikossa -tasojen nimet.',
      'Kuukausinäkymässä merkinnät näkyvät tabletillakin kahdella rivillä, ja kuvake pysyy nimen kanssa samalla rivillä.',
      'Peluutuksen taulukossa ja taktiikkataulun otsikossa pitkä pelin nimi jakautuu kahdelle riville.',
      'Tulevat päivät, viikon tuntiarvio ja vanhemman arvion ohjeteksti ovat helpompia lukea.',
    ],
    korjaukset: [
      'Tummassa teemassa kuittaamatta-laskurit ja Taidot-taulukon K-merkki erottuvat taas: teksti pysyy tummana keltaisella pohjalla.',
    ],
  },
  {
    version: '1.1.181',
    date: '3.12.2026',
    parannukset: [
      'Viikolla suunnitellun pelin rivillä kellonaika ja kesto näkyvät nyt ensimmäisinä. Aiemmin pitkä vastustajan nimi tai paikka katkaisi ne pois näkyvistä.',
      'Jalkapallon Kalenteri- ja Tulokset-listoissa vastustaja näkyy ensin ja oma joukkue sen perässä, joten puhelimellakin näkee, ketä vastaan peli on.',
      'Kellonajat näkyvät kaikkialla samassa muodossa (esim. 9.30 ja 17.30).',
      'Joukkueen nimi näkyy riveillä lyhyesti (esim. Sininen 2017), jolloin saman seuran joukkueet erottuvat toisistaan.',
      'Koko perheen viikko: otsikon luvut kertovat, kenen ne ovat. Tänään jo päättynyt kerta merkitään Kuittaamatta kuten yläreunan laskurissa, ja pelin joukkue näkyy myös tässä ja kuukausinäkymässä.',
      'Päivät-otsikon viikkoyhteenveto mahtuu kapealla näytöllä, ja Jalkapallo-kortin maalit-otsikko jakautuu tarvittaessa kahdelle riville.',
    ],
  },
  {
    version: '1.1.180',
    date: '3.12.2026',
    parannukset: [
      'Koko perheen viikossa koko perheen merkinnät (esim. päiväkodin joulujuhla) näkyvät nyt omana rivinään lasten sarakkeiden levyisenä nimen, kellonajan ja paikan kanssa. Aiemmin kapeaan päiväsarakkeeseen mahtui vain kuvake.',
    ],
  },
  {
    version: '1.1.179',
    date: '3.12.2026',
    korjaukset: [
      'Korjattu: Koko perheen viikko ja kuukausikalenteri näyttivät jalkapallojoukkueen nimen myös muiden lajien kerroilla (esim. päiväkodin jumppatunti). Joukkue näkyy nyt vain jalkapallon kerroilla, kuten Viikko-näkymässä.',
    ],
  },
  {
    version: '1.1.178',
    date: '3.12.2026',
    parannukset: [
      'Vähemmän vahinkopainalluksia puhelimella: Pelaajat-näkymän Taidot-taulukko on lukittu, kunnes painat Muokkaa (Valmis lukitsee taas). Muokkaustilassa taulukon ympärillä on vihreä reunus.',
      'Pelaajat-näkymässä ja peluutuksessa kosketus, joka osuu vierityksen aikana tai heti sen jälkeen, ei enää paina mitään. Pyyhkäisy taulukon yli ei siis muuta taitoja eikä vaihda pelaajia.',
    ],
  },
  {
    version: '1.1.177',
    date: '3.12.2026',
    uutta: [
      'Toista joka viikko -lomakkeessa voi antaa kellonajan (esim. 13.30) ja keston. Kerran oma aika ja kesto ovat valmiina, jos ne on merkitty.',
    ],
  },
  {
    version: '1.1.176',
    date: '3.12.2026',
    parannukset: [
      'Toista joka viikko myös kuitatulle tai suoraan kirjatulle kerralle: avaa kerta viikolta (Muokkaa kertaa), niin siitä saa viikkorytmin rivin samoilla tiedoilla. Toisto alkaa aikaisintaan tänään, eikä menneitä viikkoja täytetä.',
      'Jos sama laji ja tarkenne on jo viikkorytmissä samana viikonpäivänä, painikkeen tilalla lukee On jo viikkorytmissä, joten tuplariviä ei synny.',
    ],
  },
  {
    version: '1.1.175',
    date: '3.12.2026',
    uutta: [
      'Toistuva harrastus suoraan viikkorytmiin: Suunniteltu kerta -ikkunassa on valinta Toistuu joka viikko (viikonpäivät ja valinnainen päättymispäivä). Ensimmäinen kerta on valittuna päivänä, ja seuraavat viikot tulevat viikolle itsestään. Mukana myös -profiileille tehdään oma rivi.',
      'Jo lisätyn yksittäisen kerran voi muuttaa toistuvaksi: avaa kerta viikolta ja valitse Toista joka viikko. Kerta itse pysyy ennallaan, ja toisto alkaa seuraavasta valitusta päivästä.',
    ],
  },
  {
    version: '1.1.174',
    date: '2.12.2026',
    parannukset: [
      'Kauden kortti on taas matalampi: valmentajan rivi näkyy vain aloitusoppaan ajan. Seuraavan pelin painikkeissa on Tee peluutus, kun peluutusta ei ole vielä tehty, ja tehdyn peluutuksen Peluutus-painikkeessa on ✓.',
      'Pelaajat ilman pelipaikkaa näkyvät nyt määränä Pelaajat-painikkeessa (PC) ja Joukkueet-näkymässä; puhelimella Joukkueet-valinnassa on oranssi piste.',
    ],
    korjaukset: [
      'Lukitut paikat: valikoiden tekstit (esim. Vapaa) näkyvät kokonaan myös iPhonella.',
    ],
  },
  {
    version: '1.1.173',
    date: '2.12.2026',
    uutta: [
      'Peluutukseen Lukitut paikat: pelaajan pelipaikan voi lukita, esim. selkeä puolustaja aina puolustukseen. Lukitus koskee oletuksena kaikkia pelejä; Pelikohtaisesti-valinnalla turnauksen pelit voi säätää erikseen (eri paikka tai Vapaa yksittäisessä pelissä). Lukittu pelaaja on taulukossa lukon merkillä.',
    ],
    parannukset: [
      'Jos linjalle lukitaan useampi kuin siinä on paikkoja, he vuorottelevat, ja muodostelman ehdotus ottaa lukitukset huomioon. Jos lukitus ei toteudu (esim. pelaajat eivät riitä), siitä kerrotaan suunnitelman yläpuolella.',
    ],
  },
  {
    version: '1.1.172',
    date: '2.12.2026',
    parannukset: [
      'Joukkueet puhelimella: joukkueen nimi näkyy kokonaan (tarvittaessa kahdella rivillä), ja Pelaajat-, taulu- ja Arkistoi-painikkeet ovat nimen alla. Kortin otsikko ei enää jakaudu neljälle riville, ja vastustajakirjaston logoteksti on yhdellä rivillä.',
    ],
    korjaukset: [
      'Taktiikkataulun nimissä ei enää ole teräviä piikkejä kirjainten kulmissa (esim. N ja V).',
    ],
  },
  {
    version: '1.1.171',
    date: '2.12.2026',
    parannukset: [
      'Valmentajan rivillä lukee nyt Peluutus tehty (aiemmin Peluutus valmis): merkintä tarkoittaa, että seuraavalle pelille on laskettu ja tallennettu suunnitelma. Erillistä kuittausta ei tarvita.',
    ],
  },
  {
    version: '1.1.170',
    date: '2.12.2026',
    uutta: [
      'Valmentajalle uusi rivi kauden kortin alareunaan: vain se, mikä vaatii jotain (Tee peluutus seuraavaan peliin, pelaajat ilman pelipaikkaa), ja Pelaajat-painike. Kun peluutus on tehty, rivillä lukee Peluutus valmis. Uutta korttia ei tullut.',
      'Valmentajan aloitusopas: aloituksen ajan rivillä on Aloitus 1/3 · Jatka, joka näyttää kolme askelta (joukkue, pelaajat, ensimmäinen peluutus) suorine painikkeineen. Askeleet kuittautuvat itsestään, ja opas poistuu, kun ne on tehty.',
    ],
    parannukset: [
      'Pelipäivänä Jalkapallo-välilehdellä on kortti vähemmän: tulokset kirjataan Pelipäivä-kortin Kirjaa tulokset -painikkeesta, ja päivän peleissä näkyvät kirjatut tulokset. Viikko-näkymän pikakirjaus on ennallaan.',
    ],
  },
  {
    version: '1.1.169',
    date: '2.12.2026',
    korjaukset: [
      'Tietokoneelle asennetussa sovelluksessa Pelaajat-näkymän yläpalkki (Lisää pelaaja, Sulje) ja suurennetun aktiivisuuskartan Sulje-painike eivät enää jää ikkunan omien painikkeiden alle.',
    ],
  },
  {
    version: '1.1.168',
    date: '2.12.2026',
    parannukset: [
      'Pelaajat-näkymä puhelimella: Yleiskuva, Taidot ja Kausi -valinnat ovat omalla rivillään, eivätkä tekstit enää mene päällekkäin. Taidot-taulukon selite on taulukon alla, joten se näkyy kokonaan.',
      'Pelikello puhelimella: pelin nimi näkyy kokonaan, ja pelin tila (Valmis, Käy, Tauko) on nimen yläpuolella.',
      'Viime viikko -kortti: Jalkapallotreenit-otsikko tavuttuu kapeimmillakin puhelimilla.',
    ],
  },
  {
    version: '1.1.167',
    date: '2.12.2026',
    parannukset: [
      'Suunnitelma on selkeämpi: vaihdot ovat taulukkona (minuutti, sisään tulevat pelipaikan värimerkillä, ulos lähtevät ja paikan vaihdot), jokainen pelaaja omalla rivillään. Etusivun peliminuuteissa kenttä- ja maalivahtiaika ovat omina sarakkeinaan (esim. MV 25), eivätkä nimet ja tekstit enää jakaudu usealle riville.',
      'Jos tulostus tehdään pystysivulle, kenttä, vaihdot ja aikajana tulevat allekkain, jolloin mikään ei puristu.',
    ],
    korjaukset: [
      'Peluutuksen Suunnitelma PDF:nä tulostuu taas kokonaan: jokainen peli omalle sivulleen. Aiemmin PDF:ään tuli vain yksi sivu, ja loput jäivät pois.',
    ],
  },
  {
    version: '1.1.166',
    date: '2.12.2026',
    uutta: [
      'Uusi Pelaajat-näkymä valmentajalle: koko joukkue yhdellä silmäyksellä (numero, nimi, pelipaikat, jalka, vahvuudet, kehityskohteet, kommentti ja muistiinpanojen määrä). Pelipaikat ja jalan voi vaihtaa suoraan riviltä, ja pelaajan valinta avaa kaikki tiedot sivupaneeliin. Muutokset tallentuvat heti, ja Kumoa palauttaa edellisen. Näkymä avautuu Jalkapallo-välilehden Pelaajat-painikkeesta, Joukkueet-näkymästä, peluutuksen Kaikki pelaajat -painikkeesta ja komentovalikosta (Ctrl K).',
      'Pelaajan tiedoissa on Huomiot: sovellus ehdottaa vahvuuksista luontevaa pelipaikkaa, kertoo vahvemman jalan merkityksen laidalla ja puolustuksessa ja nostaa esiin kehityskohteen, joka on pelipaikan päätaito.',
      'Pelaajalle voi valita Käänteinen laituri: vasenjalkainen pelaa keskikentällä ja hyökkäyksessä oikealla laidalla (ja oikeajalkainen vasemmalla), josta hän kääntyy sisään laukaukseen. Kenttäkuvat, Pelipäivä-kortti ja taktiikkataulu sijoittavat hänet sinne.',
      'Kaksi uutta taitoa: vapaaksi liikkuminen (painottaa keskikenttää ja hyökkäystä) ja kommunikointi (painottaa puolustusta ja keskikenttää).',
      'Esimerkkitilassa Jalkapallo-välilehden ylimpänä on opas valmentajan työkaluihin: Pelaajat-näkymä ja Pelipäivä tänään, joka siirtää esimerkin Talviturnauksen tälle päivälle, jotta peluutusta, pelikelloa ja taulua voi kokeilla. Esimerkissä on myös menneiden pelien peluutuksia ja muistiinpanoja.',
    ],
    parannukset: [
      'Pelaajat-näkymässä on kolme näkymää: Yleiskuva, Taidot ja Kausi. Taidot-taulukossa ovat kaikki pelaajat ja taidot; napautus vaihtaa tason (perustaso → vahvuus → kehityskohde), ja alarivi näyttää joukkueen vahvuudet ja kehityskohteet taidoittain. Kausi näyttää pelipäivät, kenttä- ja maalivahtiminuutit sekä peliajan suhteessa tasaosuuteen. Suodattimella näkyvät vain yhden pelin tai turnauksen pelaajat.',
    ],
    korjaukset: [
      'Asetusten valintakytkimet (esim. Valmennan joukkuetta) näkyvät nyt selvästi myös tummassa teemassa.',
      'Taktiikkataulun ja pelikellon pelivalikon tekstit (Peli 1, Peli 2 …) näkyvät nyt selvästi myös tummassa teemassa.',
      'Peluutuksen Kausi-osio näyttää nyt saman peliajan (kenttä + maali) kuin Pelaajat-näkymän Kausi, joten maalivahtina pelannut ei näytä pelanneen vähän. Tasaus jakaa edelleen kenttäaikaa, ja maalivuorot kiertävät erikseen.',
      'Peluutuksen Kaikki pelaajat -näkymästä lisätty pelaaja tulee nyt mukaan peluutukseen samoin kuin Lisää pelaaja -painikkeesta lisätty.',
      'Pelaajat-näkymän kesken kirjoitettu nimi, numero tai kommentti tallentuu myös, kun näkymän sulkee puhelimen takaisin-eleellä suoraan kentästä.',
      'Pelaajat-näkymän Kumoa palauttaa vain kyseisen muutoksen; samalle pelaajalle sen jälkeen tehdyt muut muutokset säilyvät. Jos numero on jo toisella pelaajalla, ilmoitus kertoo sen.',
      'Taktiikkataulu siirtää käänteiseksi laituriksi merkityn pelaajan uudelle laidalle myös jo tallennetussa taulussa (piirrokset säilyvät).',
      'Esimerkin Pelipäivä tänään siirtää myös sisaruksen samana päivänä olleen pelin, joten perheen kalenterin päällekkäisyysesimerkki säilyy.',
    ],
  },
  {
    version: '1.1.165',
    date: '2.12.2026',
    uutta: [
      'Alkusivulla on uusi Valmentajalle-osio: Jalkapallo-osion alta avautuvat valmennuksen työkalut (peluutus, pelikello, taktiikkataulu, joukkue ja pelaajat) ja pelipäivän kulku.',
    ],
    parannukset: [
      'Kahden pelaajan keskikenttä (esim. muodostelmassa 1-2-1) näkyy nyt kentällä laitureina lähellä sivurajoja, kuten kolmen pelaajan linjojen laiturit.',
    ],
  },
  {
    version: '1.1.164',
    date: '2.12.2026',
    parannukset: [
      'Kentällä (peluutuksen Kenttä-näkymä, Pelipäivä-kortti, taktiikkataulu, tuloste ja jakokuva) laitapelaajat ovat nyt lähellä sivurajaa, joten kuvasta näkee heti, että laiturit hakevat palloa leveydestä. Jo tallennetussa taulussa paikat päivittyvät Palauta-painikkeesta.',
    ],
  },
  {
    version: '1.1.163',
    date: '2.12.2026',
    uutta: [
      'Peluutuksen Pelit-kohdassa voi valita jokaiselle pelille oman muodostelman. Oletuksena on Ehdotus (tai yhteinen muodostelma), ja oma valinta koskee vain sitä peliä. Kesken pelipäivän muutos laskee vain loppupäivän uudelleen.',
    ],
  },
  {
    version: '1.1.162',
    date: '2.12.2026',
    uutta: [
      'Peluutuksen keltaisessa Pelipäivä on käynnissä -huomautuksessa on Aloita päivä alusta -painike: vahvistuksen jälkeen se nollaa pelikellon ja pelatut minuutit, joten suunnitelman voi taas laskea koko päivälle (esim. jos kello käynnistyi vahingossa tai kokeeksi). Kumoa palauttaa ne.',
    ],
  },
  {
    version: '1.1.161',
    date: '2.12.2026',
    parannukset: [
      'Koko / Hyökkäys / Puolustus -valitsin on matalampi, joten kentälle jää enemmän tilaa.',
    ],
    korjaukset: [
      'Taktiikkataulu puhelimella: värin valinta ei enää käännä kenttää, koska värit avautuvat työkalupalkin yläpuolelle kentän päälle.',
    ],
  },
  {
    version: '1.1.160',
    date: '2.12.2026',
    parannukset: [
      'Taktiikkataulun painikkeet on järjestetty puhelimella selkeämmin: Koko / Hyökkäys / Puolustus on yhtenä valitsimena kentän yläpuolella, piirtotyökalut (Kynä, Syöttö, Juoksu, Kumi, Väri) nimineen yhtenä palkkina ja Kumoa, Vastustaja, Palauta ja Pyyhi omana rivinään. Väri-painike näyttää valitun värin ja avaa kolme väriä riviksi.',
    ],
  },
  {
    version: '1.1.159',
    date: '2.12.2026',
    uutta: [
      'Pelipäivä-kortissa on uusi Paikalla?-rivi ennen päivän ensimmäistä peliä: napauta pelaajaa, jos hän ei tule, niin koko päivän suunnitelma lasketaan heti uudelleen ilman häntä. Uusi napautus ottaa takaisin mukaan, ja Kumoa palauttaa edellisen. Rivillä näkyy, montako on paikalla.',
    ],
    parannukset: [
      'Kapealla puhelimella Pelipäivä-kortin Pelikello-, Peluutus- ja Taulu-painikkeet mahtuvat taas riville.',
    ],
  },
  {
    version: '1.1.158',
    date: '2.12.2026',
    uutta: [
      'Taktiikkataulun tilanteet: tallenna taulu nimellä (esim. Kulmapotku) Tilanteet-painikkeesta ja avaa se myöhemmin missä tahansa joukkueen pelissä. Tilanteet ovat joukkuekohtaisia ja siirtyvät synkronoinnissa PC:n ja puhelimen välillä. Sama nimi korvaa aiemman; poiston voi kumota.',
      'Jaa-painike tekee taulusta jakokuvan (tarina tai julkaisu, tyylit ja värit kuten peluutuksen jakokuvassa). Nimet ovat oletuksena pois.',
      'Vapaa taulu ilman peliä: Joukkueet-näkymässä valmentajan joukkueen rivillä on taulukuvake. Joukkueen pelaajat asettuvat pelimuodon tavallisimpaan muodostelmaan.',
    ],
    parannukset: [
      'Hyökkäys- ja Puolustus-näkymä näyttää nyt vain valitun pään keskellä ja koko korkeudelta (PC:llä kenttä siirtyi aiemmin ruudun laitaan).',
    ],
    korjaukset: [
      'Tummassa teemassa valitun työkalun kuvake erottuu taas selvästi.',
    ],
  },
  {
    version: '1.1.157',
    date: '2.12.2026',
    uutta: [
      'Uusi taktiikkataulu: kenttä, jolla oma kokoonpano numeroin, vastustaja ja pallo. Merkkejä siirretään vetämällä, ja kentälle piirretään kynällä, syöttönuolella tai juoksunuolella (valkoinen, keltainen, punainen). Kumi, Kumoa, Pyyhi viivat ja Palauta kokoonpano. Näkymänä koko kenttä tai hyökkäys- tai puolustuspää.',
    ],
    parannukset: [
      'Taulu aukeaa pelikellon yläpalkista yhdellä napautuksella: kello käy taustalla, piippaukset ja värinä toimivat, ja taulun yläreunassa näkyy peliaika ja aika seuraavaan vaihtoon (keltainen ennen vaihtoa, punainen vaihtohetkellä; napautus palaa kelloon). Taulu aukeaa myös peluutuksesta ja Pelipäivä-kortista.',
      'Puhelimella pystyasennossa kenttä kääntyy pystyyn (hyökkäys ylös), jolloin se täyttää ruudun. Vaihtopelaajat ovat kentän alla: vedä kentälle tai napauta; kentältä alas vedetty palaa vaihtoon.',
      'Taulu säilyy pelikohtaisesti laitteella myös pelin jälkeen.',
    ],
  },
  {
    version: '1.1.156',
    date: '2.12.2026',
    parannukset: [
      'Jakokuvassa nimet ovat oletuksena pois, ja Näytä nimet -valinta muistetaan.',
      'PDF:ssä, penkkilistassa ja jakokuvassa näkyy, milloin suunnitelmaa on viimeksi muutettu (Päivitetty pv.kk. klo hh.mm).',
    ],
    korjaukset: [
      'Jos maalivahti merkitään pois kesken pelin eikä vaihtopelaajia ole, maaliin siirtyy kenttäpelaaja (mieluiten maalivahdiksi merkitty), ja kentällä pelataan yhtä vähemmällä. Ilmoitus kertoo kuka; maalivahdin voi vaihtaa kohdasta Vaihda nyt.',
      'Keskeneräinen muistiinpano tallentuu, kun puhelimen Takaisin-ele sulkee sen.',
      'Pienet korjaukset: selaimen oma tulostus tulostaa taas penkkilistan, Pelipäivä-kortti vaihtuu keskiyöllä ja päivittyy kevyemmin, laitteen muistista siivotaan menneiden pelien kellot, ja Muutos-paneeli toimii näppäimistöllä ja ruudunlukijalla.',
    ],
  },
  {
    version: '1.1.155',
    date: '1.12.2026',
    parannukset: [
      'Peluutuksen Pelaajat-kohdassa Muokkaa pelaajia -painike on nyt pelaajien perässä Lisää pelaaja -painikkeen vieressä, joten erillistä tyhjää riviä ei ole.',
    ],
  },
  {
    version: '1.1.154',
    date: '1.12.2026',
    parannukset: [
      'Peluutuksen ja pelikellon vierityspalkit ovat PC:llä ohuet ja hillityt, ilman nuolia.',
    ],
  },
  {
    version: '1.1.153',
    date: '1.12.2026',
    uutta: [
      'Pelipäivä-kortti: valmentajan peli- tai turnauspäivänä Jalkapallo-välilehden ylimpänä näkyy käynnissä oleva tai seuraava peli, aika alkuun, aloituskokoonpano kentällä, päivän pelit ja isot Pelikello- ja Peluutus-painikkeet.',
      'Peluutuksen Tulosta-painikkeesta: koko suunnitelma PDF:nä (turnauksessa etusivu ja jokaisesta pelistä oma sivu kentän, vaihtojen ja aikajanan kanssa), penkkilista ja jakokuva pelistä joukkueen viestiryhmään. Taitoja ei näytetä.',
      'Uusi pelimuoto 4v4 (3 kenttäpelaajaa ja maalivahti).',
      'Pelikellon Muutos-painike pelin aikana: vaihda pelaaja nyt, merkitse pelaaja pois loppupäiväksi tai ota pelaaja mukaan kesken päivän. Pelattu osa pysyy, ja loppupäivä lasketaan uudelleen.',
      'Toteuma: Vaihto tehty -kuittaukset kirjataan, ja peluutus näyttää toteutuneet kenttäminuutit ja eron suunnitelmaan. Seuraavan pelin alussa loppupäivä tasataan toteuman mukaan.',
      'Kausi-osio: halutessa kenttäaikaa ja maalivahtivuoroja tasataan koko kauden aiempien pelien mukaan. Lista näyttää jokaisen kenttäajan suhteessa tasaosuuteen.',
      'Pohja: aiemman peluutuksen valinnat voi käyttää uuden pohjana.',
      'Muistiinpanot: pelin jälkeen voi kirjoittaa pelaajakohtaisia muistiinpanoja. Ne näkyvät pelaajan tiedoissa ja oman lapsen pelaajakortissa, eivät jakokuvissa eivätkä tulosteissa.',
    ],
    parannukset: [
      'Peluutuksen valinnat ovat PC:llä erillisenä korttina, jonka ympärillä on tilaa. Kortin voi pienentää «-painikkeesta kapeaksi kuvakeriviksi, jolloin taulukko ja kenttä saavat lähes koko leveyden. Kuvakkeesta (Pelaajat, Peliaika, Vaihdot, Muoto, Pelit) valinnat avautuvat suoraan oikeaan kohtaan, ja valinta muistetaan.',
      'Valinnat on jaettu osioihin, joiden otsikossa näkyy valinta lyhyesti, esim. 9/9 mukana, Ehdotus · 5 min tai Ehdotus · 2-3-1. Osiot voi avata ja sulkea, ja sovellus muistaa ne.',
      'Kenttä-näkymässä kenttä on leveällä näytöllä selvästi isompi: ohjaimet, aikajana ja seuraava vaihto ovat kentän oikealla puolella.',
    ],
    korjaukset: [
      'Varmuutta: vanha kokeiltu pelikello ei enää näytä pelipäivää käynnissä olevana, tasaus tehdään uudelleen, jos toteuma muuttuu, eikä samaan aikaan tehty muutos (esim. kuittaus ja muistiinpano) korvaa toista. Vaihtovälin muutos kesken päivän jakaa loppupäivän pelit uudelleen, eivätkä muistiinpanot katoa uudelleenlaskennassa. Peluutukset synkronoituvat oikein laitteiden välillä, ja kauden tasaus laskee vain pelatut pelit.',
    ],
  },
  {
    version: '1.1.152',
    date: '1.12.2026',
    uutta: [
      'Peluutuksessa voi katsoa ja muokata pelaajien tietoja sekä lisätä pelaajia: Pelaajat-painike Mukana-kohdassa, + Lisää pelaaja listan perässä (uusi pelaaja tulee suoraan mukaan), ja taulukossa pelaajan nimen napautus avaa hänen tietonsa.',
    ],
    parannukset: [
      'Pelikello tiivistyy puhelimella tarvittaessa itsestään, jotta kaikki tiedot ja vaihtopelaajat näkyvät nappien yläpuolella ilman vieritystä.',
    ],
  },
  {
    version: '1.1.151',
    date: '1.12.2026',
    parannukset: [
      'Pelikello mahtuu puhelimen leveyteen myös pitkillä joukkueiden nimillä, ja puhelimen tilapalkki on kellon aikana samaa tummaa sävyä. Kentällä nyt kertoo linjat kokonaan: Hyökkäys, Keskikenttä, Puolustus ja Maalivahti.',
      'Vaihdossa olevat pelaajat näkyvät selvästi omalla rivillään harmain numeroin, myös pienellä puhelimella.',
      'PC:llä peluutuksen valinnat ovat sivupalkkina vasemmassa reunassa koko korkeudelta, ja sivupalkki ja suunnitelma vierittyvät kumpikin erikseen.',
      'Kenttä-näkymän uusi ulkoasu: viimeistelty kenttä, ja pelaajien nimet ovat tummalla pohjalla, joten viivat eivät peitä niitä. Merkit mitoittuvat kentän koon mukaan, eivätkä ne mene puhelimellakaan päällekkäin. Toistopainike ja nopeus ovat yhtenäisessä rivissä, aikajanalla näkyvät jaksot ja vaihtominuutit, ja Seuraava vaihto näyttää Ulos- ja Sisään-pelaajat numeromerkein.',
    ],
    korjaukset: [
      'Peluutuksen yläpalkissa otsikko on puhelimella omalla rivillään, eivätkä Pelikello- ja Tulosta-painike enää mene sen päälle. Päättyneen pelin kortissa ei enää näy vaihtoja.',
      'Peluutus ja Pelikello eivät enää jää jumiin iPhonella: taustasivu ei vieritä niiden alla.',
    ],
  },
  {
    version: '1.1.150',
    date: '1.12.2026',
    parannukset: [
      'Pelikellon uusi ulkoasu: iso tulostaulukello ja jaksojen aikajana. Vaihdot näkyvät pareina, Ulos ⇄ Sisään uuden paikan kanssa, ja aika vaihtoon on omana isona lukunaan. Kentällä nyt näyttää kokoonpanon pelipaikan väreillä.',
      'Ohjaimet ovat yhdellä rivillä alhaalla. Vaihdon aikaan keskellä on Vaihto tehty, muuten Käynnistä tai Tauko. Yläpalkissa on kellon tila (Käy / Tauko) ja selkeä sulkemispainike, eikä se ole enää kiinni ruudun yläreunassa. PC:llä kello ja ohjaimet ovat vasemmalla ja vaihdot oikealla.',
    ],
  },
  {
    version: '1.1.149',
    date: '1.12.2026',
    parannukset: [
      'Pelikello mahtuu kokonaan yhteen ruutuun ilman vieritystä: Sisään ja Ulos ovat rinnakkain, ja koot mukautuvat näytön korkeuteen. PC:llä kello on vasemmalla ja nimet oikealla. Tummassa teemassa Käynnistä- ja Jatka-painike sekä pelaajien numerot näkyvät taas selvästi.',
    ],
  },
  {
    version: '1.1.148',
    date: '1.12.2026',
    uutta: [
      'Pelikello kentän laidalle: koko ruudun näkymä puhelimelle. Se näyttää isolla peliajan, ajan seuraavaan vaihtoon ja ketkä tulevat sisään (paikkoineen) ja ketkä menevät ulos.',
      'Puhelin värisee ja piippaa 30 sekuntia ennen vaihtoa ja vaihtohetkellä, ja muistuttaa, kunnes vaihto kuitataan napilla. Näyttö pysyy päällä, kellon voi pysäyttää, eikä myöhässä tehty vaihto siirrä seuraavia. Pelipäivänä Pelikello-painike näkyy kalenterissa ja Seuraava peli -kortissa.',
    ],
  },
  {
    version: '1.1.147',
    date: '1.12.2026',
    parannukset: [
      'Peluutuksen Kenttä-näkymässä pelaajat ovat täysvärisiä ja isompia, ja niissä on valkoinen reunus, joten numerot erottuvat selvästi. Värit: maalivahti keltainen, puolustus sininen, keskikenttä limenvihreä ja hyökkäys punainen.',
    ],
  },
  {
    version: '1.1.146',
    date: '1.12.2026',
    uutta: [
      'Pelaajan tietoihin vahvempi jalka: oikea, vasen tai molemmat.',
      'Peluutukseen Kenttä-näkymä: simulaatio näyttää pelin kulun kentällä. Pelaajat liikkuvat paikoilleen, ja vaihtohetkellä vaihtoon tulevat ja menevät korostuvat. Aikaa voi nopeuttaa (×1–×32), pysäyttää ja siirtää aikajanalta, ja alla näkyy seuraava vaihto. Vasenjalkaiset sijoittuvat linjassa vasemmalle laidalle.',
    ],
  },
  {
    version: '1.1.145',
    date: '1.12.2026',
    parannukset: [
      'Peluutuksen valintapaneeli on kapeampi ja valinnat tiiviimpiä, joten taulukolle jää enemmän tilaa. Pelin painotus valitaan nyt valikosta samaan tapaan kuin maalivahti.',
    ],
  },
  {
    version: '1.1.144',
    date: '1.12.2026',
    uutta: [
      'Pelaajille uudet erikoisvahvuudet: 1v1-hyökkääminen, pallonriisto, nopeus ja pelinluku. Peluutus käyttää niitä pelipaikkojen ehdotuksessa.',
      'Peluutukseen pelikohtainen pelikuvion painotus: Puolustus, Tasapainoinen tai Hyökkääminen. Painotus valitsee ehdotetun muodostelman ja sijoittaa linjalle siihen vahvimmat pelaajat. Pelin muodostelma näkyy taulukossa ja penkkilistassa.',
    ],
    parannukset: [
      'Kun peluutus on tehty, Peluutus-painike näkyy suoraan tulevien pelien listassa ja Seuraava peli -kortissa. Leveällä näytöllä valinnat ovat kahdessa palstassa, joten koko peluutus mahtuu yhteen ruutuun.',
    ],
  },
  {
    version: '1.1.143',
    date: '1.12.2026',
    parannukset: [
      'Peluutuksen taulukko mahtuu PC:llä yhteen näkymään ilman vaakavieritystä, ja Tulosta penkkilista- ja Sulje-painikkeet eivät enää jää ikkunan omien painikkeiden alle. Sama korjaus koskee raporttien ja tulostusten koko näytön näkymiä.',
    ],
  },
  {
    version: '1.1.142',
    date: '1.12.2026',
    uutta: [
      'Valmentajalle peluutussuunnitelma: avaa tuleva peli tai turnaus ja valitse Peluutus. Valitse mukana olevat, peliaika, vaihtoväli, muodostelma ja maalivahdit, tai käytä sovelluksen ehdotuksia perusteluineen. Kenttäaika tasataan koko turnauksen yli, eikä maalivahtiaikaa lasketa siihen.',
      'Suunnitelmaa voi muokata napauttamalla taulukon ruutua ja valitsemalla pelaajan, jonka kanssa paikka vaihdetaan. Tulosta penkkilista tekee tulostettavan sivun ilman taitotietoja.',
    ],
  },
  {
    version: '1.1.141',
    date: '1.12.2026',
    uutta: [
      'Uusi valinta valmentajalle: profiilin asetus "Valmennan joukkuetta" (oletuksena pois). Kun se on päällä, joukkueille voi kirjata pelaajat: pelinumero, pelipaikat ja taidot (kehityskohde, perustaso tai vahvuus). Oma lapsi on listalla aina. Pelaajalista on ensimmäinen osa tulevaa peluutussuunnitelmaa.',
    ],
  },
  {
    version: '1.1.140',
    date: '1.12.2026',
    parannukset: [
      'Tyhjien näkymien piirrokset ovat nyt pelkkiä ohuita viivoja ilman oransseja täyttöjä, joten ne sopivat paremmin muuhun ilmeeseen myös tummassa tilassa.',
    ],
  },
  {
    version: '1.1.139',
    date: '1.12.2026',
    parannukset: [
      'Jos profiilille ei ole valittu jalkapalloa, omatoiminen jalkapallo näkyy nimellä "Jalkapallo" (⚽). Laji on sama, joten kerrat säilyvät, ja jos jalkapallo otetaan myöhemmin käyttöön, ne lasketaan omatoimisina jalkapallotreeneinä.',
    ],
  },
  {
    version: '1.1.138',
    date: '1.12.2026',
    parannukset: [
      'Ulkoasun Näkymä-valinta (Kattava / Yksinkertainen) on poistettu: Viikko-sivun kortit valitaan Muokkaa näkymää -painikkeesta. Jos yksinkertainen näkymä oli käytössä, Viikko-sivulla näkyvät edelleen samat kortit (viikon tilanne ja päivät).',
    ],
  },
  {
    version: '1.1.137',
    date: '1.12.2026',
    parannukset: [
      'Synkronointi varoittaa, jos toisen laitteen kello on yli 10 minuuttia edellä. Synkronoinnin jälkeen tehty muokkaus voittaa aina aiemman version, vaikka laitteiden kellot eroaisivat.',
    ],
  },
  {
    version: '1.1.136',
    date: '1.12.2026',
    parannukset: [
      'Jalkapallon Treenit sisältää taas kaikki jalkapallotreenit, myös omatoimisen jalkapallon, kaikissa näkymissä ja valmentajan koosteessa. Mukana lasketaan kaikista kalenterin jalkapallokerroista. Omatoimisten määrä näkyy erittelynä.',
    ],
  },
  {
    version: '1.1.135',
    date: '1.12.2026',
    parannukset: [
      'Jalkapallon treenimäärä lasketaan kaikkialla samoin: Treenit ja Mukana sisältävät vain seuran treenit ja pelit. Omatoiminen jalkapallo näkyy pelaajakortissa, jalkapallon tilastoissa ja kausiraportissa omana lukunaan.',
    ],
  },
  {
    version: '1.1.134',
    date: '1.12.2026',
    parannukset: [
      'Varmuuskopion tuonti on turvallisempi: nykyiset tiedot tallennetaan ensin varmuuskopioksi omalla napautuksella, ja tuonti tehdään vasta, kun tallennus onnistuu. Jos tallennuksen perii, mitään ei tuoda.',
    ],
  },
  {
    version: '1.1.133',
    date: '1.12.2026',
    uutta: [
      'Pelaajakorttiin avattava Harjoitusmuodot-osio: kauden treenien sisältö (1v1, pienpelit, syöttely ym.) treenimäärinä ja osuuksina.',
    ],
  },
  {
    version: '1.1.132',
    date: '1.12.2026',
    parannukset: [
      'Esittelysivun kuvat päivitetty sovelluksen nykyisestä ulkoasusta.',
      'Esittelysivun pikatesti on nyt vaalea kuten sivun muut osiot; iltamaisema poistettu.',
    ],
  },
  {
    version: '1.1.131',
    date: '1.12.2026',
    parannukset: [
      'Uudet kuvat tyhjiin näkymiin: oikeita esineitä jalkapallo-arjesta (pallo maalissa, nappulakengät, kartiot, kääntötaulu ym.) ohuella viivalla ilman koristeita.',
    ],
  },
  {
    version: '1.1.130',
    date: '1.12.2026',
    parannukset: [
      'Jakokuvat ja -videot puhelimella: video mahtuu kokonaan näkyviin, kun alareunassa on vain pääpainike; tempo ja pituus ovat esikatselun alla.',
      'Esikatselun napautus näyttää kuvan tai videon koko näytöllä.',
      'Pienellä puhelimella esikatselu pienenee niin, että se ja painike mahtuvat ruudulle.',
    ],
  },
  {
    version: '1.1.129',
    date: '1.12.2026',
    uutta: [
      'Pelaajakortin voi jakaa kuvana (Jaa kuvana): tarina tai julkaisu, samat tyylit ja värit kuin tuloskuvassa. Lapsen kuva ja nimi näkyvät vain, kun ne valitaan.',
    ],
  },
  {
    version: '1.1.128',
    date: '1.12.2026',
    uutta: [
      'Pelaajakortti Jalkapallo-sivun Tulokset-näkymän alussa: kuva, nimi, pelinumero, seura ja joukkue, pelipaikat sekä kauden pelit, maalit, V–T–H, peliaika, treenit ja osallistuminen. Pelinumero lisätään napauttamalla korttia.',
    ],
  },
  {
    version: '1.1.127',
    date: '29.11.2026',
    parannukset: [
      'Harjoituspelien tuloksissa näkyy V, T tai H kuten muissa peleissä.',
    ],
    korjaukset: [
      'Puhelimella turnauksen ja harjoituspelin otsikko ei enää mene painikkeiden alle: painikkeet siirtyvät tarvittaessa otsikon alle.',
    ],
  },
  {
    version: '1.1.126',
    date: '28.11.2026',
    parannukset: [
      'Pikakirjauksen Valmis siirtyy synkronoinnissa: yhdellä laitteella valmiiksi merkitty kortti piiloutuu myös muilla.',
    ],
  },
  {
    version: '1.1.125',
    date: '28.11.2026',
    parannukset: [
      'Usean pelin harjoituspelin tuloskuvan otsikon (oletuksena Pelitälli) voi vaihtaa: kenttä Otsikko kuvaan jakoikkunassa. Otsikko tallentuu pelille.',
    ],
  },
  {
    version: '1.1.124',
    date: '28.11.2026',
    korjaukset: [
      'Jalkapallon kausikortin Viimeiset-merkit pysyvät PC:llä laatikon sisällä: kapeassa laatikossa näkyy kolme viimeisintä peliä, leveämmässä viisi.',
    ],
  },
  {
    version: '1.1.123',
    date: '28.11.2026',
    uutta: [
      'Harjoituspeliin voi kirjata tarkat pelatut minuutit, kun Ei pelannut / Osan / Koko pelin ei osu: kenttä "tai tarkat pelatut minuutit" pikakirjauksessa ja kerran lisätiedoissa.',
    ],
  },
  {
    version: '1.1.122',
    date: '28.11.2026',
    uutta: [
      'Harjoituspelin voi ottaa mukaan tilastoihin: valinta Mukaan tilastoihin tuo sen pelit pelien määrään, V–T–H-tilastoon, maaleihin ja peliaikaan. Ilman valintaa harjoituspeli näkyy kuten ennenkin omana listanaan.',
      'Harjoituspeleihin kirjataan myös peliaika (Pelasiko: koko pelin, osan tai ei pelannut).',
      'Harjoituspeleille tuloskuvat: yksittäisestä pelistä kuten ottelusta, usean pelin tällistä kuva kaikista peleistä.',
    ],
  },
  {
    version: '1.1.121',
    date: '28.11.2026',
    uutta: [
      'Toistuva Muu merkintä: esimerkiksi pianotunti joka tiistai klo 18.30. Valitse Toistuu joka viikko tai joka toinen viikko ja viimeinen kerta (oletuksena kevään tai syksyn loppu).',
      'Toistuvan merkinnän kerran voi muuttaa yksin tai yhdessä tulevien kanssa, ja poistaa vain sen, sen ja tulevat tai koko sarjan.',
    ],
  },
  {
    version: '1.1.120',
    date: '28.11.2026',
    uutta: [
      'Muuta tätä suunnitelmaa: keston ja kellonajan lisäksi voi muuttaa tarkenteen (esim. Talenttitreeni) vain tälle kerralle.',
      'Pelipäivän pikakirjauksessa on Valmis-painike, joka piilottaa kortin siltä päivältä (myös harjoituspelissä). Yksittäisen pelin kortti piiloutuu itsestään, kun tulos on kirjattu.',
    ],
    parannukset: [
      'Jalkapallo: tulevien pelien listassa (+ 3 tulevaa ja PC:n Tulevat-sarake) on Tiedot-painike, jos pelille on lisätty linkki.',
    ],
  },
  {
    version: '1.1.119',
    date: '27.11.2026',
    uutta: [
      'Alkusivun yläpalkissa on vaalean ja tumman teeman vaihto (kuu / aurinko). Valinta säilyy myös sovelluksessa.',
    ],
  },
  {
    version: '1.1.118',
    date: '27.11.2026',
    parannukset: [
      'Alkusivun kuva uuden kerran kirjauksesta päivitetty: siinä näkyy Muu merkintä -kortti ikkunan alussa.',
    ],
  },
  {
    version: '1.1.117',
    date: '27.11.2026',
    parannukset: [
      'Muu merkintä (esim. hammaslääkäri tai kyläily) on nyt selvä kortti lisäysikkunan alussa Käynnistä kello -kortin vieressä, ja tulevan päivän Suunniteltu kerta -ikkunassa heti alussa. Aiemmin se oli pieni linkki ikkunan lopussa.',
    ],
  },
  {
    version: '1.1.116',
    date: '27.11.2026',
    parannukset: [
      'Alkusivu päivitetty: uudet kuvat sovelluksen nykyisestä ulkoasusta (myös Jalkapallon kausikortti PC:llä ja puhelimella) ja tekstit uusiin ominaisuuksiin, kuten seuraavan pelin laskuri, sekuntikello, Jaa valmentajalle, loukkaantumisjakso, fontit ja koko perheen päällekkäiset menot.',
      'Sovelluksen asennusikkunan esikatselukuvat päivitetty.',
    ],
  },
  {
    version: '1.1.115',
    date: '27.11.2026',
    parannukset: [
      'Kiinnittyneen välilehtipalkin alakulmat on pyöristetty.',
    ],
    korjaukset: [
      'Korjaus: asennetussa PC-sovelluksessa Jalkapallon välilehdet jäivät vieritettäessä osin ikkunan yläpalkin alle. Nyt ne kiinnittyvät yläpalkin alapuolelle.',
    ],
  },
  {
    version: '1.1.114',
    date: '27.11.2026',
    parannukset: [
      'Jalkapallon näkymien välilehdet (Päiväkirja, Kalenteri, Tulokset, Joukkueet) erottuvat PC:llä paremmin: ne ovat heti kausikortin alla, niissä on kuvakkeet ja määrät, valittu välilehti on korostettu ja palkki pysyy näkyvissä vieritettäessä.',
      'Lisää kalenteriin on PC:llä painike välilehtien rivillä (aiemmin oma kortti), ja se avaa samat valinnat kuin puhelimella.',
    ],
  },
  {
    version: '1.1.113',
    date: '27.11.2026',
    parannukset: [
      'Kausikortin Seuraava peli -laskuri kasvaa nyt laatikon leveyden mukaan ja täyttää tyhjän tilan kaikilla PC-näytöillä ja näytön skaalauksilla.',
      'Kapeammalla PC-näytöllä Tiedot- ja Ennakko-painikkeet ovat pelin nimen vieressä ja laskuri koko leveydeltä sen alla, sekunnit mukana.',
    ],
  },
  {
    version: '1.1.112',
    date: '27.11.2026',
    parannukset: [
      'Jalkapallon Päiväkirja on taas koko leveydellä, ja kerran tiedot aukeavat PC:llä oikeasta reunasta kuten muutkin muokkausikkunat.',
      'Kausikortin Seuraava peli: leveällä näytöllä isompi otsikko, aika ja paikka sekä selvästi isompi laskuri.',
      'Seuraava peli -kohdan Tiedot-painike avaa pelille lisätyn linkin (esim. turnaussivun), ja se näkyy vain, kun linkki on lisätty. Pelin muokkaus avautuu edelleen pelin nimestä.',
    ],
  },
  {
    version: '1.1.111',
    date: '27.11.2026',
    uutta: [
      'Seuraava peli -kohdassa on Tiedot- ja Ennakko-painikkeet: tiedot avautuvat muokattaviksi ja ennakon voi jakaa kuvana tai videona suoraan kortista.',
    ],
    parannukset: [
      'Kausikortin luvut ovat PC:llä isompia ja keskellä ruutujaan.',
    ],
  },
  {
    version: '1.1.110',
    date: '27.11.2026',
    parannukset: [
      'Kausikortin laskuri on leveällä näytöllä isompi ja pelin tietojen vieressä, joten tyhjä tila täyttyy. Tulevat-sarakkeessa näkyy nyt kolme peliä (puhelimella "+ 3 tulevaa").',
    ],
  },
  {
    version: '1.1.109',
    date: '27.11.2026',
    uutta: [
      'Oman pelaajan maalit saa piiloon ja takaisin napauttamalla niiden ruutua (valinta muistetaan laitteella).',
    ],
    parannukset: [
      'Jalkapallo-välilehden kausikortti uudistui: seuraava peli juoksevalla laskurilla (vastustaja, aika, koti tai vieras ja paikka), kaksi seuraavaa tulevaa peliä sekä kauden luvut ja viimeisten pelien tulokset. PC:llä kaikki on yhdellä rivillä, ja kortti on aiempaa matalampi.',
      'Pelin alettua laskurin tilalla lukee Peli käynnissä, ja pelin päätyttyä Kirjaa tulos -painike. Pelin napautus avaa sen tiedot, ja ilman tulevia pelejä kortissa on Lisää peli -painike.',
    ],
  },
  {
    version: '1.1.108',
    date: '27.11.2026',
    parannukset: [
      'Koko perheen viikossa sivulla näkyy nyt vain perheen taulukko. Valitun profiilin viikkokortit (yhteenveto, kaaviot, liikuntatunnit ja edellinen viikko) palaavat, kun Koko perhe -valinnan ottaa pois.',
    ],
  },
  {
    version: '1.1.107',
    date: '27.11.2026',
    parannukset: [
      'Koko perheen viikko on PC:llä koko sivun levyinen viikon korttien yläpuolella, jolloin sarakkeille on tilaa; valinnan jälkeen se vieritetään näkyviin.',
      'Perhenäkymien profiilimäärä: Koko perheen viikossa enintään 4 ja kalentereissa (Viikko ja Jalkapallo) enintään 6 profiilia kerrallaan. Jos profiileja on enemmän, Näytä-rivistä valitaan näytettävät; valittu profiili on aina mukana, ja valinta muistetaan laitteella.',
      'Profiilin värin valinnassa toisen profiilin käyttämä väri on merkitty, ja samasta väristä huomautetaan, koska perhenäkymissä profiilit erottuvat väreistä.',
    ],
  },
  {
    version: '1.1.106',
    date: '27.11.2026',
    korjaukset: [
      'Koko perheen viikko: päällekkäisten menojen päivä näkyy tummassa teemassa tummana keltaisena, ja sen tekstit erottuvat. Aiemmin rivin tausta jäi vaaleaksi ja teksti hukkui siihen.',
    ],
  },
  {
    version: '1.1.105',
    date: '27.11.2026',
    uutta: [
      'Koko perheen viikko PC:llä: Viikko-näkymän Päivät-kortin Koko perhe -valinta näyttää kaikkien profiilien viikon rinnakkain, päivät riveinä ja lapset sarakkeina. Sarakkeen otsikossa näkyy, monenako päivänä kertoja on kirjattu.',
      'Päivät, joilla eri lasten menot osuvat samaan aikaan, korostetaan keltaisella, ja rivin alla lukee kenen menot ja mihin aikaan. Valitun profiilin rivistä avautuu kerta kuten ennen; toisen profiilin rivi vaihtaa profiilin.',
    ],
  },
  {
    version: '1.1.104',
    date: '27.11.2026',
    parannukset: [
      'Jalkapallon Päiväkirja kahtena paneelina leveällä näytöllä (esimerkiksi pienennetty sivupalkki): lista vasemmalla ja valitun kerran lisätiedot oikealla sivun sisällä. Kertaa voi vaihtaa suoraan listasta, valittu kerta on korostettu, ja tiedot jäävät auki tallennuksen jälkeen. Kapeammalla näytöllä tiedot aukeavat ikkunaan kuten ennen.',
    ],
  },
  {
    version: '1.1.103',
    date: '27.11.2026',
    parannukset: [
      'PC:llä muokkausikkunat aukeavat ruudun oikeaan reunaan koko korkeudelta keskelle aukeamisen sijaan, ja näkymä (esimerkiksi kalenteri) jää vasemmalle näkyviin kevyemmän varjon alle. Puhelimella ikkunat toimivat ennallaan.',
    ],
  },
  {
    version: '1.1.102',
    date: '27.11.2026',
    parannukset: [
      'Kuukausikalentereissa (Viikko ja Jalkapallo) tapahtumien nimet näkyvät PC:llä kahdella rivillä katkaisun sijaan, ja yhdessä ruudussa näkyy neljä tapahtumaa kolmen sijaan.',
      'Jalkapallon kuukausikalenterissa Odottaa tulosta ja Viimeksi väliin jääneet näkyvät leveällä näytöllä kalenterin vieressä valitun päivän alla, joten niitä ei tarvitse vierittää esiin.',
    ],
  },
  {
    version: '1.1.101',
    date: '27.11.2026',
    parannukset: [
      'Jalkapallon kalenterissa päivän lisäyspainikkeet (Peli, Harjoituspeli, Turnaus, Muu merkintä) ovat tasakokoisia ja asettuvat siististi kahteen sarakkeeseen puhelimella ja kalenterin vieressä.',
    ],
  },
  {
    version: '1.1.100',
    date: '27.11.2026',
    parannukset: [
      'Kuukausikalentereissa Koko perhe -tilassa toisen perheenjäsenen nimen vieressä ei enää ole rivittyvää muokkausvihjettä. Vihje näkyy kerran päivän listan alla.',
    ],
  },
  {
    version: '1.1.99',
    date: '27.11.2026',
    parannukset: [
      'Kun PC:n sivupalkki on pienennetty (tai näyttö on iso), sisältö käyttää vapautuvan tilan: Viikko-näkymän ja Jalkapallon kuukausikalenterissa valittu päivä näkyy kalenterin vieressä, viikon päiväkortit ovat kahdessa sarakkeessa ja Analyysin kortit kolmessa palstassa.',
    ],
  },
  {
    version: '1.1.98',
    date: '27.11.2026',
    uutta: [
      'PC:n sivupalkin voi pienentää pelkiksi kuvakkeiksi yläreunan nuolesta tai pikanäppäimellä Ctrl+B. Pienennettynä näkyvät välilehdet, kuittaamattomien kertojen määrä, profiilien kuvat sekä haku, ohje ja teema; nimi näkyy, kun hiiren vie kuvakkeen päälle. Sisältö saa noin 200 px lisää leveyttä. Valinta muistetaan laitteella.',
    ],
  },
  {
    version: '1.1.97',
    date: '27.11.2026',
    parannukset: [
      'Jalkapallotreenin pikakuittauksen jälkeen aukeavassa lisätietoikkunassa näkyy nyt teho, jolla kerta kuitattiin, ja sen voi vaihtaa, jos treeni poikkesi tavallisesta.',
      'Kuittausilmoitus kertoo tehon (esim. "Kuitattu: Ke 25.11. 75 min · teho: enimmäkseen reipasta").',
    ],
  },
  {
    version: '1.1.96',
    date: '27.11.2026',
    parannukset: [
      'Viikko / Kuukausi -valinta on nyt otsikkorivillä (PC:llä otsikon oikealla puolella, puhelimella heti otsikon alla), joten sivun yläosaan ei jää tyhjää riviä. Valinta pysyy edelleen samassa kohdassa molemmissa näkymissä.',
    ],
  },
  {
    version: '1.1.95',
    date: '27.11.2026',
    parannukset: [
      'Viikko / Kuukausi -valinta on nyt omalla rivillään Viikko-näkymän ylimpänä, otsikon alla. Se pysyy samassa kohdassa, kun vaihdat viikon ja kuukauden välillä, myös puhelimella.',
    ],
  },
  {
    version: '1.1.94',
    date: '27.11.2026',
    parannukset: [
      'Koko perhe -valinta on nyt yhteinen Viikko-näkymän kuukausikalenterille ja Jalkapallo-välilehden kalenterille: kun se on päällä toisessa, se on päällä myös toisessa, ja nimet väreineen näkyvät kalenterin alla.',
      'Kuukausikalenterin alla näkyvät kuukauden lajit kuvakkeineen.',
    ],
  },
  {
    version: '1.1.93',
    date: '27.11.2026',
    parannukset: [
      'Kuukausikalenterin Koko perhe -tilassa muiden profiilien rivit näyttävät nyt samat tiedot kuin Jalkapallo-välilehden kalenterissa: kellonaika, kesto, joukkue, paikka, muistiinpanot sekä tila (kirjattu, ei tehty, kuittaamatta).',
    ],
  },
  {
    version: '1.1.92',
    date: '27.11.2026',
    uutta: [
      'Kuukausikalenterissa on valinta Koko perhe, kun profiileja on useampi. Silloin kaikkien rivit näkyvät samassa kalenterissa profiilin värillä, ja valitun päivän alla näkyvät muiden profiilien kerrat ja merkinnät. Niitä muokataan omassa profiilissaan.',
    ],
  },
  {
    version: '1.1.91',
    date: '27.11.2026',
    uutta: [
      'Viikko-näkymässä on uusi valinta Viikko / Kuukausi. Kuukausikalenterissa näkyvät kaikki lajit: kirjatut kerrat, viikkorytmin ja suunnitellut kerrat, pelit ja kalenterimerkinnät. Päivää napauttamalla saat sen kortin, josta voi kuitata, lisätä ja muokata kuten viikolla. Viikkonumero tai Avaa viikko vie päivän viikolle.',
    ],
  },
  {
    version: '1.1.90',
    date: '27.11.2026',
    uutta: [
      'Kalenterimerkintään voi lisätä paikan ja muistiinpanot (esim. mitä pitää muistaa ottaa mukaan). Ne näkyvät päivän kortissa ja kuukausikalenterissa, ja kalenteriviennissä paikka ja muistiinpanot siirtyvät tapahtuman tietoihin.',
    ],
    parannukset: [
      'Merkinnän alkamis- ja päättymisaika ovat lomakkeella vierekkäin.',
    ],
  },
  {
    version: '1.1.89',
    date: '27.11.2026',
    uutta: [
      'Kalenterimerkinnät näkyvät myös Jalkapallo → Kalenteri → Kuukausi -näkymässä (valinta Merkinnät), myös koko perheen kalenterissa. Valitulle päivälle voi lisätä merkinnän, ja merkintää napauttamalla sen voi muokata.',
      'Pelikalenterin tulosteeseen ja kalenterivientiin (.ics) voi ottaa mukaan muut merkinnät valinnalla Muut merkinnät.',
    ],
  },
  {
    version: '1.1.88',
    date: '27.11.2026',
    parannukset: [
      'Turnauksen otteluohjelma järjestyy tallennettaessa kellonajan mukaan, joten pelit voi lisätä missä järjestyksessä tahansa. Rivit ilman kellonaikaa pysyvät paikallaan.',
    ],
  },
  {
    version: '1.1.87',
    date: '27.11.2026',
    uutta: [
      'Kalenterimerkinnät: viikolle voi lisätä myös muun kuin liikunnallisen tapahtuman, esim. hammaslääkärin tai kyläilyn. Valitse lisäysikkunan lopusta Muu merkintä (ei liikuntaa) ja anna nimi, päivä ja halutessa kellonaika. Merkinnän voi tehdä yhdelle profiilille tai koko perheelle, ja sitä voi muokata tai sen voi poistaa napauttamalla. Merkinnät eivät vaikuta liikuntamääriin.',
    ],
  },
  {
    version: '1.1.86',
    date: '27.11.2026',
    parannukset: [
      'Aloituksen painikkeet ovat joka vaiheessa samat: Takaisin vasemmalla, oikealla Ohita ja Seuraava (tai Tallenna ja jatka / Valmis). Takaisin vie edelliseen vaiheeseen, ja jo lisätyn profiilin tiedot ja arkiliikunnan arvot pysyvät tallessa.',
      'Viikkorytmin listan alla on selkeä "Lisää toistuva kerta" -painike, aloituksessa ja Asetuksissa.',
      'Uusi oletusnäkymä uusille laitteille ja esimerkille: Viikko-näkymässä pääpalstassa viikon tilanne ja päivät, sivupalstassa liikuntatunnit, päiväkaavio, liikuntaa viikossa ja tunnit päivittäin. Tausta Revontulet, ja uuden profiilin pääkortti on tummassa tilassa Hiili. Käytössä olevien laitteiden näkymä ei muutu.',
    ],
  },
  {
    version: '1.1.85',
    date: '27.11.2026',
    parannukset: [
      'Alkusivun yläpalkki (osiot ja Syötä kutsukoodi) pysyy näkyvissä sivua vieritettäessä.',
    ],
  },
  {
    version: '1.1.84',
    date: '27.11.2026',
    parannukset: [
      'Aloituksen tervetulosivu ja profiilivaihe mahtuvat PC:llä yhteen näkymään ilman vieritystä myös tavallisella kannettavalla.',
      'Profiilivaiheessa suositusryhmä näkyy valmiina rivinä, ja seurannan alku on oletuksena tänään. Molemmat voi muuttaa myöhemmin Asetuksissa. Puhelimen aloitus on ennallaan.',
    ],
  },
  {
    version: '1.1.83',
    date: '27.11.2026',
    korjaukset: [
      'Korjaus puhelimelle: tulokset (esim. 1–0–0 ja 4–2) eivät enää katkea kahdelle riville ajatusviivan kohdalta. Joukkueen otsikossa pelimäärä ja tulos siirtyvät tarvittaessa yhdessä seuraavalle riville.',
    ],
  },
  {
    version: '1.1.82',
    date: '27.11.2026',
    parannukset: [
      'Kerran punainen rasti (ja pyyhkäisy vasemmalle) avaa nyt suoraan "Ei tehty" -valinnan: syy ja kommentti, ei kestovalintoja. Muut toiminnot (kuittaus tehdyksi, muutos, poisto) löytyvät linkin takaa.',
      'Tulevan pelin tai turnauksen rasti avaa myös "Ei tehty" -valinnan eikä pelin muokkausta. Pelin muokkauksen "merkitse poissaolo" avautuu samaan näkymään.',
    ],
  },
  {
    version: '1.1.81',
    date: '26.11.2026',
    uutta: [
      'Viikkorytmin tapahtumalle voi valita tehon valmiiksi: Lajin arvio, Enimmäkseen kevyttä, reipasta tai rasittavaa (Asetukset → Viikkorytmi).',
    ],
    parannukset: [
      'Kerrat kuitataan valitulla teholla, myös yhdellä painalluksella ja sekuntikellosta. Kuittaa tiedoilla -näkymässä teho on valmiina, ja sen voi vaihtaa yksittäiselle kerralle.',
      'Viikko-näkymän ennuste ja Analyysin kalenterikartta laskevat tulevat kerrat valitulla teholla. Muutos koskee tulevia kuittaamattomia kertoja; kirjatut kerrat eivät muutu.',
    ],
  },
  {
    version: '1.1.80',
    date: '26.11.2026',
    parannukset: [
      'Puhelimessa Jalkapallo → Kalenteri: Lista/Kuukausi-valinta sekä Tulosta- ja Vie kalenteriin -painikkeet ovat nyt samalla rivillä; painikkeet näkyvät kuvakkeina.',
    ],
  },
  {
    version: '1.1.79',
    date: '26.11.2026',
    parannukset: [
      'Puhelimessa Jalkapallo-välilehden valikko (Päiväkirja, Kalenteri, Tulokset, Joukkueet) on nyt heti otsikon alla, ja se pysyy ylhäällä näkyvissä vieritettäessä.',
      'Valikon painallus vie suoraan valitun näkymän alkuun. Kauden kortti ja pelipäivän pikakirjaus löytyvät vierittämällä ylös.',
    ],
  },
  {
    version: '1.1.78',
    date: '25.11.2026',
    uutta: [
      'Turnauksen pelin voi merkitä seuran sisäiseksi (oman seuran joukkuetta vastaan): Seuran sisäinen -valinta on otteluohjelman ja tulosten jokaisella pelirivillä. Se ehdotetaan valmiiksi, kun vastustajan seura on sama kuin oma seura, ja ehdotuksen voi poistaa.',
    ],
    parannukset: [
      'Sisäisen pelin peliaika ja liikunta lasketaan normaalisti, ja kommentit toimivat kuten ennenkin. Peli ei kuitenkaan kuulu tuloksiin: ei V–T–H:hon, maaleihin, kauden lukuihin eikä vastustajahistoriaan. Tulokset-listassa se näkyy harmaana merkinnällä "seuran sisäinen".',
      'Ennakko- ja tuloskuvasta sisäiset pelit jäävät oletuksena pois. Valinnalla "Seuran sisäiset pelit" ne näkyvät kuvassa merkinnällä Sisäinen, mutta eivät silloinkaan tuloskuvan yhteenvedossa.',
    ],
  },
  {
    version: '1.1.77',
    date: '25.11.2026',
    korjaukset: [
      'Korjattu: iPhonessa pyyhkäisy ruudun oikeasta reunasta ei enää tuo hetkeksi esiin äsken suljettua paneelia.',
    ],
  },
  {
    version: '1.1.76',
    date: '25.11.2026',
    parannukset: [
      'Puhelimen alapalkki on nyt lasinen: sisältö näkyy sen läpi sumennettuna, ja yläreunan valoheijastus ja ohut reuna erottavat palkin taustasta.',
      'Valittu kohta näkyy kirkkaampana lasina, ja sen kuvake ja teksti ovat teeman värillä. Tummassa tilassa lasi on tumma.',
      'Jos puhelimessa on päällä Vähennä läpinäkyvyyttä, palkki näytetään umpinaisena.',
    ],
  },
  {
    version: '1.1.75',
    date: '25.11.2026',
    parannukset: [
      'Jaa valmentajalle: yksikkö näkyy nyt joka luvussa – krt/vko (kertoja), pv/vko (päiviä) tai h/vko (tunteja).',
      'Jaa valmentajalle -painike on nyt Analyysissa myös kuukausi-, kausi- ja vuosinäkymässä.',
    ],
  },
  {
    version: '1.1.74',
    date: '25.11.2026',
    parannukset: [
      'Jaa valmentajalle: rivi Seuran treenit on nyt Jalkapallotreenit. Mukana ovat kaikki seuran treenit, myös esim. talenttitreenit.',
    ],
  },
  {
    version: '1.1.73',
    date: '25.11.2026',
    parannukset: [
      'Jaa valmentajalle: liikuntatunnit lasketaan nyt samoin kuin Viikko-näkymässä. Arkiliikunta (välitunnit, koulumatkat ym.) on mukana omana harmaana osanaan, ja sen voi jättää kuvasta pois.',
    ],
    korjaukset: [
      'Korjattu: pitkä arvo (esim. muut lajit) ei enää mene rivin otsikon päälle, vaan siirtyy otsikon alle.',
    ],
  },
  {
    version: '1.1.72',
    date: '25.11.2026',
    uutta: [
      'Uusi: Jaa valmentajalle. Kooste pelaajan koko liikunnasta yhdellä kuvalla: jalkapallo, omatoiminen harjoittelu, muut lajit ja koululiikunta viikoittain sekä liikunta tunteina viikossa, jalkapallon osuus ja lepopäivät.',
      'Valitse jakso (4 viikkoa, kausi tai oma väli) ja mitä kuvassa näytetään. Jaa kuvana puhelimen jakovalikosta tai tulosta PDF. Painike on Jalkapallo-välilehden yläosassa ja Analyysissa.',
    ],
    parannukset: [
      'Mukana myös seuran treenit ja osallistuminen, pelit ja turnaukset, rasittavat päivät ja poissaolot sekä neutraalit huomiot (esim. kolme rasittavaa päivää peräkkäin tai viikko ilman lepopäivää).',
    ],
  },
  {
    version: '1.1.71',
    date: '25.11.2026',
    parannukset: [
      'Moderni on nyt sovelluksen oletusfontti: uusi käyttäjä näkee sen heti. Jo käytössä olevilla laitteilla fontti pysyy ennallaan; sen voi vaihtaa kohdassa Asetukset → Ulkoasu → Fontti.',
    ],
  },
  {
    version: '1.1.70',
    date: '25.11.2026',
    uutta: [
      'Uusi: fonttivalinta (Asetukset → Ulkoasu → Fontti). Klassinen on entinen fontti, Sportti käyttää Brändi-kuvien kapeaa otsikkofonttia ja tekstifonttia, ja Moderni käyttää selkeää fonttia myös otsikoissa.',
    ],
    parannukset: [
      'Valinta koskee otsikoita, lukuja ja tekstiä koko sovelluksessa tällä laitteella. Jakokuvilla on omat tyylinsä.',
    ],
  },
  {
    version: '1.1.69',
    date: '25.11.2026',
    parannukset: [
      'Puhelimessa Lisää kerta (+) on nyt myös yläreunassa synkronoinnin ja ohjeen vieressä, joten kerran voi lisätä heti sovelluksen avattua vierittämättä. Painike toimii kaikilla välilehdillä ja avaa Viikko-näkymän.',
    ],
  },
  {
    version: '1.1.68',
    date: '25.11.2026',
    uutta: [
      'Sekuntikello suunnitellulle kerralle: avaa tämän päivän treeni tai muu suunniteltu kerta ja paina Käynnistä kello. Lopeta kuittaa kerran kellotetulla ajalla ja todellisella alkamisajalla.',
    ],
    parannukset: [
      'Kumoa palauttaa kerran kuittaamattomaksi ja kellon tauolle, joten aika ei katoa.',
      'Kun kirjaat lajin, jolle on tälle päivälle suunniteltu kerta, kello liitetään siihen (Tai käynnistä kello suunnitellulle kerralle).',
    ],
  },
  {
    version: '1.1.67',
    date: '25.11.2026',
    uutta: [
      'Uusi: sekuntikello. Kellota liikunnan todellinen aika: + → Käynnistä kello (laji valitaan lopuksi) tai lajin kirjauksesta Tai käynnistä kello.',
    ],
    parannukset: [
      'Käynnissä oleva kello näkyy puhelimessa yläreunassa ja PC:llä sivupalkissa. Tauko ei kerrytä aikaa. Lopeta avaa kirjauksen, jossa päivä, alkamisaika ja kesto (pyöristettynä minuutteihin) ovat valmiina.',
      'Tarkka aika säilyy: päivän kerralla näkyy esim. 48 min (kellotettu 47:32) ja kerran tiedoissa Kellotettu 47 min 32 s.',
      'Jokaisella profiililla voi olla oma kello samaan aikaan. Kello jatkaa oikein, vaikka sovelluksen sulkisi tai näyttö sammuisi.',
    ],
  },
  {
    version: '1.1.66',
    date: '24.11.2026',
    parannukset: [
      'Esimerkkitila PC:llä: merkintä ja Poistu esimerkistä -painike ovat nyt sivupalkissa, joten ne ovat aina näkyvissä. Puhelimessa ne ovat edelleen yläreunassa.',
    ],
  },
  {
    version: '1.1.65',
    date: '24.11.2026',
    korjaukset: [
      'Esimerkkitila: jos sovelluksen tai välilehden sulkee painamatta Poistu, esimerkissä muutetut ulkoasuvalinnat (esim. tumma tila tai korttien järjestys) palautetaan omiksi seuraavalla avauksella. Aiemmin ne jäivät voimaan omaan sovellukseen.',
    ],
  },
  {
    version: '1.1.64',
    date: '24.11.2026',
    parannukset: [
      'Esimerkkitila käyttää omia asetuksiasi: pääkortin teema (vaalea ja tumma tila), viikon huomioiden valinnat ja laskenta-asetukset (esim. rasittavan päivän raja) siirtyvät esimerkkiin, kun siirryt siihen.',
      'Viikko-näkymän korttien järjestys ja valinnat, väriteema, tausta ja näkymätila olivat jo ennestään samat kuin omassa sovelluksessa.',
    ],
  },
  {
    version: '1.1.63',
    date: '24.11.2026',
    parannukset: [
      'Päivittäin-kaaviossa näkyy jokaisen päivän minuutit palkin yläpuolella (aiemmin vain asteikon ylittävälle päivälle). Tulevien päivien arvio on himmeämpi.',
      'Päivätavoitteen luku on siirretty kaavion selitteeseen, ettei se peitä päivien lukuja.',
    ],
  },
  {
    version: '1.1.62',
    date: '24.11.2026',
    korjaukset: [
      'Korjattu: kun vaalean ja tumman tilan välillä vaihdettiin toisella välilehdellä, Jalkapallo-välilehden kausikortti (ja muiden taustalla olleiden välilehtien värit) jäi edellisen tilan teemaan.',
    ],
  },
  {
    version: '1.1.61',
    date: '24.11.2026',
    parannukset: [
      'Jalkapallo-välilehden Kausi tähän mennessä -kortti käyttää samaa teemaa kuin Viikko-näkymän pääkortti (myös vaalean ja tumman tilan valinnat).',
    ],
  },
  {
    version: '1.1.60',
    date: '24.11.2026',
    uutta: [
      'Viikon pääkortin teeman voi valita erikseen vaalealle ja tummalle tilalle. Kortin paletti-painike vaihtaa käytössä olevan tilan teeman; molemmat näkyvät kohdassa Asetukset → Ulkoasu.',
    ],
    parannukset: [
      'Jos tummalle tilalle ei ole valittu omaa teemaa, käytetään vaalean tilan teemaa.',
    ],
  },
  {
    version: '1.1.59',
    date: '24.11.2026',
    uutta: [
      'Viikko-näkymän pääkortille voi valita teeman: Sovelluksen väri, Ilta, Nurmi, Aamu (vaalea), Hiili tai Profiilin väri.',
    ],
    parannukset: [
      'Teeman vaihtaa kortin oikean alakulman paletti-painikkeesta tai kohdasta Asetukset → Ulkoasu. Valinta on profiilikohtainen ja siirtyy synkronoinnissa muille laitteille.',
    ],
  },
  {
    version: '1.1.58',
    date: '24.11.2026',
    parannukset: [
      'Viime viikon kooste on selkeämpi: kolme lukukorttia, joissa reipas ja rasittava liikunta suhteessa suositukseen, liikunta yhteensä ja jalkapallotreenit (määrä ja aika).',
      'Jokaisessa kortissa näkyy muutos edelliseen viikkoon, jalkapallotreeneissä sekä treenien määrä että aika. Päiväpylväät, pelien tulokset ja maalit jäivät pois koosteesta (ne löytyvät viikosta ja Jalkapallo-välilehdeltä).',
    ],
  },
  {
    version: '1.1.57',
    date: '24.11.2026',
    uutta: [
      'Poissaolon tai peruuntumisen voi merkitä paneelin alalaidasta. Pelipäivänä ja perutuissa tapahtumissa kuittauksessa näkyy tapahtuman tiivistelmä ja Muokkaa tapahtumaa -painike.',
    ],
    parannukset: [
      'Viikko-näkymästä tuleva peli, turnaus tai harjoituspeli avautuu suoraan muokattavaksi: vastustajan, paikan, ajan ja muut tiedot voi tarkistaa ja korjata samasta paneelista kuin pelikalenterissa.',
    ],
  },
  {
    version: '1.1.56',
    date: '24.11.2026',
    parannukset: [
      'Puhelimen lisäyspainike on nyt pienempi ja pyöreä, eikä siinä ole hehkuvaa varjoa.',
      'Viikko-näkymän ohjetekstit mainitsevat myös loukkaantumispäivän.',
    ],
  },
  {
    version: '1.1.55',
    date: '24.11.2026',
    uutta: [
      'Analyysin Monipuolisuus ja lajit -kortissa näkyy jalkapallon osuus kirjatusta liikunnasta tunteina ja prosentteina sekä edellisen jakson osuus. Sama luku on kauden raportissa.',
    ],
    parannukset: [
      'Kun liikunta on lähes pelkkää jalkapalloa (vähintään 80 %), kortti muistuttaa, että liikkumissuositus kannustaa liikkumaan monipuolisesti.',
    ],
  },
  {
    version: '1.1.54',
    date: '24.11.2026',
    uutta: [
      'Uusi loukkaantumisjakso: päivän valikosta Merkitse loukkaantuneeksi, alkupäivä ja arvioitu paluupäivä. Jakson päivät eivät ole mukana suositusvertailussa, ja jakson treenit ja pelit merkitään poissaoloksi automaattisesti.',
      'Viikko-näkymässä näkyy loukkaantumisen aikana arvioitu paluu. Palasi jo avaa myöhemmät treenit uudelleen, ja paluupäivää voi muuttaa.',
    ],
  },
  {
    version: '1.1.53',
    date: '24.11.2026',
    korjaukset: [
      'Korjattu PC:llä: tapahtuman paneeli saattoi jäädä avautumatta kokonaan tai näkymättömäksi tumman taustan alle, ja ruutu välähti avauksen lopussa. Avausanimaatio on tehty uudella tavalla, ja paneeli tulee näkyviin joka tilanteessa.',
    ],
  },
  {
    version: '1.1.52',
    date: '24.11.2026',
    parannukset: [
      'Alkusivun kuvat on päivitetty esimerkkitilasta, ja tekstit kertovat uusista ominaisuuksista: viikon huomiot, kuittaa tiedoilla, suosikkilajit, joukkueet ja treeniryhmät, pelipäivän pikakirjaus sekä jakokuvat ja videot.',
      'Ohjeessa uudet kohdat esimerkkitilasta, pelipäivän pikakirjauksesta, PC:n peli-ilmoituksista ja joukkueen sarjasta.',
      'Esimerkkitilassa Einolla on nyt oma futiskoulu ja pelejä, ja koko perheen kalenterissa sisarusten pelit näkyvät samana päivänä.',
    ],
  },
  {
    version: '1.1.51',
    date: '24.11.2026',
    uutta: [
      'Uusi esimerkkitila: sovellukseen voi tutustua kahden keksityn lapsen tiedoilla (koululainen jalkapalloilija ja alle kouluikäinen sisarus). Mukana viikot, viikkorytmi, joukkueet, pelit, turnaus, harjoituspeli ja analyysi.',
    ],
    parannukset: [
      'Esimerkin saa auki aloitusnäkymästä tai Asetuksista. Omat tiedot eivät muutu, ja palkin Poistu-painike palaa niihin. Esimerkki luodaan joka kerta uudelleen tämän päivän mukaan.',
    ],
  },
  {
    version: '1.1.50',
    date: '24.11.2026',
    korjaukset: [
      'Korjattu PC:llä näkynyt välähdys: kerran tai suunnitelman paneeli saattoi kadota hetkeksi heti avautumisen jälkeen ja ilmestyä uudelleen. Paneeli ja tumma tausta pysyvät nyt näkyvissä koko ajan.',
    ],
  },
  {
    version: '1.1.49',
    date: '24.11.2026',
    korjaukset: [
      'Korjattu: ruutu välähti, kun paneelista avautui suoraan toinen paneeli (esim. päivän toiminnoista Lisää kerta, suunnitelmasta kerta tai kerrasta Lisätiedot). Tumma tausta pysyy nyt yhtenäisenä paneelien vaihtuessa.',
    ],
  },
  {
    version: '1.1.48',
    date: '24.11.2026',
    parannukset: [
      'Sulavammat animaatiot: päiväkortin kerran tai suunnitelman avaus ja välilehden vaihto alkavat heti, eikä näkymä enää jähmety hetkeksi ennen liikettä (puhelimella aiemmin jopa 0,2 s).',
      'PC:llä kerran paneeli kasvaa napautetun rivin kohdalta. Viikon pääluvun laskuri ja Uusi kerta -paneelin avaus kuormittavat puhelinta aiempaa vähemmän.',
    ],
  },
  {
    version: '1.1.47',
    date: '24.11.2026',
    uutta: [
      'Harjoituspelin pikakirjaus: harjoituspelipäivänä kortti, jossa voit muuttaa pelien määrää, pelin pituutta ja lämmittelyä paikan päällä. Kesto lasketaan niistä (esim. 15 + 4 × 20 = 95 min).',
    ],
    parannukset: [
      'Jokaiselle pelille valitaan vastustaja kalenterin vastustajista (tai kirjoitetaan muu) ja kirjataan tulos ja oman pelaajan maalit. Kortti näkyy Viikko-näkymässä ja Jalkapallo-välilehden yläosassa.',
    ],
  },
  {
    version: '1.1.46',
    date: '24.11.2026',
    uutta: [
      'Ennakko- ja tulosvideoille voi valita tempon (Hidas, Normaali, Nopea) ja pituuden (Lyhyt, Normaali, Pitkä). Valinnat muistetaan.',
      'Pelipäivän pikakirjaus: myös yksittäisen pelin tuloksen, oman pelaajan maalit ja peliajan voi kirjata pelipäivänä suoraan kortista. Kortti näkyy Viikko-näkymässä ja Jalkapallo-välilehden yläosassa.',
      'PC: ilmoitus jokaisen pelin päätyttyä kalenterin mukaan, turnauksessa peli kerrallaan otteluohjelmasta. Ilmoitusta painamalla kyseisen pelin pikakirjaus avautuu suoraan.',
    ],
  },
  {
    version: '1.1.45',
    date: '24.11.2026',
    uutta: [
      'Joukkueelle voi antaa sarjan (esim. P9) kohdassa Jalkapallo → Joukkueet. Se esitäytetään uusiin peleihin ja turnauksiin ja näkyy ennakko- ja tuloskuvissa.',
      'Kun kerta jää väliin, voit kirjoittaa syystä vapaan kommentin (esim. kipeä kurkku). Kommentin voi lisätä tai muuttaa myös jälkikäteen kerran tiedoista.',
    ],
    parannukset: [
      'Tuloskuvan ja ennakon painikkeet ovat nyt selkeitä tekstipainikkeita (Tuloskuva, Ennakko), ja pelin linkki näkyy aina tekstinä "Tiedot".',
      'Brändi-tyylin kuvien ja videoiden tausta on nyt täysin musta.',
    ],
  },
  {
    version: '1.1.44',
    date: '24.11.2026',
    parannukset: [
      'Pelin peliaika päivittyy tuloksiin myös valinnalla "Osan": se lasketaan peliaika-arviosta (esim. ~42 min) ja näkyy tuloksissa ja tilastoissa.',
      'Viikon alussa pääkortti näyttää viikon suunnitelman (suunnitellut kerrat ja arvio koko viikolle) turhan "Viikko on vasta alussa" -viestin sijaan.',
    ],
    korjaukset: [
      'Treenin päättymisestä ei enää tule ilmoitusta, jos kerta on jo kuitattu. Kuitatun kerran ilmoitus myös poistuu ilmoituksista.',
    ],
  },
  {
    version: '1.1.43',
    date: '24.11.2026',
    uutta: [
      'Suosikkilajit: merkitse lajeja tähdellä kohdassa Asetukset → Liikkumismuodot ja tehoprofiilit, niin ne näkyvät lajivalinnoissa ensimmäisinä.',
      'PC:n sivupalkissa on painike, joka vaihtaa vaalean ja tumman teeman.',
      'Kaikki Viikko-näkymän kortit voi pienentää, eivätkä tekstit enää mene päällekkäin kapeassa ikkunassa.',
    ],
    parannukset: [
      'Lihaksia ja luustoa vahvistava -valinnat näkyvät nyt kaikilla lajeilla. Kun muutat valintaa, voit tallentaa sen lajin oletukseksi, esimerkiksi lihaksen esivalituksi jalkapallon treeneihin.',
    ],
  },
  {
    version: '1.1.42',
    date: '24.11.2026',
    uutta: [
      'Kuittaa tiedoilla: treenin voi kuitata tehdyksi ja kertoa samalla toteutuneen keston, tehon (lajin arvio, kevyt, reipas tai rasittava), lihas- ja luustovalinnat sekä omatoimisen verryttelyn.',
    ],
    parannukset: [
      'Lomake löytyy Käy viikko läpi -rivin kynästä ja päiväkortin suunnitelmasta. Kun painat ilmoitusta treenin päättymisestä, kyseisen treenin lomake on valmiiksi auki.',
    ],
  },
  {
    version: '1.1.41',
    date: '24.11.2026',
    parannukset: [
      'Jos synkronointi keskeytyy, viestin alla on painike Valitse kansio uudelleen. Saman pilvikansion valinta uudelleen korjaa vanhentuneen kansioyhteyden.',
    ],
  },
  {
    version: '1.1.40',
    date: '24.11.2026',
    parannukset: [
      'Synkronoinnin aikana Synkronoi-painikkeen alla näkyy, mitä synkronointi parhaillaan tekee.',
      'Jos synkronointi ei valmistu kahdessa minuutissa, se keskeytyy ja kertoo vaiheen, johon se jäi. Syy jää näkyviin painikkeen alle.',
    ],
  },
  {
    version: '1.1.39',
    date: '24.11.2026',
    parannukset: [
      'Jos pilvikansio ei vastaa, synkronointi keskeytyy noin puolessa minuutissa ja kertoo syyn, ja automaattinen synkronointi jatkaa seuraavalla kerralla.',
    ],
    korjaukset: [
      'Korjattu: PC:n synkronointi saattoi jäädä pyörimään loputtomiin, jos pilvikansiossa (OneDrive tai Google Drive) oli lataamattomia tiedostoja. Synkronointi avaa nyt vain omat tiedostonsa.',
    ],
  },
  {
    version: '1.1.38',
    date: '24.11.2026',
    uutta: [
      'Viikon huomiot voi kytkeä pois profiilikohtaisesti (Asetukset → Profiilit → Muokkaa): liikkumissuosituksen ja urheilun kuormituksen huomiot erikseen.',
    ],
    parannukset: [
      'Kolmatta viikkoa peräkkäin toistuva huomio näytetään lyhyesti uusien jälkeen, ja tarkemmat tiedot saa auki kohdasta Näytä tarkemmin.',
    ],
  },
  {
    version: '1.1.37',
    date: '24.11.2026',
    uutta: [
      'Viikon huomiot kertovat lapsilla myös ohjatun urheilun kuormituksesta: ei yhtään vapaapäivää, viikkotunnit yli ikävuosien tai nopea kasvu edellisiin viikkoihin.',
      'Kauden koosteessa uusi kortti Tauot ja vaihtelu: päälajin osuus ja pisin tauko lajista.',
    ],
    parannukset: [
      'Kuormitushuomiot perustuvat kansainväliseen tutkimustietoon (AAP ja Jayanthi ym. 2015), ja ne on merkitty sanalla Tutkimus. Lähde ja laskutapa kohdassa Miksi?.',
    ],
  },
  {
    version: '1.1.36',
    date: '24.11.2026',
    uutta: [
      'Uusi Viikon huomiot: päättyneeltä viikolta lyhyet havainnot liikkumissuositusta vasten (esim. rasittavat päivät tai päivittäinen tunti) ja ehdotus viikkorytmin vapaista päivistä.',
    ],
    parannukset: [
      'Jokaisessa huomiossa on lähde ja laskutapa kohdassa Miksi?. Hyvästä viikosta sanotaan vain, että se oli hyvä.',
      'Kaksi tärkeintä huomiota näkyy viime viikon koosteessa Viikko-näkymässä, kaikki Analyysin Huomiot-kortissa.',
    ],
  },
  {
    version: '1.1.35',
    date: '19.11.2026',
    parannukset: [
      'Asetusten Viikkorytmi-listassa näkyy treenin joukkue tai ryhmä, ja puuttuvasta valinnasta tulee muistutus.',
      'Viikkorytmin riveillä merkintä, jos rivi on päättynyt tai alkaa myöhemmin.',
    ],
  },
  {
    version: '1.1.34',
    date: '19.11.2026',
    parannukset: [
      'Viikko-näkymän peleissä ja turnauksissa näkyy nyt oma joukkue, sekä menneissä että tulevissa.',
      'Viikkorytmin treeni, jolle ei ole valittu joukkuetta, saa sen aiemmista treeneistä: jos riviltä kuitatut tai samalla tarkenteella merkityt treenit ovat kaikki samaa joukkuetta tai ryhmää, tulevat treenit merkitään sille.',
      'Paneelit avautuvat sulavammin: liike ja taustan himmennys alkavat alusta eivätkä enää nyki.',
    ],
  },
  {
    version: '1.1.33',
    date: '19.11.2026',
    parannukset: [
      'Treenin joukkue näkyy nyt myös, kun joukkueita on vain yksi: Viikko-näkymässä, Tulevat kerrat- ja Viimeisimmät kirjaukset -korteissa sekä kalenterissa, myös tuleville päiville.',
      'Kun lisäät toisen joukkueen tai treeniryhmän, aiemmat viikkorytmin treenit pysyvät ensimmäisellä joukkueella eivätkä jää ilman joukkuetta.',
    ],
  },
  {
    version: '1.1.32',
    date: '19.11.2026',
    parannukset: [
      'Viikko-näkymän treenissä näkyy nyt joukkueen koko nimi omalla rivillään (aiemmin esim. pelkkä ikäluokka "2018").',
    ],
  },
  {
    version: '1.1.31',
    date: '19.11.2026',
    parannukset: [
      'Joukkueittain-kortin nimi on nyt Treeni- ja pelihistoria. Se on Omat joukkueet ja ryhmät -kortin alla ja oletuksena suljettu, ja se näkyy myös, kun joukkueita on vain yksi.',
    ],
    korjaukset: [
      'Korjattu: omatoimiset jalkapalloharjoitukset näkyivät historiassa seuran treeneinä ilman joukkuetta. Merkitsemättömien treenien päivämäärät näkyvät nyt kortissa.',
    ],
  },
  {
    version: '1.1.30',
    date: '19.11.2026',
    korjaukset: [
      'Korjattu: Viikko-näkymän päivänauha näytti tulevalle päivälle valintamerkin, vaikka päivä ei ollut vielä alkanut.',
    ],
  },
  {
    version: '1.1.29',
    date: '19.11.2026',
    uutta: [
      'Uusi Joukkueittain-kortti kohdassa Jalkapallo → Joukkueet: treenit, treeniaika, pelit, V–T–H ja maalit joukkueittain ja treeniryhmittäin (kausi, vuosi tai kaikki).',
    ],
    parannukset: [
      'Joukkueittain-erittely näkyy myös Analyysin jalkapallokortissa, tulostettavassa raportissa ja Kauden koosteessa.',
      'Viikko-näkymän ja kalenterin treeneissä näkyy joukkueen tai ryhmän nimi, ja tulosteen joukkuevalinta rajaa nyt myös treenit.',
    ],
  },
  {
    version: '1.1.28',
    date: '19.11.2026',
    uutta: [
      'Aiempien treenien merkitsemisessä voi nyt valita tarkenteen, esim. kaikki Talenttitreenit treeniryhmälle ja Joukkuetreenit joukkueelle. Paneeli pysyy auki, joten merkinnät voi tehdä peräkkäin.',
    ],
  },
  {
    version: '1.1.27',
    date: '19.11.2026',
    parannukset: [
      'Viikkorytmin treenissä näkyy nyt aina Joukkue-kohta: yhdellä joukkueella se kertoo automaattisesta valinnasta ja neuvoo, missä toisen joukkueen tai treeniryhmän voi lisätä.',
    ],
  },
  {
    version: '1.1.26',
    date: '19.11.2026',
    uutta: [
      'Treenille voi nyt valita joukkueen tai treeniryhmän: viikkorytmissä, yksittäisessä suunnitelmassa ja treenin lisätiedoissa. Jos joukkueita ja ryhmiä on yhteensä yksi, treenit merkitään sille automaattisesti.',
      'Uusi treeniryhmä omalla nimellä, esim. pienryhmävalmennus tai taitokoulu: Jalkapallo → Joukkueet → Lisää → Treeniryhmä. Ryhmä on vain treenejä varten eikä näy peleissä.',
      'Aiemmat treenit voi merkitä joukkueelle tai ryhmälle kerralla: Jalkapallo → Joukkueet → Merkitse aiemmat treenit.',
    ],
  },
  {
    version: '1.1.25',
    date: '19.11.2026',
    uutta: [
      'Uudet taustat Revontulet ja Kenttävalot (Asetukset → Ulkoasu → Tausta). Ne on suunniteltu erityisesti tummalle teemalle, jossa kortit erottuvat syvää taustaa vasten.',
    ],
  },
  {
    version: '1.1.24',
    date: '19.11.2026',
    korjaukset: [
      'Korjattu: päiväkortin alalaidan mittarin harmaa pohja erottuu nyt taustasta.',
    ],
  },
  {
    version: '1.1.23',
    date: '19.11.2026',
    korjaukset: [
      'Korjattu: päiväkortin alalaidan tiedot mahtuvat nyt puhelimellakin yhdelle riville palkin sisään.',
    ],
  },
  {
    version: '1.1.22',
    date: '19.11.2026',
    parannukset: [
      'Päiväkorttien tiedot ovat nyt joka kortissa samassa kohdassa: päivän minuutit ovat kortin alalaidassa omalla rivillään.',
    ],
  },
  {
    version: '1.1.21',
    date: '19.11.2026',
    korjaukset: [
      'Korjattu: puhelimen +-painike ei enää välähdä näkyviin, kun selaus pysähtyy päiväkortin kohdalle.',
    ],
  },
  {
    version: '1.1.20',
    date: '19.11.2026',
    parannukset: [
      'Puhelimella synkronointi on nyt yläpalkin kuvakkeessa. Oranssi piste kertoo, kun jotain odottaa siirtoa, ja Viikko-näkymä alkaa suoraan päivistä.',
    ],
  },
  {
    version: '1.1.19',
    date: '19.11.2026',
    parannukset: [
      'Puhelimella yläpalkki pienenee alaspäin selatessa, jolloin sisällölle jää enemmän tilaa. Profiilien vaihto pysyy näkyvissä.',
    ],
  },
  {
    version: '1.1.18',
    date: '19.11.2026',
    uutta: [
      'Puhelimella suunnitelman voi kuitata pyyhkäisemällä: oikealle tehty, vasemmalle ei tehty. Toimii päiväkortissa ja Käy viikko läpi -kohdassa.',
    ],
  },
  {
    version: '1.1.17',
    date: '19.11.2026',
    parannukset: [
      'Viikko-näkymän pienimmät tekstit ovat nyt isompia ja helpompia lukea puhelimella.',
    ],
  },
  {
    version: '1.1.16',
    date: '19.11.2026',
    parannukset: [
      'Pienet painikkeet on nyt helpompi osua puhelimella: napautusalue on vähintään sormen kokoinen, vaikka painike näyttää samalta.',
    ],
  },
  {
    version: '1.1.15',
    date: '19.11.2026',
    parannukset: [
      'Jalkapallo-sivu puhelimella: kauden luvut mahtuvat yhdelle riville, ja uuden pelin tai turnauksen lisäät yhdellä Lisää kalenteriin -painikkeella.',
      'Päiväkirja-, Kalenteri-, Tulokset- ja Joukkueet-valinnat näkyvät heti ja pysyvät ylhäällä, kun selaat alaspäin.',
    ],
  },
  {
    version: '1.1.14',
    date: '19.11.2026',
    parannukset: [
      'Jakoikkunan Jaa- ja Tallenna-painikkeet pysyvät nyt aina näkyvissä ikkunan alareunassa, vaikka tyylejä ja värejä selaisi.',
    ],
  },
  {
    version: '1.1.13',
    date: '19.11.2026',
    parannukset: [
      'Puhelimella takaisin-ele sulkee nyt avoimen ikkunan, ja ikkunan voi sulkea myös vetämällä sen yläosasta alas.',
    ],
  },
  {
    version: '1.1.12',
    date: '19.11.2026',
    uutta: [
      'Tuloskuvasta voi nyt tehdä myös videon: valitse Jaa tulos -kohdassa Video. Tulos ponnahtaa näkyviin joukkueiden jälkeen.',
    ],
  },
  {
    version: '1.1.11',
    date: '19.11.2026',
    parannukset: [
      'Puhelimella viikon päivät ovat nyt nauhana sivun yläosassa: valitse päivä napauttamalla, ja sen kerrat näkyvät heti alla kuitattavina. Pyyhkäisy vaihtaa päivää.',
    ],
  },
  {
    version: '1.1.10',
    date: '19.11.2026',
    parannukset: [
      'Ennakkovideot ovat nyt teräviä ja tasaisia, ja niiden teko kestää vain muutaman sekunnin.',
    ],
  },
  {
    version: '1.1.9',
    date: '18.11.2026',
    uutta: [
      'Ennakko- ja tuloskuviin uusi Brändi-tyyli: iso päivä, joukkueet allekkain, iso VOITTO ja tulos sekä ohuin viivoin jaettu tietoruudukko.',
    ],
  },
  {
    version: '1.1.8',
    date: '18.11.2026',
    uutta: [
      'Ennakko- ja tuloskuviin uusi Kapea-tyyli: kapea urheilufontti, tumma pohja ja yksi korostusväri. Uusi väri: musta ja vadelma.',
    ],
  },
  {
    version: '1.1.7',
    date: '18.11.2026',
    parannukset: [
      'Kuittaa kerrat -painike sivuvalikossa ja kuittaamattomien määrä profiilien vieressä. Ilmoituksen klikkaus avaa kuittauksen suoraan.',
    ],
  },
  {
    version: '1.1.6',
    date: '18.11.2026',
    parannukset: [
      'Yhtenäisemmät tekstit: sovellus ja viikkorytmi kaikkialla, Lisätiedot-painike ja samanlaiset lisäyspainikkeet.',
    ],
  },
  {
    version: '1.1.5',
    date: '18.11.2026',
    parannukset: [
      'Alkusivun esittelyteksti uudistettu.',
    ],
  },
  {
    version: '1.1.4',
    date: '18.11.2026',
    parannukset: [
      'Alkusivun otsikko ja esittely kertovat selkeämmin, mitä sovellus tekee.',
      'Alkusivun kuvaesittely vaihtuu nopeammin.',
    ],
  },
  {
    version: '1.1.3',
    date: '18.11.2026',
    uutta: [
      'Treenin sisältöön uusi valinta 2v2.',
    ],
  },
  {
    version: '1.1.2',
    date: '18.11.2026',
    uutta: [
      'Treenin omatoimisen alku- ja loppuverryttelyn minuutit voi kirjata kuittauksen jälkeen Lisätiedot-ikkunassa.',
    ],
  },
  {
    version: '1.1.1',
    date: '18.11.2026',
    parannukset: [
      'Liikuntaa viikossa: kesken viikon luokitus tehdään koko viikon arviosta.',
      'Yhtenäisemmät nimet ja painikkeet, selkeämmät synkronoinnin tekstit.',
      'Ohjeeseen aihe Analyysistä.',
    ],
  },
  {
    version: '1.1.0',
    date: '18.11.2026',
    parannukset: [
      'Analyysi selkeämmäksi: viikolla, kuukaudella, kaudella ja vuodella omat oletusnäkymät ja lyhyt kuvaus siitä, mihin taso vastaa.',
      'Viikon päiväkaavio ja lajijakauma samassa kortissa "Päivät ja lajit".',
      'Muokkaa näkymää: valitse ensin aiheet, yksittäiset kortit ja järjestys löytyvät Lisää vaihtoehtoja -kohdasta.',
      'Kohokohdat myös kuukausi-, kausi- ja vuosinäkymässä.',
    ],
  },
  {
    version: '1.0.0',
    date: '18.11.2026',
    uutta: [
      'Ensimmäinen virallinen versio.',
      'Alkusivulla pikatesti, jonka vastaukset täyttävät aloituksen valmiiksi.',
    ],
    parannukset: [
      'Yhtenäiset ikonit koko sovelluksessa.',
      'Tietosuojaseloste ja versiotiedot Ohjeessa.',
    ],
  },
];
