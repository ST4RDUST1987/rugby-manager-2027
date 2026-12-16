import { useCallback } from 'react';
import { absenceOf, formeDe, libelleForme, retour, roundIndex, type Absence, type Etat } from '../engine/absences';
import type { Player } from '../data/types';
import { useGame } from '../save/GameContext';
import { useSeason } from './useSeason';

// Disponibilité et forme des joueurs pour la prochaine journée (état tiré au sort et enregistré dans la sauvegarde).
export function useDispo() {
  const { saison } = useSeason();
  const { game } = useGame();
  const R = roundIndex(saison);
  const etat = game.data.etat as Etat | undefined;
  const abs = useCallback((p: Pick<Player, 'id'>): Absence | null => absenceOf(etat, p.id, R), [R, etat]);
  const forme = useCallback((p: Pick<Player, 'id'>) => formeDe(etat, p.id), [etat]);
  const joursRestants = useCallback((p: Pick<Player, 'id'>) => { const a = absenceOf(etat, p.id, R); return a ? retour(a) - R : 0; }, [R, etat]);
  return { R, abs, formeDe: forme, libelleForme, joursRestants };
}
