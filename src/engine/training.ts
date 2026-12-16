import type { Player } from '../data/types';
import infra from '../data/infra.json';

export type Intensite = 'legere' | 'normale' | 'intense';
export interface Programme { auto: boolean; theme: string; intensite: Intensite }
export interface Training { club: string; theme: string; intensite: Intensite; centre: number; coach?: number }

export const THEMES: Record<string, string[]> = {
  'Conquête': ['Mêlée', 'Touche', 'Rucking', 'Force', 'Puissance'],
  'Attaque': ['Passe', 'Vision du jeu', 'Skills', 'Accélération', 'Agilité', 'Vitesse'],
  'Défense': ['Plaquage', 'Positionnement', 'Anticipation', 'Courage', 'Agressivité'],
  'Physique': ['Endurance', 'Force', 'Puissance', 'Qualités physiques naturelles', 'Accélération'],
  'Jeu au pied': ['Jeu au pied', 'Transformation', 'Anticipation'],
};
export const INTENSITES: { value: Intensite; label: string; mult: number }[] = [
  { value: 'legere', label: 'Légère', mult: 0.5 },
  { value: 'normale', label: 'Normale', mult: 1 },
  { value: 'intense', label: 'Intense', mult: 1.6 },
];
export const DEFAULT_PROGRAMME: Programme = { auto: false, theme: 'Conquête', intensite: 'normale' };

// Effet du centre d'entraînement (note de 1 à 5 dans le fichier des clubs).
export const CENTRE_NIVEAUX = [
  { note: 1, mult: 0.6, desc: 'Installations très sommaires : progression lente.' },
  { note: 2, mult: 0.8, desc: 'Installations correctes.' },
  { note: 3, mult: 1.0, desc: 'Centre complet, suivi individuel limité.' },
  { note: 4, mult: 1.25, desc: 'Centre moderne, staff spécialisé.' },
  { note: 5, mult: 1.5, desc: 'Référence européenne.' },
];
export const centreOf = (club: string): number => (infra as Record<string, { centre: number }>)[club]?.centre ?? 3;
export const centreMult = (note: number) => CENTRE_NIVEAUX[Math.max(1, Math.min(5, note)) - 1].mult;

const BASE = 0.45; // gain annuel moyen d'une capacité ciblée, avant intensité et centre
export const gainParCapacite = (t: Pick<Training, 'intensite' | 'centre' | 'coach'>) => BASE * (INTENSITES.find((i) => i.value === t.intensite)?.mult ?? 1) * centreMult(t.centre) * (t.coach ?? 1);

// Bonus de saison appliqué à une capacité d'un joueur de l'équipe entraînée.
export function bonus(t: Training, cap: string, age: number): number {
  if (!THEMES[t.theme]?.includes(cap)) return 0;
  return gainParCapacite(t) * (age <= 30 ? 1 : 0.6);
}

// Thème choisi par l'adjoint : celui où l'équipe (23 meilleurs) est la plus faible.
export function themeAuto(squad: Player[]): string {
  const top = [...squad].sort((a, b) => b.general - a.general).slice(0, 23);
  let best = 'Conquête', min = Infinity;
  for (const [t, caps] of Object.entries(THEMES)) {
    const vals = top.flatMap((p) => caps.map((c) => p.caps[c]).filter((v): v is number => v !== null && v !== undefined));
    const m = vals.reduce((s, v) => s + v, 0) / Math.max(1, vals.length);
    if (m < min) { min = m; best = t; }
  }
  return best;
}
