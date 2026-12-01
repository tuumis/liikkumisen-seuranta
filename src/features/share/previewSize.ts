// Jakokuvan esikatselun enimmäiskorkeus (1.12.2026): enintään noin puolet näytöstä, mutta pienellä
// puhelimella vähemmän, jotta esikatselu ja alareunan painikkeet mahtuvat ilman vieritystä. Paneelin
// yläreuna on 10dvh:n kohdalla; otsikko, Kuva | Video -valinta ja painikkeet vievät noin 17rem.
export const PREVIEW_MAX_H = {
  story: 'max-h-[min(52dvh,calc(90dvh-17rem))]',
  post: 'max-h-[min(46dvh,calc(90dvh-17rem))]',
} as const;
