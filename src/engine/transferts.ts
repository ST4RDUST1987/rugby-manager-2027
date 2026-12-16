import type { Player } from '../data/types';
import { tr } from '../i18n';
import { budgetBase } from './finances';

// Un transfert est enregistré par identifiant de joueur ; il s'applique par-dessus l'évolution déterministe des joueurs.
export interface Transfert { id: number; nom: string; de: string; vers: string; k: number; frais: number; salaire: number; fin: number | null; pret?: 'titulaire' | 'remplacant' }

export const SANS_CLUB = 'Sans club';
export const EFFECTIF_MAX = 45;
export const EFFECTIF_MIN = 30;

// Indemnité de transfert : nulle pour un joueur libre, sinon un multiple du salaire qui grimpe avec le niveau.
export const indemnite = (p: Player) => (p.club === SANS_CLUB ? 0 : Math.round((p.salaire * (1 + Math.max(0, p.general - 10) * 0.5)) / 5000) * 5000);

export type Offre = 'standard' | 'genereuse';
export const salaireOffert = (p: Player, o: Offre) => Math.round((p.salaire * (p.club === SANS_CLUB ? (o === 'standard' ? 1 : 1.2) : o === 'standard' ? 1.1 : 1.3)) / 1000) * 1000;

export interface Contexte { club: string; payroll: number; plafond: number | null; tresorerie: number; effectif: number; effectifVendeur: number }

// Réponse à une offre : null = acceptée, sinon le motif du refus (texte dans la langue courante).
export function repondre(p: Player, o: Offre, c: Contexte): string | null {
  const salaire = salaireOffert(p, o);
  const frais = indemnite(p);
  if (c.effectif >= EFFECTIF_MAX) return tr("Effectif complet ({n} joueurs maximum).", { n: EFFECTIF_MAX });
  if (c.plafond !== null && c.payroll + salaire > c.plafond) return tr('Cette signature dépasserait le plafond salarial.');
  if (frais > c.tresorerie) return tr('Trésorerie insuffisante pour verser l\'indemnité.');
  if (p.club !== SANS_CLUB) {
    if (c.effectifVendeur <= EFFECTIF_MIN) return tr('{club} refuse : son effectif serait trop réduit.', { club: p.club });
    if (budgetBase(c.club) < 0.8 * budgetBase(p.club) && o === 'standard') return tr('{nom} préfère rester à {club} : le projet de votre club est jugé moins ambitieux. Une offre généreuse pourrait le convaincre.', { nom: p.nom, club: p.club });
    if (budgetBase(c.club) < 0.5 * budgetBase(p.club)) return tr('{nom} refuse de quitter {club} pour un club de ce niveau.', { nom: p.nom, club: p.club });
  }
  return null;
}
