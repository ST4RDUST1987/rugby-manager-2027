import infra from '../data/infra.json';
import type { Player } from '../data/types';
import type { Saison } from './season';

// Absences des joueurs (blessures, maladies, problèmes personnels, congé paternité) et état de forme.
// Modèle probabiliste : à chaque journée, un tirage aléatoire (Math.random) décide des nouveaux incidents. Le résultat est
// enregistré dans la sauvegarde (game.data.etat) : le jeu ne rejoue donc jamais deux fois les mêmes incidents.
// L'infrastructure médicale du club raccourcit les absences.
export type TypeAbs = 'blessure' | 'maladie' | 'personnel' | 'paternite';
export type Gravite = 'legere' | 'moyenne' | 'grave';
export interface Absence { id: number; type: TypeAbs; gravite?: Gravite; detail: string; debut: number; duree: number }
// Proposition d'un autre club pour un joueur du club en dernière année de contrat.
export interface Proposition { id: number; nom: string; club: string; salaire: number; ans: number; k: number; R: number }
export interface Etat { R: number; absences: Absence[]; formes: Record<number, number>; rivaux: Proposition[] }
export const etatVide = (): Etat => ({ R: -1, absences: [], formes: {}, rivaux: [] });

const LEGERES = ['Contusion à la cuisse', 'Élongation légère', 'Gêne à l\'épaule', 'Choc au genou'];
const MOYENNES = ['Entorse de la cheville', 'Déchirure musculaire', 'Commotion cérébrale', 'Entorse du genou'];
const GRAVES = ['Rupture des ligaments croisés', 'Fracture de l\'avant-bras', 'Luxation de l\'épaule', 'Fracture de la clavicule'];

// Indice de la journée pour les absences : continue d'une saison à l'autre, avance aussi pendant les phases finales.
export const roundIndex = (s: Saison): number => (Number(s.annee.slice(0, 4)) - 2026) * 100 + s.journee + (s.journee >= 26 ? s.finales.tour : 0);
export const medicalNote = (club: string) => (infra as Record<string, { medical?: number }>)[club]?.medical ?? 3;

type Rnd = () => number;
// Tirage d'un éventuel incident au début de la journée R pour un joueur disponible.
export function incident(p: Pick<Player, 'id' | 'age'>, R: number, med: number, rnd: Rnd = Math.random): Absence | null {
  const u = rnd();
  const age = p.age ?? 26;
  const mult = 1.3 - 0.1 * med; // infrastructure médicale : note 5 -> -20 % de durée, note 1 -> +20 %
  const dur = (a: number, b: number) => Math.max(1, Math.round((a + rnd() * (b - a)) * mult));
  const pick = (a: string[]) => a[Math.floor(rnd() * a.length)];
  const pBless = age > 30 ? 0.017 : 0.013;
  if (u < pBless) {
    const g = rnd();
    if (g < 0.55) return { id: p.id, type: 'blessure', gravite: 'legere', detail: pick(LEGERES), debut: R, duree: dur(1, 2) };
    if (g < 0.88) return { id: p.id, type: 'blessure', gravite: 'moyenne', detail: pick(MOYENNES), debut: R, duree: dur(3, 6) };
    return { id: p.id, type: 'blessure', gravite: 'grave', detail: pick(GRAVES), debut: R, duree: dur(8, 18) };
  }
  if (u < pBless + 0.006) return { id: p.id, type: 'maladie', detail: pick(['Gastro-entérite', 'Grippe', 'Angine']), debut: R, duree: Math.max(1, Math.round(1 + rnd() * 1.5)) };
  if (u < pBless + 0.0095) return { id: p.id, type: 'personnel', detail: pick(['Deuil dans la famille', 'Problème familial', 'Problème administratif']), debut: R, duree: Math.max(1, Math.round(1 + rnd() * 2)) };
  if (u < pBless + 0.012 && age >= 23 && age <= 38) return { id: p.id, type: 'paternite', detail: 'Congé paternité', debut: R, duree: 1 };
  return null;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// Nouveau tirage pour la journée R : incidents, état de forme (avec de l'inertie d'une journée à l'autre) et propositions de clubs rivaux.
export function tirage(players: Player[], R: number, etat: Etat, rnd: Rnd = Math.random): { etat: Etat; nouveaux: Absence[] } {
  const actives = etat.absences.filter((a) => a.debut + a.duree > R);
  const absents = new Set(actives.map((a) => a.id));
  const nouveaux: Absence[] = [];
  const formes: Record<number, number> = {};
  for (const p of players) {
    if (p.club === 'Sans club') continue;
    const prev = (etat.formes[p.id] ?? 0) / 100;
    formes[p.id] = Math.round(clamp(0.45 * prev + 0.55 * (rnd() * 2 - 1), -1, 1) * 100);
    if (absents.has(p.id)) continue;
    const a = incident(p, R, medicalNote(p.club), rnd);
    if (a) nouveaux.push(a);
  }
  return { etat: { ...etat, R, absences: [...actives, ...nouveaux], formes }, nouveaux };
}

export const absenceOf = (etat: Etat | undefined, id: number, R: number): Absence | null => etat?.absences.find((a) => a.id === id && a.debut + a.duree > R && a.debut <= R) ?? null;
export const retour = (a: Absence) => a.debut + a.duree;
export const formeDe = (etat: Etat | undefined, id: number) => (etat?.formes[id] ?? 0) / 100;
export type Libelle = 'Excellente' | 'Bonne' | 'Moyenne' | 'Fatigué';
export const libelleForme = (f: number): Libelle => (f > 0.45 ? 'Excellente' : f > 0 ? 'Bonne' : f > -0.45 ? 'Moyenne' : 'Fatigué');

// Joueurs disponibles pour la journée R et capacités ajustées par la forme du jour (±3 %).
export function preparer(players: Player[], R: number, etat?: Etat): Player[] {
  if (!etat) return players;
  const out: Player[] = [];
  for (const p of players) {
    if (absenceOf(etat, p.id, R)) continue;
    const f = 1 + 0.03 * formeDe(etat, p.id);
    const caps: Record<string, number | null> = {};
    for (const [k, v] of Object.entries(p.caps)) caps[k] = v === null ? null : v * f;
    out.push({ ...p, caps, general: p.general * f });
  }
  return out;
}
