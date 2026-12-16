import { useMemo } from 'react';
import { standings } from '../engine/season';
import type { Fin } from '../engine/finances';
import type { Promu } from '../engine/formation';
import { objectifSaison, objectifsSecondaires, type Ultimatum } from '../engine/vision';
import { useGame } from '../save/GameContext';
import { useSeason } from './useSeason';

// Objectif principal, objectifs secondaires, points au classement et ultimatum en cours.
export function useObjectifs() {
  const { club, league, saison, finie } = useSeason();
  const { game } = useGame();
  const k = ((game.data.historique as unknown[] | undefined) ?? []).length;
  return useMemo(() => {
    if (!league) return null;
    const rows = standings(league, saison.resultats[league.id]);
    const mine = rows.find((r) => r.club === club);
    const principal = objectifSaison(club, league);
    const fin = game.data.finances as Fin | undefined;
    const promus = ((game.data.promus as Promu[] | undefined) ?? []).filter((p) => p.k === k).length;
    const secondaires = objectifsSecondaires({ niveau: principal.niveau, tresorerie: fin && fin.club === club ? fin.tresorerie : null, promus, pf: mine?.pf ?? 0, joues: mine?.j ?? 0, finie });
    const u = game.data.ultimatum as Ultimatum | undefined;
    return { principal, secondaires, rang: rows.findIndex((r) => r.club === club) + 1, pts: mine?.pts ?? 0, ultimatum: u && u.k === k ? u : undefined, journee: saison.journee };
  }, [league, saison, club, game.data.finances, game.data.promus, game.data.ultimatum, k, finie]);
}
