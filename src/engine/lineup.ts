import type { Player } from '../data/types';

export type Lineup = Record<number, number>; // n° de place -> id joueur
const FWD = ['Pilier', 'Talonneur', '2ème ligne', '3ème ligne'];
export const SLOT_POSTES: Record<number, string[]> = {
  1: ['Pilier'], 2: ['Talonneur'], 3: ['Pilier'], 4: ['2ème ligne'], 5: ['2ème ligne'], 6: ['3ème ligne'], 7: ['3ème ligne'], 8: ['3ème ligne'],
  9: ['Demi de mêlée'], 10: ['Ouverture'], 11: ['Ailier'], 12: ['Centre'], 13: ['Centre'], 14: ['Ailier'], 15: ['Arrière'],
  16: ['Talonneur'], 17: ['Pilier'], 18: ['Pilier'], 19: ['2ème ligne'], 20: ['3ème ligne'],
  21: [...FWD, 'Demi de mêlée', 'Ouverture'], 22: ['Centre', 'Ouverture'], 23: ['Arrière', 'Ailier', 'Centre'],
};
export const fits = (p: Player, n: number) => SLOT_POSTES[n].includes(p.poste);

// Meilleure composition possible : à chaque place, le meilleur joueur disponible au bon poste.
export function autoLineup(squad: Player[]): Lineup {
  const used = new Set<number>(); const l: Lineup = {};
  for (let n = 1; n <= 23; n++) {
    const best = squad.filter((p) => !used.has(p.id) && fits(p, n)).sort((a, b) => b.general - a.general)[0];
    if (best) { l[n] = best.id; used.add(best.id); }
  }
  return l;
}

// Remplace dans la composition les joueurs indisponibles (blessés, absents) par le meilleur joueur disponible au même poste.
export function lineupDispo(lineup: Lineup, dispo: Player[]): Lineup {
  const ids = new Set(dispo.map((p) => p.id));
  const out: Lineup = {}; const used = new Set<number>();
  for (const [n, id] of Object.entries(lineup)) if (ids.has(id)) { out[Number(n)] = id; used.add(id); }
  for (let n = 1; n <= 23; n++) {
    if (out[n] !== undefined) continue;
    const best = dispo.filter((p) => !used.has(p.id) && fits(p, n)).sort((a, b) => b.general - a.general)[0];
    if (best) { out[n] = best.id; used.add(best.id); }
  }
  return out;
}
