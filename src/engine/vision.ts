import type { League } from './season';
import { budgetBase } from './finances';

// Jauges de la direction, des supporters et du vestiaire (0 à 100), enregistrées dans game.data.vision.
export interface Vision { club: string; president: number; supporters: number; vestiaire: number }
export type Jauge = 'president' | 'supporters' | 'vestiaire';
export const JAUGES: Jauge[] = ['president', 'supporters', 'vestiaire'];
export const defaultVision = (club: string): Vision => ({ club, president: 60, supporters: 60, vestiaire: 60 });
const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
export const appliquerDelta = (v: Vision, d: Partial<Record<Jauge, number>>): Vision => ({ ...v, president: clamp(v.president + (d.president ?? 0)), supporters: clamp(v.supporters + (d.supporters ?? 0)), vestiaire: clamp(v.vestiaire + (d.vestiaire ?? 0)) });

// Objectif fixé par le conseil en début de saison selon le budget du club dans son championnat.
export type Niveau = 'haut' | 'milieu' | 'bas';
export interface Objectif { niveau: Niveau; rangMax: number; libelle: string; vars: Record<string, number> }
export function objectifSaison(club: string, league: League): Objectif {
  const n = league.clubs.length;
  const rangBudget = [...league.clubs].sort((a, b) => budgetBase(b) - budgetBase(a)).indexOf(club) + 1;
  const niveau: Niveau = rangBudget <= n / 3 ? 'haut' : rangBudget <= (2 * n) / 3 ? 'milieu' : 'bas';
  if (niveau === 'haut') { const r = Math.ceil(n * 0.3); return { niveau, rangMax: r, libelle: 'Terminer dans les {r} premiers', vars: { r } }; }
  if (niveau === 'milieu') { const r = Math.ceil(n * 0.55); return { niveau, rangMax: r, libelle: 'Terminer dans la première moitié du classement (rang {r} ou mieux)', vars: { r } }; }
  const r = n - 1; return { niveau, rangMax: r, libelle: 'Assurer le maintien (rang {r} ou mieux)', vars: { r } };
}

// Palier qualitatif d'une jauge : 0 très faible, 1 faible, 2 moyenne, 3 bonne, 4 excellente.
export const palier = (v: number) => (v < 20 ? 0 : v < 40 ? 1 : v < 60 ? 2 : v < 80 ? 3 : 4);
export const PALIERS = ['Très faible', 'Faible', 'Moyenne', 'Bonne', 'Excellente'];
export const jaugeColor = (v: number) => (v < 35 ? 'red' : v < 55 ? 'orange' : 'green');
export const posteMenace = (v: Vision) => v.president < 25;

// ── Objectifs secondaires ───────────────────────────────────────────────────────────────────────
export type IdObjSec = 'finances' | 'jeunes' | 'spectacle';
export interface ObjSec { id: IdObjSec; libelle: string; vars: Record<string, number>; etat: 'atteint' | 'en cours' | 'manque'; progres: string; pv: Record<string, number>; ok: Partial<Record<Jauge, number>>; ko: Partial<Record<Jauge, number>> }
export interface EntreeObj { niveau: Niveau; tresorerie: number | null; promus: number; pf: number; joues: number; finie: boolean }
const PTS_PAR_MATCH: Record<Niveau, number> = { haut: 28, milieu: 25, bas: 22 };

export function objectifsSecondaires(e: EntreeObj): ObjSec[] {
  const moy = e.joues ? e.pf / e.joues : 0, x = PTS_PAR_MATCH[e.niveau];
  const etat = (ok: boolean): ObjSec['etat'] => (e.finie ? (ok ? 'atteint' : 'manque') : 'en cours');
  return [
    { id: 'finances', libelle: 'Terminer la saison avec une trésorerie positive', vars: {}, etat: etat((e.tresorerie ?? 0) >= 0), progres: e.tresorerie === null ? 'Trésorerie : à suivre' : e.tresorerie >= 0 ? 'Trésorerie positive pour le moment' : 'Trésorerie négative : à redresser', pv: {}, ok: { president: 4 }, ko: { president: -4 } },
    { id: 'jeunes', libelle: 'Promouvoir au moins {n} jeune(s) du centre de formation', vars: { n: 1 }, etat: e.promus >= 1 ? (e.finie ? 'atteint' : 'atteint') : etat(false), progres: 'Jeunes promus cette saison : {p}', pv: { p: e.promus }, ok: { supporters: 3, president: 2 }, ko: { supporters: -1 } },
    { id: 'spectacle', libelle: 'Marquer au moins {x} points par match', vars: { x }, etat: etat(moy >= x), progres: 'Moyenne actuelle : {m} points par match', pv: { m: Math.round(moy * 10) / 10 }, ok: { supporters: 4 }, ko: { supporters: -3 } },
  ];
}

// ── Ultimatum et limogeage ──────────────────────────────────────────────────────────────────────
export interface Ultimatum { k: number; an: string; journeeDebut: number; jusqua: number; ptsDepart: number; ptsCible: number; statut: 'actif' | 'leve' | 'echec' }
export interface Limogeage { club: string; an: string; raison: 'ultimatum' | 'saison'; offres: string[] }
export const SEUIL_ULTIMATUM = 25;
export const SEUIL_LIMOGEAGE_SAISON = 15;
export const JOURNEES_ULTIMATUM = 5;
export const POINTS_ULTIMATUM = 8; // l'équivalent de deux victoires

// Clubs qui proposent un poste après un limogeage : trois clubs au budget inférieur ou égal, tirés au hasard.
export function offresPoste(club: string, clubs: string[], rnd: () => number = Math.random): string[] {
  const moins = clubs.filter((c) => c !== club && budgetBase(c) <= budgetBase(club)).sort(() => rnd() - 0.5);
  const reste = clubs.filter((c) => c !== club && !moins.includes(c)).sort((a, b) => budgetBase(a) - budgetBase(b));
  return [...moins, ...reste].slice(0, 3);
}
