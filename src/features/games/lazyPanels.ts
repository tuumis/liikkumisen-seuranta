// Valmentajan koko ruudun näkymät omina osinaan (1.1.218): ladataan taustalla käynnistyksen jälkeen (App).

import { lazyPanel } from '../../ui/lazyPanel';

export const LineupView = lazyPanel(() => import('./LineupView').then((m) => m.LineupView));
export const GameClock = lazyPanel(() => import('./GameClock').then((m) => m.GameClock));
export const TacticsBoard = lazyPanel(() => import('./TacticsBoard').then((m) => m.TacticsBoard));
export const PlayersPanel = lazyPanel(() => import('./PlayersPanel').then((m) => m.PlayersPanel));

export const preloadCoachPanels = () => Promise.allSettled([LineupView, GameClock, TacticsBoard, PlayersPanel].map((p) => p.preload()));
