// Pelaajakortin jakokuva (1.12.2026): samat muodot, tyylit ja värit kuin tuloskuvassa. Lapsen kuva ja
// nimi ovat aina oletuksena pois; ilman niitä kuvassa on seuran logo ja joukkueen nimi.

import { useEffect, useMemo, useState } from 'react';
import { POSITION_LABEL } from '../../domain/football';
import { displayTeamName } from '../../domain/opponent';
import { playerCardCareer, playerCardTiles, type PlayerCardStats } from '../../domain/playerCard';
import type { Profile } from '../../domain/types';
import { Switch } from '../settings/DesktopSection';
import { ALL_SHARE_STYLES, loadImage } from '../share/drawResult';
import { drawPlayerCardImage, type PlayerCardImage } from '../share/drawPlayerCard';
import { ShareImageSheet, type RenderOptions } from '../share/ShareSheet';

const STYLES = ALL_SHARE_STYLES.filter((s) => s !== 'brand');

export function PlayerCardShare({
  open,
  onClose,
  profile,
  card,
  logo,
  showGoals,
}: {
  open: boolean;
  onClose: () => void;
  profile: Profile;
  card: PlayerCardStats;
  logo?: string;
  showGoals: boolean;
}) {
  const [showPhoto, setShowPhoto] = useState(false);
  const [showName, setShowName] = useState(false);
  useEffect(() => {
    if (open) {
      // Lapsen tiedot aina oletuksena pois.
      setShowPhoto(false);
      setShowName(false);
    }
  }, [open]);

  const image = useMemo<PlayerCardImage>(
    () => ({
      season: card.season,
      name: showName ? profile.name : undefined,
      number: profile.shirtNumber,
      team: card.team ? displayTeamName(card.team) : undefined,
      positions: card.positions.map((p) => [POSITION_LABEL[p.position], `${Math.round(p.share * 100)} %`]),
      tiles: playerCardTiles(card, showGoals),
      career: playerCardCareer(card, showGoals) || undefined,
    }),
    [card, showName, showGoals, profile.name, profile.shirtNumber],
  );
  const photo = showPhoto ? profile.photo : undefined;
  const renderKey = JSON.stringify([image, (logo ?? '').length, (photo ?? '').length]);
  const render = async (o: RenderOptions) => {
    const [logoImg, photoImg] = await Promise.all([loadImage(logo), loadImage(photo)]);
    return drawPlayerCardImage(image, { ...o, logo: logoImg, photo: photoImg });
  };
  const fileName = `${`pelaajakortti-${card.season}`.toLocaleLowerCase('fi').replace(/[^\p{L}\p{N}]+/gu, '-')}.png`;

  return (
    <ShareImageSheet
      open={open}
      onClose={onClose}
      title="Jaa pelaajakortti"
      alt="Pelaajakortin esikatselu"
      teamName={card.team}
      render={render}
      renderKey={renderKey}
      fileName={fileName}
      styles={STYLES}
      prefsKey="playerCardSharePrefs"
    >
      {profile.photo && <Switch on={showPhoto} onChange={setShowPhoto} label="Näytä kuva" text="Ilman kuvaa kuvassa on seuran logo." />}
      <Switch
        on={showName}
        onChange={setShowName}
        label={`Näytä nimi (${profile.name})`}
        text="Kuva on julkinen, kun jaat sen. Lapsen kuva ja nimi näkyvät vain, kun valitset ne. Ilman nimeä otsikkona on joukkue."
      />
    </ShareImageSheet>
  );
}
