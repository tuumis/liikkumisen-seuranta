// Ohje: miten sovellus toimii ja mitä termit tarkoittavat, lyhyesti ja selkokielellä.

import { useState } from 'react';
import { APP_VERSION } from '../../domain/version';
import { Button } from '../../ui/components';
import { IconComment, IconInstagram } from '../../ui/icons';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from '../landing/contact';
import { Sheet } from '../../ui/Sheet';
import { CHANGELOG } from './changelog';
import { INSTALL_GUIDE, INSTALL_ORDER } from '../settings/install';
import { openFeedback } from './feedback';
import { PrivacyContent } from './Privacy';
import { ReleaseNotes } from './ReleaseNotes';

const TOPICS: { q: string; a: string[] }[] = [
  {
    q: 'Miten kirjaan liikuntaa?',
    a: [
      'Paina +, valitse laji ja kesto ja paina Tallenna. Kerta lisätään viikolta tai kuukaudesta valitulle päivälle, ja päivän voi vaihtaa ikkunan alusta. Puhelimessa + on aina yläreunassa (synkronoinnin ja ohjeen vieressä); PC:llä Lisää kerta on Viikko-näkymän yläosassa.',
      'Jos toinen lapsi oli mukana, valitse hänet kohdasta Mukana myös: kerta tallentuu molemmille. Jalkapallon omatoimisessa lisätiedot avautuvat silloin vuorotellen kummallekin. Tallenna ja seuraava vie toisen lapsen tietoihin, ja Myöhemmin ohittaa vain sen lapsen, jonka nimi näkyy.',
      'Tulevan kerran lisäät samasta paikasta: valitse päiväksi Huomenna tai muu tuleva päivä ja sitten laji. Kerta näkyy viikolla suunnitelmana ja kuitataan sinä päivänä. Peli, harjoituspeli ja turnaus avaavat pelikalenterin lomakkeen. Jos kerta on vasta tulossa tänään, valitse laji ja Lisää suunnitelmaan.',
      'Todellisen ajan voi kellottaa: paina + ja Käynnistä kello (laji valitaan lopuksi) tai valitse laji ja paina Tai käynnistä kello. Käynnissä oleva kello näkyy puhelimessa yläreunassa ja PC:llä sivupalkissa, ja sen voi laittaa tauolle. Lopeta avaa kirjauksen, jossa kesto on valmiina minuutteihin pyöristettynä. Tarkka aika näkyy päivän kerralla (esim. 48 min, kellotettu 47:32) ja kerran tiedoissa. Kello jatkaa oikein, vaikka sovelluksen sulkisi, ja jokaisella profiililla voi olla oma kello. Kello on vain tällä laitteella; valmis kerta synkronoituu tavalliseen tapaan.',
      'Suunnitellun kerran (esim. treenin) voi kellottaa: avaa tämän päivän kerta viikolta ja paina Käynnistä kello. Lopeta kuittaa kerran kellotetulla ajalla ja todellisella alkamisajalla; Kumoa palauttaa kerran kuittaamattomaksi ja kellon tauolle. Sama onnistuu, kun kirjaat lajin, jolle on tälle päivälle avoin suunniteltu kerta (Tai käynnistä kello suunnitellulle kerralle). Avoimen kerran keston, kellonajan ja tarkenteen (esim. Talenttitreeni) voi muuttaa vain tälle kerralle kohdasta Muuta tätä suunnitelmaa; viikkorytmi pysyy ennallaan.',
      'Muun kuin liikunnallisen tapahtuman (esim. hammaslääkäri tai kyläily) voi lisätä kalenterimerkintänä: paina + ja valitse ikkunan alusta Muu merkintä (myös tulevalle päivälle). Anna nimi, päivä ja halutessa kellonaika, paikka ja muistiinpanot, ja valitse, onko merkintä tälle profiilille vai koko perheelle (näkyy kaikilla profiileilla). Merkintä näkyy päivän kortissa himmeänä rivinä ja Jalkapallo-välilehden kuukausikalenterissa, ja sitä napauttamalla sen voi muokata tai poistaa. Toistuvan merkinnän (esim. pianotunti joka tiistai) saa valinnalla Toistuu: joka viikko tai joka toinen viikko viimeiseen päivään asti (oletuksena kevään tai syksyn loppu, enintään vuosi). Toistuvan merkinnän kerran muutos koskee valinnan mukaan vain sitä kertaa tai sitä ja tulevia kertoja, ja poistettaessa valitaan vain tämä kerta, tämä ja tulevat tai koko sarja. Pelikalenterin tulosteeseen ja kalenterivientiin merkinnät saa mukaan valinnalla Muut merkinnät. Merkinnät eivät vaikuta liikuntamääriin, analyysiin eikä koosteisiin.',
      'Jos kuittaukset jäävät väliin, Kuittaa kerrat kokoaa rästit yhteen listaan päivittäin: kuittaamattomat kerrat ja viimeisten 7 päivän arkiliikunnan (tämän päivän arkiliikunta klo 18 alkaen). Se näkyy Viikko-näkymässä, kun jokin kerta odottaa kuittausta: puhelimella palkkina heti päivän kortin alla, PC:llä Päivät-otsikon rivillä ja sivupalkissa. Koko päivä kuittaa päivän kerrat ja arkiliikunnan yhdellä painalluksella; pelit kuitataan omilta riveiltään. Kerran, jota ei pitänyt olla, saa listasta pois painikkeella ✕ → Poista kerta. Arkiliikunnan minuutteja muutat Tarkista-painikkeella. Kun lista on tyhjä, siitä pääsee suoraan seuraavaan perheenjäseneen, jolla on kuitattavaa.',
      'Puhelimella päivä vaihtuu pyyhkäisemällä päivän korttia sivulle, ja suunnitelman kuittaat tehdyksi pyyhkäisemällä sen riviä oikealle. Pitkä painallus päivään avaa samat toiminnot kuin ⋯. Viime viikon kooste on PC:llä ja puhelimella keskiviikosta alkaen yhtenä rivinä; napauta sitä, niin lukukortit ja viikon huomiot aukeavat.',
      'Päivän nimen vieressä oleva ✓ kertoo, että päivän suositus täyttyi. Napauta merkkiä, niin näet rajan. Sama merkki on viikon päivien rivissä.',
      'PC:llä yhden päivän saa esiin vierittämättä: valitse Muokkaa näkymää ja kortti Päivä kerrallaan. Kortissa viikon päivät ovat yhtenä rivinä ja valittu päivä sen alla. Se näyttää samat kirjaukset kuin viikon päivät, joten kerran kuittaus kortissa kuittaa sen molemmissa. Kun kortti on näkyvissä, Lisää kerta ehdottaa kortissa valittua päivää.',
      'Kuukauden kalenterin saat Viikko-näkymän valinnasta Viikko / Kuukausi (sivun otsikon vieressä, puhelimella otsikon alla). Kuukaudessa näkyvät kaikki lajit, suunnitelmat, pelit ja kalenterimerkinnät: kirjattu kerta vihreällä pohjalla, suunniteltu katkoviivalla. Päivää napauttamalla aukeaa päivän kortti kuittausta, lisäystä ja muokkausta varten, ja viikkonumerosta pääsee viikkoon. Koko perhe -valinnalla näet kaikkien profiilien rivit samassa kalenterissa profiilin värillä.',
      'Toistuvat treenit kannattaa lisätä Viikkorytmiin (Asetukset). Viikkorytmiin voi lisätä myös suoraan viikolta: Suunniteltu kerta -ikkunan Toistuu joka viikko -valinnalla (viikonpäivät ja valinnainen päättymispäivä) tai avaamalla jo lisätyn, kuitatun tai suoraan kirjatun kerran ja valitsemalla Toista joka viikko (kellonajan ja keston voi muuttaa; kerta itse pysyy ennallaan, ja toisto alkaa aikaisintaan tänään). Jos sama laji ja tarkenne on jo viikkorytmissä samana viikonpäivänä, kerrassa lukee On jo viikkorytmissä. Teho valmiiksi ja muut lisäasetukset säädetään kohdassa Asetukset → Viikkorytmi. Ne näkyvät viikolla valmiina, ja ne kuitataan yhdellä painalluksella. Viikkorytmin tapahtumalle voi valita tehon valmiiksi (esim. Enimmäkseen rasittavaa): kerrat kuitataan ja ennuste lasketaan sillä teholla. Kuittausilmoitus kertoo tehon, jolla kerta kirjattiin. Jalkapallotreenin kuittauksen jälkeen aukeavassa lisätietoikkunassa tehon voi vaihtaa, jos treeni poikkesi tavallisesta. Punainen rasti (tai pyyhkäisy vasemmalle) merkitsee kerran ei tehdyksi, halutessa syyn kanssa. Kynästä (tai päiväkortin kohdasta Kuittaa tiedoilla) saa kuitatessa samalla kirjattua toteutuneen keston, tehon, lihas- ja luustovalinnat sekä treenin omatoimisen verryttelyn. Lihas- ja luustovalinnan voi tallentaa lajin oletukseksi, ja suosikkilajit (tähti kohdassa Asetukset → Tavoitteet ja lajit) näkyvät lajivalinnoissa ensimmäisinä.',
    ],
  },
  {
    q: 'Entä sairaus, matka tai loukkaantuminen?',
    a: [
      'Päivän kolmen pisteen valikosta (⋯) valitse Merkitse poissaolo. Valitse syy (sairas, loukkaantunut, matka tai muu poissaolo) sekä ensimmäinen ja viimeinen päivä. Merkittyjä päiviä ei lasketa mukaan suositusvertailuun, ja päivien kirjaukset säilyvät.',
      'Suunnitellut kerrat poissaoloksi: jakson kuittaamattomat treenit ja pelit merkitään kerralla poissaoloksi. Valinta on sairaana valmiiksi päällä, matkalla ja muussa poissaolossa pois. Yksittäisen kerran voi palauttaa avaamalla sen viikolta.',
      'Loukkaantuneelle annetaan arvioitu paluupäivä, ja jakson suunnitellut treenit ja pelit merkitään aina poissaoloksi. Usean päivän poissaolosta näkyy Viikko-näkymässä kortti: Palasi jo päättää jakson tähän päivään ja avaa myöhemmät kerrat uudelleen, ja jaksoa voi muuttaa.',
    ],
  },
  {
    q: 'Miten unen seuranta toimii?',
    a: [
      'Unen seuranta otetaan käyttöön kohdassa Asetukset → Uni. Se on henkilökohtainen ja oletuksena pois päältä.',
      'Aamulla Viikko-näkymässä on kortti "Miten X nukkui?". Nukkumaanmeno ja herätys ovat valmiina edellisen samanlaisen aamun mukaan (arkiaamu tai viikonloppuaamu), ja Kuittaa tallentaa yön. Muuta ajat avaa unipaneelin. Kuittauksen jälkeen kortissa voi merkitä päivän jaksamisen: väsynyt, ok tai pirteä. Alle kouluikäisille kirjataan myös päiväunet.',
      'Unirytmin voi asettaa samalla sivulla (Unirytmi): tavallinen nukkumaanmeno ja herätys arki- ja viikonloppuaamuille tai joka aamulle erikseen, alle kouluikäisille myös päiväunet. Aamun ajat ovat silloin valmiina rytmin mukaan. Aamu ratkaisee: sunnuntai-illan nukkumaanmeno kuuluu maanantaiaamuun. Rytmin mukainen yö lasketaan vasta, kun se kuitataan, jotta keskiarvot ja huomiot kertovat todellisista öistä.',
      'Jos aamuja jää kuittaamatta (esimerkiksi viikonloppuna), aamun kortissa näkyvät viikon ajalta kuittaamattomat yöt. Päivää napauttamalla yön voi kirjata, ja Kuittaa X yötä kuittaa ne kerralla unirytmin tai tavallisten aikojen mukaan (Kumoa palauttaa).',
      'Nukkumaanmenosuositus: jos huomenna on kellonajallinen meno (peli, turnaus, treeni tai kalenterimerkintä) niin aikaisin, että herätys aikaistuu vähintään vartin tavallisesta, Viikko-näkymässä näkyy iltapäivästä alkaen kortti Huomenna aikainen aamu. Herätys viimeistään = menon alku miinus aamun valmistautumisaika (oletus 1 h 30 min, muutettavissa kohdassa Asetukset → Uni), ja nukkumaanmeno = herätys miinus tavallinen yöuni, kuitenkin vähintään ikäsuosituksen alaraja. Tavallinen yö tulee unirytmistä tai edellisestä samanlaisesta aamusta.',
      'Lähtö kotoa: peliin, turnaukseen, treeniin, viikkorytmin riville ja kalenterimerkintään voi antaa lähtöajan, esimerkiksi pitkän ajomatkan takia. Silloin herätys lasketaan lähtöajasta miinus aamutoimet (oletus 1 h, muutettavissa kohdassa Asetukset → Uni). Lähtöaika näkyy myös menon rivillä, kuukausinäkymässä, perheen viikossa ja kalenteriin viedyissä tiedoissa. PC:llä unikortti ja nukkumaanmenosuositus näkyvät pieninä oikean palstan yläosassa.',
      'Aiemman päivän unen voi kirjata tai korjata päivän valikosta (pitkä painallus päivään tai ⋯: Kirjaa tai muokkaa unta) tai napauttamalla päivän rivin unimerkkiä (kuu ja tunnit). Yö lasketaan heräämispäivälle.',
      'Unta verrataan ikäsuositukseen: 6–12-vuotiaille 9–12 tuntia, 13–17-vuotiaille 8–10 tuntia ja alle kouluikäisille 10–14 tuntia vuorokaudessa päiväunet mukaan lukien (American Academy of Sleep Medicine 2016), aikuisille 7–9 tuntia ja 65 vuotta täyttäneille 7–8 tuntia (National Sleep Foundation 2015).',
      'Analyysissa Uni-kortti näyttää viikon yöt, jaksamisen ja edellisten viikkojen keskiarvot. Viikon huomioissa näkyy, jos viikon uni jäi keskimäärin alle suosituksen tai jos lyhyiden öiden jälkeen jaksaminen on merkitty väsyneeksi selvästi useammin. Jaksaminen ja liikunta -kaavio näyttää neljän viikon ajalta merkityn jaksamisen ja saman päivän kirjatun liikunnan allekkain, kun jaksaminen on merkitty vähintään viitenä päivänä. Ne ovat havaintoja omista merkinnöistä, eivät terveysneuvoja, eikä sovellus laske vireystilaa.',
      'Uni näkyy vain tässä sovelluksessa: se ei ole mukana Jaa valmentajalle -koosteessa eikä PDF-raportissa. Se synkronoituu ja on varmuuskopiossa muiden tietojen tapaan.',
    ],
  },
  {
    q: 'Mitä kevyt, reipas ja rasittava tarkoittavat?',
    a: [
      'Kevyt: ei hengästytä (esim. rauhallinen kävely).',
      'Reipas: hengästyttää, mutta puhuminen onnistuu (esim. pyöräily, pallopelit).',
      'Rasittava: puhuminen on hankalaa hengästymisen takia (esim. juoksu, kova peli).',
      'Paikallaanolo (tauot, ohjeiden kuuntelu, vuoron odotus, vaihtopenkki) ei kerrytä liikuntaa.',
    ],
  },
  {
    q: 'Miksi luvut ovat arvioita?',
    a: [
      'Treenissä on myös taukoja, ohjeita ja kevyttä liikettä. Sovellus arvioi lajin tyypillisen tehon perusteella, kuinka suuri osa kestosta on reipasta tai rasittavaa. Esimerkiksi 60 minuutin jalkapallotreenistä noin 27 min.',
      'Kirjauksessa "Kevyempi" tai "Kovempi" ponnistelu muuttaa reippaan ja rasittavan osuutta 25 %. Pelissä peliaika lasketaan pelin teholla ja lämmittely treenin teholla.',
      'Jokaisella lajilla on lyhyt perustelu oletusjaolle: kirjauksessa "Miksi tämä jako?" ja kohdassa Asetukset → Tavoitteet ja lajit.',
      'Tehon voi valita itse kirjauksessa ("Enimmäkseen reipasta" jne.), ja lajien oletuksia voi muuttaa kohdassa Tavoitteet ja lajit.',
    ],
  },
  {
    q: 'Mikä on arkiliikunta (perusarvio)?',
    a: [
      'Arvio tavallisesta liikkumisesta, jota ei kirjata joka päivä: päiväkoti, välitunnit, koulumatkat ja leikki. Arvio näkyy päivän arkiliikuntarivillä ja lasketaan mukaan, kunnes kuittaat sen. Erikseen kirjattu kerta (esim. liikuntapuisto tai leikki) ei poista riviä, vaan lasketaan arvion rinnalle: jos kerta kuului arvioon, pienennä arvion minuutteja tai valitse Ei tänä päivänä.',
      'Jos päivä meni arvion mukaan, paina päivän arkiliikuntarivin ✓-painiketta: se vahvistaa kaikki päivän avoimet arviot kerralla (Kumoa palauttaa ne arvioiksi). Tarkista-painikkeella muutat minuutteja tai merkitset, ettei arkiliikuntaa sinä päivänä ollut. Oletusminuutit muutetaan kohdassa Asetukset → Arkiliikunta.',
      'Lomat ja pyhäpäivät: kohdassa Asetukset → Lomat ja pyhäpäivät voi lisätä lomajaksoja ja valita Näytä Suomen pyhäpäivät (mukana jouluaatto ja juhannusaatto). Nimet näkyvät viikolla ja kalentereissa. Lomapäivänä arkiliikunta lasketaan viikonlopun arvoilla ja avoin koululiikunta ohitetaan syyllä Loma. Treenit ja pelit pysyvät: kuittaa tai peru ne itse. Pyhäpäivän aamuna uni esitäytetään viikonlopun ajoilla.',
    ],
  },
  {
    q: 'Mitkä ovat tavoitteet?',
    a: [
      'Suositusryhmä vaihtuu iän mukana itsestään: kouluikäiseksi koulun aloituskuukauden alussa ja aikuiseksi 18 vuotta täyttäessä (jos kohdassa Asetukset → Perustiedot on valittu Automaattinen). Arkiliikunnan arvio, viikkorytmi ja unirytmi eivät muutu itsestään: Viikko-näkymä muistuttaa niistä kortilla 60 päivän ajan tai kunnes painat Valmis.',
      '7–17-vuotiaat: reipasta ja rasittavaa vähintään 60 min päivässä keskimäärin, rasittavaa sekä lihaksia ja luustoa vahvistavaa vähintään 3 päivänä viikossa (OKM 2021).',
      'Alle kouluikäiset: 3 tuntia liikkumista päivässä, josta 1 tunti vauhdikasta.',
      'Aikuiset: reipasta 150 min viikossa (rasittava minuutti lasketaan kahdesti) ja lihaskuntoa 2 kertaa viikossa.',
      'Yli 65-vuotiaat: reipasta 2 h 30 min tai rasittavaa 1 h 15 min viikossa sekä lihasvoimaa, tasapainoa ja notkeutta 2 kertaa viikossa (UKK 2019). Profiili vaihtuu tähän suositukseen automaattisesti 65 vuoden iässä.',
      'Liikunnalle ei ole ylärajaa, eikä sovellus kilpailuta tai palkitse.',
    ],
  },
  {
    q: 'Mitä Analyysissä katsotaan?',
    a: [
      'Valitse ylhäältä taso. Viikko: täyttyikö suositus ja mistä liikunta kertyi. Kuukausi: mihin suuntaan ollaan menossa. Kausi: kausi kokonaisuutena. Vuosi: koko vuosi yhdellä silmäyksellä.',
      'Viikon Suositus-kortin rengas näyttää, kuinka paljon suosituksesta on täynnä. Teeman värinen osa on kirjattua liikuntaa ja oranssi arkiliikunnan arviota; kun vahvistat arkiliikunnan, se siirtyy kirjattuun. Renkaan alla näkyvät suosituksen muut kohdat, esimerkiksi lihaksia ja luustoa vahvistavat päivät palloina. Miten lasketaan? avaa selitykset.',
      'Muokkaa näkymää -painikkeesta valitaan, mitä aiheita näytetään. Puhelimella se, viikkoraportti ja Jaa valmentajalle ovat jakson vieressä olevan …-painikkeen takana. Jokaisella tasolla on omat valintansa; yksittäiset kortit ja niiden järjestys löytyvät kohdasta Lisää vaihtoehtoja.',
      'Sivun alalaidan "Mihin luvut perustuvat" kertoo suositukset, lähteet ja sovelluksen omat tulkinnat.',
      'Monipuolisuus ja lajit -kortissa näkyy jalkapallon osuus kirjatusta liikunnasta (treenit, pelit ja omatoiminen jalkapallo kaikista kirjatuista kerroista, ei arkiliikunnan arvioita) ja edellisen jakson osuus. Kun osuus on vähintään 80 %, kortti muistuttaa, että liikkumissuositus kannustaa liikkumaan monipuolisesti.',
      'Huomiot-kortti kertoo päättyneeltä viikolta, mikä liikkumissuosituksesta jäi vajaaksi, ja ehdottaa viikkorytmin vapaita päiviä. Kohdasta Miksi? näkee laskutavan ja lähteen. Kaksi tärkeintä huomiota näkyy myös Viikko-näkymän viime viikon koosteessa. Huomioita ei anneta, ennen kuin viikon kerrat on kuitattu. Lapsilla huomiot kertovat myös ohjatun urheilun määrästä (vapaapäivät, tunnit suhteessa ikään, nopea kasvu) kansainvälisen tutkimustiedon pohjalta; ne on merkitty sanalla Tutkimus. Huomiot voi kytkeä pois henkilökohtaisesti kohdassa Asetukset → Viikko-näkymä. Kolmatta viikkoa toistuva huomio näytetään lyhyesti.',
    ],
  },
  {
    q: 'Jalkapallo',
    a: [
      'Jalkapallo-välilehdellä ovat päiväkirja (kommentit treeneistä), pelikalenteri, tulokset ja joukkueet. PC:llä näkymät valitaan kausikortin alla olevista välilehdistä, jotka pysyvät näkyvissä vieritettäessä ja kertovat määrät (kirjaukset, tulevat tapahtumat, pelatut pelit); samalla rivillä on Lisää kalenteriin -painike. Tulevat pelit näkyvät myös viikolla, ja pelin jälkeen kirjataan tulos.',
      'Välilehden yläosan kausikortissa on seuraava peli ja laskuri sen alkuun (puhelimella päivät, tunnit ja minuutit; PC:llä myös sekunnit, ja leveällä näytöllä laskuri on isona pelin tietojen vieressä), kolme seuraavaa tulevaa peliä sekä kauden pelit, V–T–H, maalit, treenit ja viimeisten pelien tulokset (V, T, H). Kapeammalla näytöllä ja puhelimella muut tulevat pelit avautuvat "+ 3 tulevaa" -painikkeesta. Pelin napautus avaa sen tiedot muokattaviksi. Tiedot-painike näkyy, jos pelille on lisätty linkki, ja avaa sen (esimerkiksi turnaussivun); se on myös tulevien pelien riveillä. Ennakko-painikkeesta tehdään otteluennakko kuvana tai videona. Pelin alettua laskurin tilalla lukee Peli käynnissä, ja pelin päätyttyä Kirjaa tulos. Oman pelaajan maalit saa piiloon ja takaisin napauttamalla niiden ruutua; valinta muistetaan tällä laitteella.',
      'Kun napautat Viikko-näkymässä tulevaa peliä, turnausta tai harjoituspeliä, sen tiedot avautuvat suoraan muokattaviksi (sama kuin pelikalenterissa). Paneelin alalaidan "Ei osallistu tai peruttu" merkitsee poissaolon. Pelipäivän ja peruttujen tapahtumien kuittauksessa on tiivistelmä tapahtumasta ja Muokkaa tapahtumaa -painike.',
      'Pelipäivänä Jalkapallo-välilehden ylimpänä on tummanvihreä Pelipäivä-kortti: seuraava peli ja aika alkuun sekä päivän pelit. Jokaisen pelin rivillä on Kirjaa-painike: tuloksen lomake (tulos, oman pelaajan maalit ja peliaika) aukeaa rivin alle, ja tallennus avaa seuraavan jo pelatun pelin, jos sen tulos puuttuu. Kirjatun pelin tulos näkyy rivillä, ja Muokkaa avaa sen uudelleen. Harjoituspelissä kortissa ovat myös pelien määrä, pituus ja lämmittely. Viikko-näkymässä pelipäivän korttia ei ole. Peliajaksi voi valita Ei pelannut, Osan tai Koko pelin tai kirjoittaa tarkat pelatut minuutit. Jos oma lapsi on valmentajan peluutuksessa, ehdotus (esim. Peluutuksen mukaan 18 min, tai Pelikellon mukaan, kun vaihdot kuitattiin pelikellossa) täyttää minuutit yhdellä napautuksella. PC:llä ilmoitus tulee jokaisen pelin päätyttyä, ja sitä painamalla Jalkapallo-välilehti aukeaa sen pelin lomake auki. Kortti näkyy koko pelipäivän; tuloksia voi muokata myöhemmin myös päiväkirjassa.',
      'Tulokset-näkymän alussa on pelaajakortti: profiilikuva, nimi, pelinumero, seura ja joukkue, pelipaikat sekä kauden pelit, omat maalit, V–T–H, peliaika, treenit ja osallistuminen (Mukana). Kausi seuraa Kausi-valintaa; ilman valintaa näytetään kuluva kausi. Pelinumero lisätään tai muutetaan napauttamalla numeroa kortissa, ja se synkronoituu profiilin mukana. Treenit sisältää kaikki jalkapallotreenit, myös omatoimisen jalkapallon, ja Mukana lasketaan kaikista kalenterin jalkapallokerroista; omatoimisten määrä näkyy kortissa erittelynä (sama sääntö kuin valmentajan koosteessa, kausiraportissa ja Viime viikko -kortissa). Jos omat maalit on piilotettu kausikortista, kortissa näkyy maaliero. Jaa kuvana tekee kortista jakokuvan samoilla muodoilla, tyyleillä ja väreillä kuin tuloskuvassa; lapsen kuva ja nimi ovat kuvassa vain, kun valitset ne (oletuksena pois), muuten otsikkona on joukkue ja kuvana seuran logo. Kortin alareunan Harjoitusmuodot avautuu napauttamalla: se näyttää, montako kauden treeniä sisälsi kutakin muotoa (esim. 1v1, pienpelit, syöttely) ja osuuden niistä treeneistä, joihin Treenin sisältö on merkitty. Harjoitusmuodoissa ovat mukana myös omatoimiset jalkapallokerrat.',
      'Tulosten Maalit ja peliaika -kortti näyttää sen, mitä pelaajakortissa ei ole. Kun rajaat pelejä vuodella, joukkueella tai vastustajalla tai pelejä on usealta kaudelta, kortti on Kokonaisuus ja siinä ovat kaikki valittujen pelien luvut.',
      'Vie Exceliin: Päiväkirja-näkymässä painike vie hakuun ja valintoihin osuvat merkinnät ja Tulokset-näkymän Pelit-kortissa valintoihin osuvat pelit, yksi rivi per peli. Tiedosto on CSV-muodossa ja avautuu Excelissä. Se sisältää lapsen tietoja, joten jaa sitä harkiten.',
      'Harjoituspelit näkyvät Tulokset-kohdassa omana listanaan. Jos valitset harjoituspelille Mukaan tilastoihin (pelikalenterissa, pikakirjauksessa tai kerran lisätiedoissa), sen pelit tulevat pelien määrään, V–T–H-tilastoon, maaleihin ja peliaikaan kuten sarjapelit; valinta on pelikohtainen. Harjoituspelin peliaika kirjataan Pelasiko-valinnalla tai tarkkoina minuutteina (kenttä "tai tarkat pelatut minuutit"), ja tuloksesta voi tehdä tuloskuvan (usean pelin tällistä kuva kaikista peleistä; kuvan otsikon, oletuksena Pelitälli, voi vaihtaa jakoikkunan kentästä Otsikko kuvaan).',
      'Turnauksessa oman seuran joukkuetta vastaan pelattu peli merkitään otteluohjelmassa tai tulosriveillä valinnalla Seuran sisäinen (ehdotetaan, kun vastustajan seura on oma seura). Peliaika ja liikunta lasketaan, mutta peli ei kuulu tuloksiin, maaleihin eikä tilastoihin. Jos haluat sisäiset pelit tuloksiin, valitse Seuran sisäiset pelit tuloksiin kohdassa Asetukset → Jalkapallo; silloin ne lasketaan tuloksiin, maaleihin ja tilastoihin kuten muutkin. Ennakko- ja tuloskuvaan sen saa valinnalla Seuran sisäiset pelit.',
      'Joukkueelle voi antaa sarjan (esim. P9) kohdassa Jalkapallo → Joukkueet: se esitäytetään uusiin peleihin ja näkyy jakokuvissa. Otteluennakon ja tuloksen voi jakaa kuvana tai videona (Jaa-painike pelin kohdalla). Esikatselun napautus (tai kulman laajennuspainike) näyttää kuvan tai videon koko näytöllä; video toistuu silloin alusta, ja napautus tai Sulje palaa takaisin. Videon tempo ja pituus valitaan esikatselun alta; alareunassa on vain Tee video tai valmiin videon Jaa ja Tallenna.',
      'Jaa valmentajalle (Jalkapallo-välilehden yläosa, puhelimella jakokuvake Kauden koosteen vieressä, ja Analyysi) tekee koosteen koko liikunnasta: jalkapallo, omatoiminen harjoittelu, muut lajit, koululiikunta ja arkiliikunta viikoittain, liikunta tunteina viikossa, jalkapallon osuus, lepo- ja rasittavat päivät, jalkapallotreenit (kaikki seuran treenit, myös esim. talenttitreenit, sekä omatoiminen jalkapallo, kun Omatoiminen harjoittelu on valittu) ja osallistuminen, pelit ja turnaukset sekä poissaolot. Jalkapallon osuus sisältää seuran treenit, pelit, turnaukset ja harjoituspelit sekä omatoimisen jalkapallon (jos se on kuvassa mukana). Valitse jakso (4 viikkoa, kausi tai oma väli) ja mitä kuvassa näytetään; poissaolojen syyt ja muistiinpanot ovat oletuksena piilossa. Jaa kuvana puhelimen jakovalikosta tai tulosta PDF. Liikuntatunnit lasketaan samoin kuin Viikko-näkymässä (kirjatut kerrat ja arkiliikunta, esim. välitunnit ja koulumatkat); arkiliikunnan voi jättää kuvasta pois. Luvut ovat arvioita lajien tyypillisestä tehosta. Sovellus ei lähetä mitään itse.',
      'Jos pelaaja treenaa useammassa joukkueessa tai ryhmässä, valitse treenin joukkue tai ryhmä viikkorytmissä tai treenin lisätiedoissa. Treeniryhmä (esim. pienryhmävalmennus tai taitokoulu) lisätään Joukkueet-näkymässä omalla nimellä, eikä se näy peleissä. Jos joukkueita ja ryhmiä on yhteensä yksi, treenit merkitään sille automaattisesti. Aiemmat treenit voi merkitä kerralla kohdassa Jalkapallo → Joukkueet. Samassa näkymässä Treeni- ja pelihistoria kertoo treenit ja pelit joukkueittain ja ryhmittäin.',
      'Jalkapallo on valinnainen henkilöittäin: Asetukset → Jalkapallo. Pois päältä välilehti, joukkueet, pelit ja jalkapallon lisätiedot piilotetaan; kirjatut kerrat säilyvät ja lasketaan liikuntaan. Silloin omatoiminen jalkapallo näkyy lajilistassa nimellä "Jalkapallo" (⚽). Kun jalkapallo otetaan myöhemmin käyttöön, laji näkyy taas nimellä "Jalkapallo – omatoiminen", ja aiemmat kerrat lasketaan omatoimisina jalkapallotreeneinä. Seuran treenit kannattaa kirjata ottamalla jalkapallo käyttöön.',
      'Valmentajalle: kun profiilissa on valittu "Valmennan joukkuetta, jossa … pelaa" (oletuksena pois), Jalkapallo → Joukkueet -listan joukkueilla on Pelaajat-painike. Pelaajista merkitään etunimi tai lempinimi, pelinumero, pelipaikat, joille pelaaja sopii (maalivahti tarkoittaa, että voi pelata maalivahtina), vahvempi jalka (oikea, vasen tai molemmat) ja taidot: kehityskohde, perustaso tai vahvuus (maalivahtipeli, puolustaminen, pallonhallinta, syöttäminen, maalinteko ja laitapeli sekä erikoisvahvuudet 1v1-hyökkääminen, pallonriisto, nopeus, pelinluku, vapaaksi liikkuminen ja kommunikointi). Oma lapsi on listalla aina; hänen nimensä ja pelinumeronsa tulevat profiilista. Pelipaikat ja taidot ovat valmentajan muistiinpanoja eivätkä näy jakokuvissa. Pelaajalista synkronoituu laitteiden välillä. Pelaajat koskevat vain oman lapsen joukkueita.',
      'Pelaajat-näkymä näyttää koko joukkueen yhdellä silmäyksellä. Sen saa auki Jalkapallo-välilehden Pelaajat-painikkeesta (PC), Joukkueet-näkymän otsikon Pelaajat-painikkeesta, peluutuksen Kaikki pelaajat -painikkeesta tai komentovalikosta (Ctrl K → Pelaajat). Jos joukkueita on useampi, valitse joukkue yläreunasta. Taulukossa pelipaikat (MV, P, KK, H) ja jalka (V, O, M) vaihtuvat napautuksella suoraan riviltä; rivin valinta avaa sivupaneeliin nimen, numeron, pelipaikat, jalan, taidot, kommentin ja muistiinpanot peleistä (puhelimella lista ja paneeli). Tekstikentät tallentuvat, kun kentästä poistutaan tai näkymä suljetaan. Jokainen muutos tallentuu heti, ja ilmoituksen Kumoa palauttaa juuri sen muutoksen (muut samalle pelaajalle tehdyt muutokset säilyvät). Jos numero on jo toisella pelaajalla, siitä kerrotaan, mutta numero tallentuu. Peluutuksen Kaikki pelaajat -painikkeesta lisätty pelaaja merkitään mukaan peluutukseen. Huomiot-kohdassa sovellus ehdottaa merkityistä tiedoista luontevaa pelipaikkaa (vahvuuksien mukaan samoin painoin kuin peluutuksessa), kertoo vahvemman jalan merkityksen (esim. vasenjalkainen keskittää luontevasti vasemmalta ja kääntyy oikealta laidalta sisään laukaukseen) ja nostaa esiin kehityskohteen, joka on pelaajan pelipaikan päätaito. Huomiot eivät muuta tietoja eivätkä peluutusta. Yläreunan valinnasta näkymä vaihtuu: Yleiskuva, Taidot (kaikki pelaajat × taidot; napautus kiertää perustaso → vahvuus → kehityskohde ja tallentaa heti, alarivillä joukkueen vahvuudet / kehityskohteet taidoittain; puhelimella ja tabletilla taulukko on lukittu vahinkopainallusten varalta, kunnes painat Muokkaa, ja Valmis lukitsee sen taas) ja Kausi (tämän kauden pelatut pelipäivät, joille on tehty peluutus: pelipäivät, kenttäminuutit, maalivahtina pelatut pelit ja minuutit sekä peliaika eli kenttä + maali prosentteina tasaosuudesta, 100 % on tasan). Näytä pelaajat -valinnalla näkyvät vain yhden pelin tai turnauksen pelaajat. Vasen- tai oikeajalkaiselle voi valita Käänteinen laituri: keskikentällä ja hyökkäyksessä hän pelaa vastakkaisella laidalla ja kääntyy sisään laukaukseen; kenttäkuvat ja taulu sijoittavat hänet sinne (puolustuksessa oman jalan puolelle). Ilman valintaa vasenjalkainen sijoittuu linjan vasemmalle ja oikeajalkainen oikealle. Pelaajat-näkymässä ja peluutuksessa kosketus, joka osuu vierityksen aikana tai heti sen jälkeen (tai sormi liukuu), ei paina mitään, joten taulukkoa voi selata pyyhkäisemällä ilman vahinkomuutoksia.',
      'Peluutus: avaa tuleva peli tai turnaus kalenterista ja valitse Peluutus (näkyy, kun valmentajan asetus on päällä). Kun suunnitelma on tehty, Peluutus-painike näkyy myös suoraan tulevien pelien listassa ja Seuraava peli -kortissa. Valinnat on jaettu osioihin, joiden otsikossa näkyy valinta lyhyesti; valmiissa peluutuksessa osiot ovat aluksi kiinni. Puhelimella valmis peluutus avautuu suoraan suunnitelmaan: valinnat saat auki Valinnat-riviltä, ja Näytä suunnitelma vie takaisin. PC:llä valintakortin voi pienentää «-painikkeesta kuvakeriviksi, jolloin taulukko ja kenttä saavat enemmän tilaa. Valitse mukana olevat pelaajat (Poista valinnat tyhjentää kaikki kerralla ja Valitse kaikki ottaa kaikki mukaan; Muokkaa pelaajia -painikkeesta näet ja muokkaat pelaajien tiedot, + Lisää pelaaja lisää uuden suoraan mukaan, ja taulukossa pelaajan nimen napautus avaa hänen tietonsa), peliaika (tasan tai pelaajakohtaisesti Vähemmän / Tasan / Enemmän), vaihtoväli, muodostelma sekä Pelit-kohdassa jokaiselle pelille oma muodostelma (oletuksena Ehdotus tai yhteinen valinta), pelikuvion painotus (Puolustus, Tasapainoinen tai Hyökkääminen) ja maalivahti. Lukitut paikat -osiossa pelaajalle valitaan yksi tai useampi sallittu paikka (MV, P, KK, H), esim. puolustus ja keskikenttä, ja hänet sijoitetaan vain niille; ilman valintaa pelaaja on vapaa. Osion yläreunasta valitset, koskeeko valinta kaikkia pelejä vai yhtä peliä; pelin oma valinta menee kaikkien pelien valinnan edelle, ja Vain tämä peli · palauta poistaa sen. Jos samoille paikoille lukitaan useampi kuin niille mahtuu, he vuorottelevat, ja osio kertoo siitä. Pelkkään maaliin lukittu on maalivahtina, ellei peliin ole valittu maalivahtia käsin; jos valittuna on maali ja muita paikkoja, pelaaja on mukana maalivahtivuoroissa. Lukittu pelaaja näkyy taulukossa lukon merkillä. Ristiriidat (esim. liian vähän paikkoja, muodostelmassa ei ole linjaa, valittu maalivahti tai käsin tehty vaihto) kerrotaan syineen osiossa ja suunnitelman yläpuolella. Vaihtovälin ja muodostelman Ehdotus kertoo, miksi sovellus valitsi sen: vaihtoväli pienimmän kenttäajan eron ja vähien vaihtojen mukaan, muodostelma sen mukaan, kuinka moni pelaa itselleen sopivalla paikalla. Maalivahti pysyy samana koko pelin (kahden puoliajan pelissä toiselle puoliajalle voi valita toisen), eikä maalivahtiaikaa lasketa kenttäaikaan: kenttäaika tasataan koko turnauksen yli. Taidot ohjaavat pelipaikkoja: puolustaminen ja pallonriisto puolustukseen, syöttäminen, pallonhallinta, laitapeli ja pelinluku keskikentälle, maalinteko, 1v1-hyökkääminen ja nopeus hyökkäykseen (osa myös toiselle linjalle, esim. nopeus puolustukseen). Painotus Puolustus tai Hyökkääminen valitsee ehdotetun muodostelman sen mukaan (esim. 5v5: 2-1-1 tai 1-1-2) ja sijoittaa linjalle siihen vahvimmat; itse valittu muodostelma pysyy. Pelikohtainen muodostelma koskee vain sitä peliä ja ohittaa ehdotuksen ja yhteisen valinnan. Kehityskohteet-valinnalla jokainen pelaa kerran linjalla, jonka taito on hänen kehityskohteensa. Taulukossa näkyy jokaisen pelaajan paikka jaksoittain (MV, P, KK, H tai – vaihdossa) sekä kenttä- ja maalivahtiminuutit. Napauta ruutua ja valitse toinen pelaaja, niin he vaihtavat paikkaa siinä jaksossa. Jos muutat valintoja käsin tehtyjen vaihtojen jälkeen, suunnitelma lasketaan uudelleen; Kumoa palauttaa edellisen. Kenttä-näkymä (yläreunan valinta Taulukko / Kenttä) simuloi pelin kulun: pelaajat liikkuvat paikoilleen, vaihtoon tulevat ja menevät korostuvat, aikaa voi nopeuttaa ×1–×32, pysäyttää ja siirtää aikajanalta, ja alla näkyy seuraava vaihto (Sisään / Ulos). Hyökkäyssuunta on oikealle, joten vasenjalkaiset ovat linjan yläreunassa eli vasemmalla laidalla. Pelikello (Peluutus-näkymän yläreunassa; pelipäivänä myös kalenterissa ja Seuraava peli -kortissa) on koko ruudun näkymä puhelimelle pelin ajaksi: käynnistä kello pelin alkaessa, niin se näyttää peliajan ja jaksot aikajanana, ajan seuraavaan vaihtoon sekä vaihdot pareina (Ulos ⇄ Sisään ja uusi paikka) ja Paikka vaihtuu -nimet. Kentällä nyt näyttää kokoonpanon pelipaikan väreillä kuten Kenttä-näkymässä. Puhelin värisee ja piippaa 30 s ennen vaihtoa ja vaihtohetkellä, ja muistuttaa 20 s välein, kunnes painat Vaihto tehty. Myöhässä tehty vaihto ei siirrä seuraavia. Jos kaikki ei mahdu puhelimen ruutuun, näkymä tiivistyy itsestään, ja vaihtopelaajat näkyvät aina. Kellon voi pysäyttää (Tauko), näyttö pysyy päällä, ja kello jatkuu oikeasta ajasta, vaikka sovellus suljettaisiin välillä. Kaiutinpainikkeesta piippaukset saa pois ja kaarinuolesta kellon alkuun (vahvistus); iPhonen äänetön tila hiljentää ne, ja iPhone ei tue värinää. Tulosta-painike avaa valinnat: Suunnitelma PDF:nä (A4 vaaka; turnauksessa etusivu peleistä ja minuuteista, kenttä- ja maalivahtiaika omina sarakkeinaan, sekä jokaisesta pelistä oma sivu: aloituskokoonpano, vaihdot taulukkona minuutti kerrallaan, sisään tulevat pelipaikan värimerkillä, ulos lähtevät ja paikan vaihdot, sekä aikajana; pystysivulla osat tulevat allekkain), Penkkilista (vain numerot, nimet ja paikat jaksoittain) ja Jakokuva (yhdestä pelistä aloituskokoonpano ja vaihdot; nimet ovat oletuksena pois, jolloin näkyvät vain numerot, ja Näytä nimet -valinta muistetaan). Taitoja ei näy missään niistä, ja jokaisessa näkyy, milloin suunnitelmaa on viimeksi muutettu (Päivitetty pv.kk. klo hh.mm). Pelimuodoista 4v4 tarkoittaa kolmea kenttäpelaajaa ja maalivahtia.',
      'Mukana peleissä: kun päivässä on monta peliä, voit merkitä, missä peleissä kukin on mukana (peluutuksen Mukana peleissä -osio). Ota pois pelit, joissa pelaaja ei ole, esimerkiksi jos hän tulee vasta toiseen peliin. Hän saa oman osuutensa niistä peleistä, joissa hän on, eikä poissa oltua peliä hyvitetä muissa peleissä. Taulukossa näiden pelien kohdalla lukee Ei mukana, eikä pelaaja näy siinä pelissä vaihdossa pelikellossa, tulosteissa eikä kentällä. Myös kauden vertailu laskee vain omat pelit. Kesken pelipäivän voit muuttaa pelejä, jotka eivät ole vielä alkaneet; jos pelaaja tuleekin jo aiemmin, valitse pelikellosta Muutos ja Mukaan kesken päivän.',
      'Puoliaika: valitse peluutuksen Pelin pituus -osiosta 2 puoliaikaa ja puoliajan pituus (esim. 2 × 25 min). Valinta koskee kaikkia päivän pelejä, eikä sitä voi muuttaa kesken pelipäivän. Vaihdot suunnitellaan kummallekin puoliajalle erikseen, joten osa vaihdoista osuu puoliajalle, ja tauko katkaisee yhtäjaksoisen kenttä- ja vaihtoajan. Pelit-osiossa valitset toisen puoliajan maalivahdin: sama, toinen vuorotellen tai tietty pelaaja. Taulukossa puoliaika on paksu pystyviiva. Pelikello pysähtyy itse puoliajalle, näyttää tauon keston, puoliajalla tehtävät vaihdot ja toisen puoliajan aloittavan kokoonpanon, ja jatkuu, kun painat Aloita 2. puoliaika. Jos tuomari viheltää puoliajan ennen kuin kello on täynnä, valitse pelikellosta Muutos ja Puoliaika nyt.',
      'Peluutuksen taulukko: turnauksessa yläreunan valinnoilla näet kaikki pelit rinnakkain tai yhden pelin leveänä (valinta muistetaan laitteella). Yhden pelin näkymässä ruudussa on pelipaikan perässä laita hyökkäyssuuntaan katsottuna (V = vasen, K = keski, O = oikea). Laita tulee vahvemmasta jalasta ja käänteisestä laiturista. Napauta ruutua ja valitse Vasen, Keski tai Oikea, jos haluat pelaajan muualle: valinta koskee tätä jaksoa, ja linjan toinen pelaaja siirtyy vastapuolelle (merkki •). Koko peliin tai Kaikkiin peleihin vie saman laidan muihinkin jaksoihin; viimeisin valinta pätee. Käsin asetettu laita säilyy uudelleenlaskennassa, kun linjalla on samat pelaajat, ja Palauta kaikki laidat jalan mukaan poistaa valinnat. Vaihtoväli-osion Kaikki käyvät vaihdossa -valinnalla kukaan kenttäpelaaja ei pelaa koko peliä: jokainen on vaihdossa vähintään kerran joka pelissä, jos vaihtopelaajia riittää. Jos ei riitä, suunnitelman yläpuolella kerrotaan, ketkä pelaavat koko pelin. Samassa osiossa voi rajata, kuinka pitkään pelaaja on enintään yhtäjaksoisesti kentällä ja vaihdossa (esim. 10 min ja 10 min), jottei kukaan väsy liian pitkään kentällä tai istu puolta peliä vaihdossa. Raja koskee yhtä peliä kerrallaan eikä maalivahtia, ja se pysyy voimassa myös, kun loppupäivä lasketaan uudelleen. Jos raja ei ole mahdollinen pelaajamäärällä ja vaihtovälillä, suunnitelman yläpuolella kerrotaan, kenellä ja missä pelissä se ylittyy.',
      'Jaa ja tulosta (peluutuksen yläosa, puhelimella Jaa): Suunnitelma PDF:nä, Penkkilista, Pelit ja pelaajat sekä jakokuva. Pelit ja pelaajat on yksinkertainen lista ilman kokoonpanoa: aika, paikka, pelien ajat, kentät ja kesto sekä mukana olevat pelaajat. Sen saa myös tekstinä viestiryhmään, ja sen voi tehdä jo ennen suunnitelmaa.',
      'Tulosteet puhelimella: sovellus tekee valmiin PDF:n. Jaa tai tulosta avaa puhelimen jakovalikon, josta tiedoston voi lähettää, tallentaa tai tulostaa. PC:llä aukeaa selaimen tulostusikkuna. Sama koskee raportteja, pelikalenteria ja Jaa valmentajalle -koostetta.',
      'Valmentajan Pelipäivä-kortissa (kun tapahtumalla on peluutus) on lisäksi aloituskokoonpano minikentällä sekä Pelikello-, Peluutus- ja Taulu-painikkeet, ja käynnissä olevan pelin aika näkyy pelikellon mukaan. Ennen päivän ensimmäistä peliä kortissa on Paikalla?-rivi: napauta pelaajaa, jos hän ei tule, niin hänet merkitään poissa olevaksi ja koko päivän suunnitelma lasketaan uudelleen ilman häntä (uusi napautus ottaa takaisin mukaan; ilmoituksen Kumoa palauttaa edellisen). Rivi näyttää, montako on paikalla, ja sama merkintä näkyy peluutuksen Pelaajat-kohdassa. Pelipäivä alkaa, kun pelikello käynnistetään sinä päivänä; sen jälkeen rivi piiloutuu ja poissaolot merkitään pelikellon Muutos-painikkeesta. Pelin aikana pelikellon Muutos-painikkeesta voi vaihtaa pelaajan heti, merkitä pelaajan pois loppupäiväksi (esim. loukkaantuminen) tai ottaa pelaajan mukaan kesken päivän: pelattu osa pysyy, ja loppupäivä lasketaan uudelleen. Jos maalivahti lähtee eikä vaihtopelaajia ole, maaliin siirtyy kenttäpelaaja (mieluiten maalivahdiksi merkitty) ja kentällä pelataan yhtä vähemmällä; maalivahdin voi vaihtaa kohdasta Vaihda nyt. Samoin kaikki peluutuksen valintojen muutokset koskevat käynnissä olevana päivänä vain loppupäivää, myös vaihtovälin muutos; Kumoa palauttaa edellisen. Päivä on käynnissä, kun pelikello on käynnistetty tänään; silloin peluutuksen valintojen ylälaidassa on keltainen huomautus. Sen Aloita päivä alusta -painike nollaa vahvistuksen jälkeen pelikellon ja pelatut minuutit (suunnitelma ei muutu, kesken päivän lähteneet jäävät poissaoleviksi), jolloin uudelleenlaskenta koskee taas koko päivää; Kumoa palauttaa ne. Kun selaat kellossa jo pelattuun peliin, Muutos ei ole käytössä. Vaihto tehty -kuittaukset kirjataan toteumaksi: peluutuksessa näkyy toteutuneet kenttäminuutit ja ero suunnitelmaan (+n / −n), ja seuraavan pelin alussa loppupäivä tasataan toteuman mukaan (ilmoitus ja Kumoa). Suunnitelman yläpalkin Lukitse-painike lukitsee valmiin suunnitelman, ettei vahingossa tehty napautus muuta sitä: lukittuna valinnat, taulukon vaihdot, Pohja, Aloita päivä alusta ja Pelipäivä-kortin Paikalla?-rivi eivät muuta suunnitelmaa, eikä pelikello tasaa sitä itsestään seuraavan pelin alussa. Pelinaikaiset muutokset (Vaihda nyt, pelaaja pois tai mukaan) tehdään lukittunakin pelikellon Muutos-painikkeesta. Lukitus avataan samasta painikkeesta tai Valinnat-osion Avaa lukitus -painikkeesta. Kausi-osion Tasaa kauden peliaikaa -valinnalla kenttäaikaa ja maalivahtivuoroja tasataan myös saman kauden aiempien pelattujen pelien yli; lista näyttää jokaisen peliajan (kenttä + maali) prosentteina tasaosuudesta, sama luku kuin Pelaajat-näkymän Kausi-kohdassa. Tasaus jakaa kenttäaikaa, ja maalivahtivuorot kiertävät erikseen. Pohja-painikkeesta aiemman peluutuksen pelaajat, painotukset, vaihtoväli, muodostelma ja muut valinnat voi käyttää uuden pohjana. Muistiinpanot-osioon voi kirjoittaa pelaajakohtaisia muistiinpanoja pelistä (enintään 400 merkkiä; puhelimen Takaisin-ele tallentaa keskeneräisen muistiinpanon, Peruuta ja Escape eivät); ne näkyvät pelaajan tiedoissa ja oman lapsen pelaajakortissa kohdassa Muistiinpanot peleistä, eivät jakokuvissa eivätkä tulosteissa. Peluutus synkronoituu laitteiden välillä: kuittaukset ja muistiinpanot eri laitteilta yhdistetään. Tulokset kirjataan samasta Pelipäivä-kortista pelirivien Kirjaa-painikkeilla. Tulokset-sivun pelilistan peliä napauttamalla sen tiedot avautuvat muokattaviksi; keltainen "Pelasi osan, minuutit puuttuvat" kertoo, ettei pelin peliaika ole kentällä-prosentissa ennen kuin minuutit tai Koko pelin / Ei on merkitty. Kun päivän pelit on pelattu, kortin Sulje pelipäivä -painike piilottaa kortin loppupäiväksi tällä laitteella ja lukitsee peluutuksen (ilmoituksen Kumoa tuo kortin takaisin). Pelatun päivän peluutuksen saa myöhemmin auki Tulokset-sivun Peluutus-painikkeesta; se avautuu lukittuna.',
      'Valmentajalle: seuraavan pelin painikkeissa kauden kortissa on Tee peluutus, kun peluutusta ei ole vielä tehty; kun suunnitelma on laskettu ja tallennettu, painike on Peluutus ✓ (erillistä kuittausta ei ole). Pelaajat ilman pelipaikkaa näkyvät määränä Pelaajat-painikkeessa (PC:llä välilehtien rivissä, puhelimella Joukkueet-näkymässä; Joukkueet-valinnassa on silloin oranssi piste). Aloituksen ajan kauden kortin alareunassa on Aloitus 1/3 · Jatka, joka avaa kolme askelta (joukkue, pelaajat, ensimmäinen peluutus); askeleet kuittautuvat itsestään, ja rivi poistuu, kun ne on tehty (tai Piilota opas).',
      'Taktiikkataulu (valmentajalle): avaa Jalkapallo-sivun Taulu-painikkeesta (puhelimella Lisää kalenteriin -painikkeen vieressä, PC:llä välilehtien rivissä). Jos tänään on peli, jolle on tehty peluutus, avautuu sen taulu; muulloin joukkueen oma taulu. Jos vaihtoehtoja on useita, sovellus kysyy, mikä avataan. Taulun saa auki myös pelikellosta, peluutuksesta, Pelipäivä-kortista ja joukkueen riviltä. Kentällä on oma kokoonpano numeroin ja pelipaikan värein (pelikellosta avattuna sillä hetkellä kentällä oleva, muuten valitun pelin kokoonpano), vaihtopelaajat kentän alla, pallo ja halutessa vastustaja (Vastustaja-painike). Vedä merkkiä siirtääksesi sitä; vaihtopelaajan voi vetää kentälle tai napauttaa, ja kentältä alas vedetty pelaaja palaa vaihtoon. Värit: keltainen maalivahti, sininen puolustus, vaaleanvihreä keskikenttä ja punainen hyökkäys. Kokoonpanon pelaajan väri tulee kokoonpanosta ja vaihdosta tuodun pelaajan väri hänelle ensimmäiseksi merkitystä pelipaikasta; harmaalla pelaajalla ei ole pelipaikkaa. Väri ei muutu, kun siirrät pelaajaa. Piirrä kentän tyhjään kohtaan: Kynä on vapaa viiva, Syöttö suora nuoli ja Juoksu katkoviivanuoli; värit valkoinen, keltainen ja punainen. Kumi poistaa viivan, jonka yli vedät, Kumoa peruu edellisen, Pyyhi viivat tyhjentää piirrokset. Vaihtoon siirtää kaikki omat pelaajat pois kentältä, ja Palauta vie kokoonpanon takaisin paikoilleen: pelin taulussa peluutuksen kokoonpanon (pelikellosta avattuna sen, joka on silloin kentällä) ja joukkueen omassa taulussa pelaajat heille merkityille pelipaikoille, numerojärjestyksessä. Taktiikat-painike avaa valmiit 5v5-kuviot: Avaus laitaan, Seinäsyöttö, Lyhyt kulma ja Vastahyökkäys. Toista näyttää kuvion alusta loppuun, Edellinen ja Seuraava vievät vaiheen kerrallaan, ja jokaisesta vaiheesta on lyhyt selitys. Keltainen nuoli on syöttö tai laukaus, valkoinen katkoviiva juoksu. Toinen laita näyttää saman kuvion peilattuna. Kuviossa liikkuvat ne pelaajat, jotka ovat taululla kentällä, paikkojensa mukaan: takimmainen on pakki, etummainen hyökkääjä ja reunimmaiset laitureita. Jos taululla ei ole maalivahtia, hänen merkissään lukee MV. Pelaajat-painikkeesta vaihdat, kuka on missäkin tehtävässä; valinta on voimassa, kunnes taulun pelaajat tai paikat muuttuvat. Taululle vie takaisin, ja oma taulu on ennallaan. Näkymä Koko, Hyökkäys tai Puolustus näyttää koko kentän tai sen pään (esim. kulmapotkuihin). Puhelimella pystyasennossa kenttä on pystyssä, hyökkäyssuunta ylös; näkymän valinta on kentän yläpuolella, piirtotyökalut nimineen kentän alla yhtenä palkkina (Väri-painike avaa värit palkin yläpuolelle) ja Kumoa, Vastustaja, Palauta ja Pyyhi niiden alla. Pelikellosta avattuna kello käy taustalla ja hälyttää normaalisti; taulun yläreunassa näkyy peliaika ja aika seuraavaan vaihtoon (keltainen ennen vaihtoa, punainen vaihtohetkellä), ja sen napautus palaa kelloon. Taulu säilyy pelikohtaisesti tällä laitteella, myös pelin jälkeen. Tilanteet-painikkeesta (kirjanmerkki) tallennat taulun nimellä, esim. Kulmapotku tai Aloitus, ja avaat sen myöhemmin missä tahansa saman joukkueen pelissä: poissa olevien pelaajien merkit jäävät pois ja muut ovat vaihdossa. Tilanteet ovat joukkueen ja siirtyvät synkronoinnissa toiselle laitteelle; sama nimi korvaa aiemman, ja poiston voi kumota. Jaa-painike tekee taulusta jakokuvan (nimet oletuksena pois). Ilman peliä taulun saa auki Joukkueet-näkymästä joukkueen rivin taulukuvakkeesta: joukkueen pelaajat asettuvat pelimuodon tavallisimpaan muodostelmaan, ja vapaa taulu säilyy joukkueelle tällä laitteella.',
    ],
  },
  {
    q: 'Voinko kokeilla sovellusta esimerkillä?',
    a: [
      'Kyllä: Asetukset → Esimerkkitila → Tutustu esimerkkiin (tai aloitusnäkymän painike). Esimerkissä on kaksi keksittyä lasta, koululainen jalkapalloilija ja alle kouluikäinen sisarus, ja heidän viikkonsa, pelinsä ja analyysinsä.',
      'Esimerkki on erillään omista tiedoistasi: voit kokeilla kaikkea, eikä mikään muutu omissa tiedoissa. Poistu esimerkistä -painike (puhelimessa yläreunassa, PC:llä sivupalkissa) palaa omiin tietoihin. Esimerkki luodaan joka kerta uudelleen tämän päivän mukaan, joten esimerkissä tehdyt muutokset (kuittaukset, kirjaukset, asetukset) eivät säily seuraavaan kertaan. Esimerkissä muutetut ulkoasuvalinnat palautetaan omiksi myös silloin, jos sovelluksen sulkee poistumatta esimerkistä. Synkronointi, varmuuskopiointi ja PC:n ilmoitukset eivät ole esimerkissä käytössä.',
      'Esimerkki näyttää samalta kuin oma sovelluksesi: Viikko-näkymän korttien järjestys ja valinnat, väriteema, lajien kuvat, fontti, tausta, vaalea tai tumma tila, pääkortin teema, viikon huomioiden valinnat ja laskenta-asetukset tulevat omista asetuksistasi esimerkkiin siirryttäessä.',
    ],
  },
  {
    q: 'Miten sovellus asennetaan?',
    a: [
      'Sovellus asennetaan selaimesta, ei sovelluskaupasta. Asennettuna se aukeaa omasta kuvakkeesta omaan ikkunaansa ja toimii myös ilman verkkoyhteyttä.',
      ...INSTALL_ORDER.map((p) => `${INSTALL_GUIDE[p].title}: ${INSTALL_GUIDE[p].steps.join(' ')} ${INSTALL_GUIDE[p].note}`),
      'Asetukset → Asennus ja ilmoitukset kertoo, onko sovellus asennettu tälle laitteelle.',
    ],
  },
  {
    q: 'Missä tiedot ovat ja miten ne siirtyvät?',
    a: [
      'Kaikki tiedot ovat vain tämän laitteen selaimessa; sovellus ei lähetä mitään mihinkään. Tee välillä varmuuskopio (Asetukset → Synkronointi ja varmuuskopio).',
      'PC:n ja puhelimen tiedot yhdistetään tiedostolla omassa pilvikansiossa (OneDrive tai iCloud).',
      'Yhdistämisessä uudempi muutos voittaa, joten laitteiden kellonajan kannattaa olla oikein. Jos toisen laitteen kello on yli 10 minuuttia edellä, synkronointi näyttää varoituksen (myös kohdassa Asetukset → Synkronointi ja varmuuskopio). Synkronoinnin jälkeen tehty muokkaus voittaa silti aina aiemman version.',
      'Varmuuskopion tuonti korvaa kaikki tämän laitteen tiedot. Siksi sovellus tallentaa ensin nykyiset tiedot varmuuskopioksi, ja tuonti tehdään vasta, kun tallennus onnistuu. Jos perut tallennuksen, mitään ei tuoda.',
    ],
  },
  {
    q: 'Mistä asetukset löytyvät?',
    a: [
      'Asetukset on jaettu kolmeen ryhmään. Henkilö: perustiedot, viikkorytmi, arkiliikunta, uni, jalkapallo ja Viikko-näkymä. Ne koskevat valittua henkilöä, ja henkilö vaihdetaan samoista nimistä kuin muuallakin (puhelimella yläreunasta, PC:llä sivupalkista). Koko perhe: lomat ja pyhäpäivät, tavoitteet ja lajit sekä profiilit. Tämä laite: ulkoasu ja äänet, synkronointi ja varmuuskopio, asennus ja ilmoitukset sekä tietosuoja ja poisto.',
      'Unen, jalkapallon ja Viikko-näkymän valinnat tallentuvat heti. Perustiedoissa painetaan Tallenna; jos se unohtuu, sovellus kysyy ennen poistumista.',
    ],
  },
  {
    q: 'Miten ulkoasua muutetaan?',
    a: [
      'Asetukset → Ulkoasu ja äänet: vaalea tai tumma tila, väriteema, lajien kuvat, fontti ja tausta. Muutos näkyy heti. PC:n Viikko-näkymän pääkortissa näkyy kuluvalla viikolla seuraava kerta, jolla on kellonaika, ja aika sen alkuun. Kortin väri ja kuvio (kaaret, aallot, pisteet tai kenttäviivat) valitaan henkilökohtaisesti kortin alakulman paletista tai kohdassa Asetukset → Viikko-näkymä.',
      'Lajien kuvissa on kuusi tyyliä (Asetukset → Ulkoasu ja äänet → Lajien kuvat): Emoji (oletus), Kaksivärinen, Viivapiirros, Väriruudut (ruudun väri kertoo lajin tyypin), Sarjakuva ja Tarra. Itse lisättyjen lajien emojit ja omat kuvat pysyvät ennallaan.',
      'Väriteema, lajien kuvat ja fontti koskevat vain sitä laitetta, jolla ne valitaan: puhelimella ja PC:llä voi olla eri ulkoasu.',
    ],
  },
  {
    q: 'Miksi teksteissä näkyy pystyviiva tietokoneella?',
    a: [
      'Viiva on selaimen tekstikohdistin. Se tulee näkyviin, kun selaimen tekstikohdistintila on mennyt päälle, yleensä vahingossa F7-näppäimestä. Paina F7 uudelleen (joillain kannettavilla Fn + F7), niin viiva häviää. Asetus on selaimen eikä sovelluksen, joten se koskee kaikkia sivuja.',
    ],
  },
  {
    q: 'Voiko PC:n sivupalkin pienentää?',
    a: [
      'Kyllä. Sivupalkin yläreunan nuoli (tai Ctrl+B) pienentää palkin pelkiksi kuvakkeiksi, ja sisältö saa enemmän tilaa. Sivujen nimet näkyvät kuvakkeiden alla, muiden kuvakkeiden nimet, kun viet hiiren niiden päälle. Matalassa ikkunassa nimet jäävät pois, jotta kaikki mahtuu. Profiilit näkyvät kuvina (valitulla on rengas), ja kuittaamattomien kertojen määrä pienenä numerona. Alin nuoli (tai Ctrl+B) suurentaa palkin takaisin. Valinta muistetaan tällä laitteella.',
      'Kun tilaa on riittävästi (pienennetty palkki tai iso näyttö), kuukausikalentereissa valittu päivä näkyy kalenterin vieressä (Jalkapallossa sen alla myös Odottaa tulosta), kalenterin ruuduissa nimet kahdella rivillä ja neljä tapahtumaa, viikon päiväkortit kahdessa sarakkeessa ja Analyysin kortit kolmessa palstassa.',
      'PC:llä muokkausikkunat (esimerkiksi kerran, merkinnän tai pelin tiedot) aukeavat ruudun oikeaan reunaan, jolloin näkymä jää vasemmalle näkyviin. Ikkuna sulkeutuu ruksista, Esc-näppäimellä tai napsauttamalla sen ulkopuolelle.',
      'Viikko-näkymän Päivät-kortin Koko perhe -valinta (PC) näyttää kaikkien profiilien viikon rinnakkain: päivät riveinä ja profiilit sarakkeina. Keltainen rivi kertoo, että eri lasten menot ovat samaan aikaan. Valitun profiilin rivistä avautuu kerta, toisen profiilin rivi vaihtaa profiilin. Valinnan ollessa päällä sivulla näkyy vain perheen taulukko; yhden profiilin yhteenveto, kaaviot ja tunnit palaavat, kun valinnan ottaa pois.',
      'Perhenäkymiin mahtuu siististi rajallinen määrä profiileja: Koko perheen viikkoon 4 ja kalentereihin 6. Jos profiileja on enemmän, näkymän yläpuolelle tulee Näytä-rivi, josta valitset näytettävät (valittu profiili on aina mukana). Valinta muistetaan tällä laitteella.',
    ],
  },
];

