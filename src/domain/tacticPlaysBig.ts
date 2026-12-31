// Valmiit 7v7- ja 8v8-kuviot (1.1.271). 7v7 pelataan muodolla 2-3-1 ja 8v8 muodolla 3-3-1; vastustajalla on sama
// muoto. Paikat on hiottu laskemalla: merkit irti toisistaan, syöttö ei kulje vastustajan läpi eikä vastaanottaja ole
// paitsiossa (tacticPlays.test). Koordinaatit kuten tacticPlays-tiedostossa.

import type { TacticPlay } from './tacticPlays';

export const BIG_PLAYS: TacticPlay[] = [
  {
    id: '7-build-wide',
    name: 'Avaus laitaan',
    intro: 'Maalivahdilla on pallo. Avataan laidan kautta, ja keskikenttä tulee avuksi.',
    start: { gk: [9, 40], lb: [30, 18], rb: [29, 53], left: [63, 7], mid: [53, 38], right: [69, 67], fwd: [92, 36], o1: [140, 39], o2: [109, 26], o3: [108, 50], o4: [81, 17], o5: [67, 39], o6: [81, 62], o7: [43, 30] },
    ball: 'gk',
    steps: [
      { text: 'Oikea pakki siirtyy leveälle, ja maalivahti syöttää hänelle.', move: { rb: [31, 67], o7: [43, 51], o6: [81, 62] }, ball: 'rb' },
      { text: 'Laituri tulee vastaan ja saa syötön.', move: { right: [56, 70], o6: [69, 64], o5: [62, 45], lb: [35, 28] }, ball: 'right' },
      { text: 'Laituri syöttää heti keskikentälle ja lähtee juoksuun.', move: { mid: [58, 56], right: [80, 71], o6: [71, 57], o5: [66, 44] }, ball: 'mid' },
      { text: 'Keskikenttä syöttää laiturin juoksuun.', move: { right: [109, 70], fwd: [105, 34], o3: [116, 55], o6: [82, 52] }, ball: 'right' },
      { text: 'Hyökkääjä juoksee maalin eteen ja saa syötön.', move: { fwd: [126, 37], left: [115, 16], o2: [122, 26], o3: [116, 56], o1: [142, 44] }, ball: 'fwd' },
      { text: 'Laukaus maaliin.', move: {}, ball: { goal: [148.2, 36] } },
    ],
  },
  {
    id: '7-switch',
    name: 'Puolen vaihto',
    intro: 'Vastustaja on tiiviinä oikealla. Pallo kierrätetään pakkien kautta vasemmalle, jossa on tilaa.',
    start: { gk: [13, 39], lb: [44, 22], rb: [45, 56], left: [72, 9], mid: [66, 43], right: [79, 67], fwd: [98, 46], o1: [140, 40], o2: [112, 33], o3: [112, 56], o4: [83, 30], o5: [78, 47], o6: [91, 63], o7: [61, 56] },
    ball: 'right',
    steps: [
      { text: 'Edessä ei ole tilaa, joten laituri syöttää taakse pakille.', move: { rb: [46, 61], right: [80, 68], o6: [88, 60], o7: [62, 52] }, ball: 'rb' },
      { text: 'Pakki syöttää heti toiselle pakille.', move: { lb: [42, 27], o7: [56, 49], o5: [77, 49], o4: [78, 28] }, ball: 'lb' },
      { text: 'Vasen laituri on leveällä vapaana ja saa pallon.', move: { left: [79, 9], o4: [77, 24], o7: [55, 40] }, ball: 'left' },
      { text: 'Laituri kuljettaa kohti maalia, ja muut juoksevat maalin eteen.', move: { left: [102, 16], fwd: [110, 46], right: [105, 66], mid: [87, 40], o2: [118, 23], o4: [91, 26], o3: [116, 54] }, ball: 'left' },
      { text: 'Syöttö hyökkääjälle maalin eteen.', move: { fwd: [127, 38], right: [127, 60], o2: [116, 19], o3: [125, 49], o1: [141, 36] }, ball: 'fwd' },
      { text: 'Laukaus maaliin.', move: {}, ball: { goal: [148.2, 42] } },
    ],
  },
  {
    id: '7-corner',
    name: 'Kulmapotku',
    intro: 'Kulmapotku. Muut vievät vartijat maalin eteen, ja keskikenttä tulee vapaaseen tilaan.',
    start: { gk: [29, 39], lb: [90, 28], rb: [104, 59], left: [116, 20], mid: [107, 42], right: [144, 71], fwd: [124, 47], o1: [143, 39], o2: [136, 28], o3: [134, 40], o4: [124, 34], o5: [116, 50], o6: [128, 60], o7: [96, 42] },
    ball: 'right',
    steps: [
      { text: 'Hyökkääjä juoksee etutolpalle ja vasen laituri takatolpalle. Vartijat seuraavat.', move: { fwd: [139, 54], o3: [134, 47], left: [131, 21], o4: [128, 31], o5: [118, 54] }, ball: 'right' },
      { text: 'Keskikenttä juoksee vapaaseen tilaan, ja kulma annetaan hänelle.', move: { mid: [120, 42], o5: [118, 54], o1: [143, 44] }, ball: 'mid' },
      { text: 'Laukaus maaliin.', move: {}, ball: { goal: [148.2, 36] } },
    ],
  },
  {
    id: '7-counter',
    name: 'Vastahyökkäys',
    intro: 'Keskikenttä on juuri riistänyt pallon. Vastustaja on ylhäällä, joten hyökätään heti.',
    start: { gk: [10, 39], lb: [27, 22], rb: [26, 58], left: [44, 12], mid: [40, 43], right: [46, 66], fwd: [70, 39], o1: [136, 40], o2: [86, 24], o3: [88, 50], o4: [57, 24], o5: [52, 54], o6: [62, 61], o7: [34, 30] },
    ball: 'mid',
    steps: [
      { text: 'Keskikenttä syöttää heti ylös hyökkääjälle, ja laiturit lähtevät juoksuun.', move: { fwd: [71, 39], left: [63, 9], right: [64, 70], o3: [87, 48] }, ball: 'fwd' },
      { text: 'Hyökkääjä syöttää laiturin juoksuun.', move: { right: [92, 68], left: [86, 11], mid: [61, 38], o3: [96, 54], o2: [97, 28] }, ball: 'right' },
      { text: 'Laituri kuljettaa kohti maalia, ja muut juoksevat mukana.', move: { right: [112, 63], left: [108, 14], fwd: [98, 39], o3: [117, 50], o2: [113, 30], o1: [139, 42] }, ball: 'right' },
      { text: 'Kun pakki tulee pallolle, syöttö vapaalle laiturille.', move: { left: [129, 24], fwd: [111, 41], o3: [116, 52], o2: [119, 36], o1: [141, 42] }, ball: 'left' },
      { text: 'Laukaus maaliin.', move: {}, ball: { goal: [148.2, 35.5] } },
    ],
  },
  {
    id: '8-build-middle',
    name: 'Avaus keskeltä',
    intro: 'Maalivahdilla on pallo. Avataan topparin ja keskikentän kautta.',
    start: { gk: [10, 38], lb: [31, 16], def: [26, 39], rb: [31, 66], left: [64, 10], mid: [45, 47], right: [64, 68], fwd: [94, 37], o1: [140, 39], o2: [109, 15], o3: [112, 40], o4: [108, 60], o5: [75, 18], o6: [66, 41], o7: [78, 62], o8: [43, 33] },
    ball: 'gk',
    steps: [
      { text: 'Toppari irtoaa vastustajan hyökkääjästä, ja maalivahti syöttää hänelle.', move: { def: [25, 52], o8: [37, 42] }, ball: 'def' },
      { text: 'Keskikenttä tulee vastaan ja saa syötön.', move: { mid: [46, 59], o6: [57, 48], o8: [36, 42] }, ball: 'mid' },
      { text: 'Hyökkääjä laskeutuu avuksi, ja keskikenttä syöttää hänelle.', move: { fwd: [80, 42], o3: [94, 41], o6: [58, 46], right: [75, 70], o7: [81, 59] }, ball: 'fwd' },
      { text: 'Hyökkääjä syöttää laiturin juoksuun.', move: { right: [108, 68], o7: [86, 60], o4: [115, 56], left: [89, 11], o3: [98, 36] }, ball: 'right' },
      { text: 'Vasen laituri juoksee maalin eteen, ja oikea laituri syöttää hänelle.', move: { left: [134, 34], fwd: [106, 44], o2: [120, 16], o3: [116, 34], o4: [115, 56], o1: [141, 43] }, ball: 'left' },
      { text: 'Laukaus maaliin.', move: {}, ball: { goal: [148.2, 36] } },
    ],
  },
  {
    id: '8-overlap',
    name: 'Laitapakin nousu',
    intro: 'Oikea pakki juoksee laiturin ohi ulkokautta, jolloin laidalla on kaksi yhtä vastaan.',
    start: { gk: [14, 39], lb: [43, 15], def: [40, 40], rb: [52, 68], left: [78, 10], mid: [66, 40], right: [83, 66], fwd: [105, 38], o1: [140, 38], o2: [116, 21], o3: [117, 38], o4: [114, 58], o5: [88, 20], o6: [79, 42], o7: [95, 65], o8: [53, 28] },
    ball: 'mid',
    steps: [
      { text: 'Keskikenttä syöttää oikealle laiturille, ja oikea pakki lähtee juoksuun.', move: { right: [80, 66], rb: [64, 70], mid: [66, 44], o6: [79, 48], o7: [92, 61] }, ball: 'right' },
      { text: 'Laituri kuljettaa keskelle ja vie vartijan mukanaan. Pakki juoksee ulkokautta ohi.', move: { right: [88, 53], rb: [90, 71], o7: [98, 51], o6: [79, 46] }, ball: 'right' },
      { text: 'Laituri syöttää pakin juoksuun.', move: { rb: [110, 69], o4: [116, 54], left: [100, 12], o7: [98, 50] }, ball: 'rb' },
      { text: 'Hyökkääjä juoksee maalin eteen, ja pakki syöttää hänelle.', move: { fwd: [124, 41], left: [114, 12], o3: [122, 31], o4: [114, 58], o1: [142, 45] }, ball: 'fwd' },
      { text: 'Laukaus maaliin.', move: {}, ball: { goal: [148.2, 36] } },
    ],
  },
  {
    id: '8-short-corner',
    name: 'Lyhyt kulma',
    intro: 'Kulmapotku. Muut vievät vartijat maalin eteen, joten lähelle jää tilaa.',
    start: { gk: [33, 39], lb: [92, 26], def: [116, 31], rb: [107, 60], left: [109, 16], mid: [102, 39], right: [144, 71], fwd: [119, 44], o1: [143, 39], o2: [135, 28], o3: [134, 40], o4: [134, 54], o5: [123, 24], o6: [111, 41], o7: [121, 57], o8: [93, 39] },
    ball: 'right',
    steps: [
      { text: 'Oikea pakki tulee lähelle, ja kulman antaja syöttää hänelle.', move: { rb: [125, 68], o7: [122, 58], o4: [135, 56] }, ball: 'rb' },
      { text: 'Toppari ja hyökkääjä juoksevat maalille ja vievät vartijat. Pakki syöttää keskikentälle.', move: { mid: [106, 55], def: [131, 31], fwd: [130, 49], o3: [138, 46], o6: [117, 42], o2: [137, 24] }, ball: 'mid' },
      { text: 'Keskikenttä syöttää vapaalle vasemmalle laiturille.', move: { left: [120, 36], o6: [112, 43], o5: [127, 23], o1: [143, 34] }, ball: 'left' },
      { text: 'Laukaus maaliin.', move: {}, ball: { goal: [148.2, 41] } },
    ],
  },
  {
    id: '8-counter',
    name: 'Vastahyökkäys',
    intro: 'Toppari on juuri riistänyt pallon. Vastustaja on ylhäällä, joten hyökätään heti.',
    start: { gk: [10, 39], lb: [26, 16], def: [23, 38], rb: [28, 63], left: [47, 14], mid: [43, 45], right: [49, 68], fwd: [71, 36], o1: [136, 39], o2: [88, 19], o3: [92, 37], o4: [88, 57], o5: [58, 23], o6: [59, 38], o7: [62, 61], o8: [36, 27] },
    ball: 'def',
    steps: [
      { text: 'Toppari syöttää heti keskikentälle.', move: { mid: [41, 52], o6: [54, 43], left: [52, 10], right: [53, 71] }, ball: 'mid' },
      { text: 'Keskikenttä syöttää ylös hyökkääjälle, ja laiturit lähtevät juoksuun.', move: { fwd: [73, 46], left: [72, 9], right: [74, 70], o3: [89, 42], o7: [63, 62] }, ball: 'fwd' },
      { text: 'Hyökkääjä kuljettaa keskeltä, ja laiturit juoksevat leveällä.', move: { fwd: [92, 42], left: [98, 10], right: [98, 67], mid: [62, 49], o3: [110, 43], o2: [102, 26], o4: [106, 55] }, ball: 'fwd' },
      { text: 'Kun pakki tulee pallolle, syöttö vapaalle laiturille.', move: { left: [126, 20], fwd: [103, 42], right: [119, 64], o2: [114, 40], o3: [114, 49], o1: [140, 39] }, ball: 'left' },
      { text: 'Laukaus maaliin.', move: {}, ball: { goal: [148.2, 37.5] } },
    ],
  },
];
