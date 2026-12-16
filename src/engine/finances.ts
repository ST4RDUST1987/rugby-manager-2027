import infra from '../data/infra.json';
import { meur } from '../format';
import { tr } from '../i18n';
import type { LeagueId } from './season';

export interface Bilan { annee: string; revenus: number; charges: number; resultat: number }
export interface Fin { club: string; structure: number; tresorerie: number; facteur: number; historique: Bilan[] }

export const budgetBase = (club: string) => ((infra as Record<string, { budget?: number }>)[club]?.budget ?? 12) * 1e6;
export const budgetOf = (club: string, facteur = 1) => budgetBase(club) * facteur;

// Répartition des produits (comme la maquette : sponsoring 40 %, droits TV 24 %, billetterie 21 %, boutique et restauration 10 %, autres 5 %).
export const PRODUITS: [string, number][] = [['Sponsoring et partenariats', 0.40], ['Droits TV et ligue', 0.24], ['Billetterie', 0.21], ['Boutique et restauration', 0.10], ['Autres produits', 0.05]];
export const produits = (budget: number) => PRODUITS.map(([nom, part]) => ({ nom, montant: budget * part }));

// Charges variables : elles suivent la masse salariale et le staff. La structure (stade, déplacements, formation, divers) est fixée au départ.
const SOCIALES = 0.35, STAFF_CHARGES = 1.4;
// Le centre de formation n'en fait plus partie : son entretien est une charge à part (coutCentre), ajoutée à la structure.
const STRUCT: [string, number][] = [['Infrastructures et stade', 0.46], ['Déplacements et logistique', 0.20], ['Divers', 0.34]];
// Entretien annuel du centre de formation selon sa note (1 à 5, infra.json ; 3 par défaut).
const COUT_CENTRE = [60000, 150000, 300000, 500000, 800000];
export const coutCentre = (club: string) => COUT_CENTRE[Math.min(5, Math.max(1, Math.round((infra as Record<string, { formation?: number }>)[club]?.formation ?? 3))) - 1];
export function charges(payroll: number, staff: number, structure: number, club: string) {
  return [
    { nom: 'Masse salariale des joueurs', montant: payroll },
    { nom: 'Charges sociales et autres rémunérations', montant: payroll * SOCIALES },
    { nom: 'Staff', montant: staff * STAFF_CHARGES },
    { nom: 'Centre de formation', montant: coutCentre(club) },
    ...STRUCT.map(([nom, part]) => ({ nom, montant: structure * part })),
  ];
}
export const total = (l: { montant: number }[]) => l.reduce((s, x) => s + x.montant, 0);

// Premier calcul : la structure est choisie pour que la saison de départ dégage environ 2 % du budget.
export function initFin(club: string, payroll: number, staff: number): Fin {
  const b = budgetBase(club);
  const structure = Math.max(0.15 * b, b * 0.98 - payroll * (1 + SOCIALES) - staff * STAFF_CHARGES - coutCentre(club));
  return { club, structure, tresorerie: Math.round(b * 0.1), facteur: 1, historique: [] };
}

// Bilan de fin de saison : le classement fait varier les produits de +6 % (champion) à -6 % (dernier).
export function bilanSaison(fin: Fin, annee: string, payroll: number, staff: number, rang: number, nbClubs: number): { fin: Fin; bilan: Bilan } {
  const rev = budgetOf(fin.club, fin.facteur) * (1.06 - (0.12 * (rang - 1)) / Math.max(1, nbClubs - 1));
  const ch = total(charges(payroll, staff, fin.structure, fin.club));
  const bilan = { annee, revenus: Math.round(rev), charges: Math.round(ch), resultat: Math.round(rev - ch) };
  return { fin: { ...fin, tresorerie: fin.tresorerie + bilan.resultat, historique: [...fin.historique, bilan] }, bilan };
}

// Plafond salarial selon le championnat (null = pas de plafond). k = nombre de saisons déjà jouées.
export function plafond(league: LeagueId | undefined, budget: number, k: number): { montant: number; regle: string } | null {
  if (league === 'top14') return { montant: (11.0 + 0.1 * Math.min(k, 3)) * 1e6, regle: tr('Salary cap Top 14') };
  if (league === 'prod2') return { montant: 0.52 * budget, regle: tr('52 % des produits (Pro D2)') };
  if (league === 'prem') return { montant: 7.4e6, regle: tr('Salary cap Premiership ({montant})', { montant: meur(7.4e6) }) };
  return null;
}