type View = 'help' | 'privacy' | 'news';
const VIEW_TITLE: Record<View, string> = { help: 'Ohje', privacy: 'Tietosuoja', news: 'Mitä uutta' };

export function HelpSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const [view, setView] = useState<View>('help');
  const close = () => {
    onClose();
    setView('help');
  };
  const latest = CHANGELOG[0];
  return (
    <Sheet open={open} onClose={close} title={VIEW_TITLE[view]} wide={view === 'news'}>
      {view !== 'help' && (
        <button type="button" onClick={() => setView('help')} className="mb-3 min-h-9 rounded-lg px-1 text-sm font-semibold text-green-800 hover:underline">
          Takaisin ohjeeseen
        </button>
      )}
      {view === 'privacy' && <PrivacyContent />}
      {view === 'news' && <ReleaseNotes />}
      {view === 'help' && (
      <>
      {/* Anna palautetta (3.12.2026): sähköposti valmiilla rungolla, ks. feedback.ts. */}
      <div className="card-sunk mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--surface)] text-green-800">
          <IconComment size="1.1rem" />
        </span>
        <span className="min-w-0 flex-1 basis-48">
          <b className="block text-sm font-semibold text-slate-900">Anna palautetta</b>
          <span className="block text-sm leading-snug text-slate-600">Mikä toimii, mikä ei, mitä toivoisit? Jokainen viesti luetaan.</span>
        </span>
        <Button variant="secondary" onClick={openFeedback}>
          Kirjoita palaute
        </Button>
      </div>
      <ul className="space-y-2">
        {TOPICS.map((t, i) => (
          <li key={t.q} className="rounded-xl ring-1 ring-slate-200">
            <button
              type="button"
              className="flex w-full items-center justify-between gap-2 px-3 py-3 text-left text-sm font-medium text-slate-900"
              onClick={() => setOpenIdx(openIdx === i ? null : i)}
              aria-expanded={openIdx === i}
            >
              {t.q}
              <span className="text-slate-400" aria-hidden>
                {openIdx === i ? '−' : '+'}
              </span>
            </button>
            {openIdx === i && (
              <div className="space-y-2 px-3 pb-3 text-sm text-slate-700">
                {t.a.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 pt-4 text-sm">
        <span className="text-slate-500">
          Versio {APP_VERSION}, julkaistu {latest.date}
        </span>
        <button type="button" onClick={() => setView('news')} className="min-h-9 font-semibold text-green-800 hover:underline">
          Mitä uutta
        </button>
        <button type="button" onClick={() => setView('privacy')} className="min-h-9 font-semibold text-green-800 hover:underline">
          Tietosuoja
        </button>
        {/* Instagram (8.12.2026): vinkit ja uudet ominaisuudet. */}
        <a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-green-800 hover:underline"
          aria-label={`Instagram ${INSTAGRAM_HANDLE} (avautuu uuteen ikkunaan)`}
        >
          <IconInstagram size="1.05rem" />
          Instagram
        </a>
      </div>
      </>
      )}
    </Sheet>
  );
}
