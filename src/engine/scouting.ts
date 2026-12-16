import type { Player } from '../data/types';
import { note } from '../format';
import type { Message } from './inbox';
import { finSaison } from './marche';
import { potentielEffectif } from './formation';
import { indemnite, SANS_CLUB } from './transferts';

// Règles du scouting
// - Recruteurs = membres du staff ayant l'un des rôles de SCOUT_ROLES ; 1 mission simultanée par recruteur pourvu (max 3).
// - Une mission dure de 2 à 5 journées (indice continu roundIndex) ; elle se termine seule. Le rapport est tiré au sort
//   (Math.random) à la clôture puis enregistré dans game.data.scouting : il ne change plus ensuite.
// - Les estimations (niveau, potentiel) sont des fourchettes dont la demi-largeur diminue avec la compétence du recruteur
//   et la durée de la mission ; le centre de la fourchette est décalé aléatoirement de moins d'une demi-largeur.
export const SCOUT_ROLES = ['Responsable du recrutement', 'Recruteur France', 'Recruteur international'];
export const MAX_MISSIONS = 3;
export const MAX_RAPPORTS = 20;
export const ZONES: { id: string; label: string }[] = [
  { id: 'top14', label: 'Top 14' }, { id: 'prod2', label: 'Pro D2' }, { id: 'urc', label: 'URC' }, { id: 'prem', label: 'Premiership' }, { id: 'libres', label: 'Joueurs libres' },
];
export const zoneLabel = (id: string) => ZONES.find((z) => z.id === id)?.label ?? id;

export type Fourchette = [number, number];
export interface Mission { id: string; debut: number; duree: number; poste: string | null; zone: string; ageMax: number; niveauMin: number; recruteur: string; nom: string; skill: number }
export interface LigneRapport { id: number; nom: string; poste: string; age: number | null; club: string; niveau: Fourchette; potentiel: Fourchette; avis: string }
export interface Rapport { mission: Mission; date: string; joueurs: LigneRapport[] }
export interface Suivi { id: number; niveau: Fourchette; potentiel: Fourchette }
export interface ScoutingState { missions?: Mission[]; rapports?: Rapport[]; suivis?: Suivi[] }

export const normaliser = (s: ScoutingState | undefined): Required<ScoutingState> => ({ missions: s?.missions ?? [], rapports: s?.rapports ?? [], suivis: s?.suivis ?? [] });

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
// Demi-largeur de la fourchette (points) : recruteur compétent et mission longue = estimation précise.
export const marge = (skill: number, duree: number) => clamp(2.2 - 0.07 * skill - 0.25 * (duree - 2), 0.3, 2.4);
const estimer = (v: number, err: number): Fourchette => { const c = v + (Math.random() - 0.5) * err; return [Math.max(1, c - err), Math.min(20, c + err)]; };

// Avis du recruteur (texte français, clé de traduction).
export function avisRecruteur(p: Player, pot: number, fe: number): string {
  const age = p.age ?? 27;
  if (p.club !== SANS_CLUB && indemnite(p) > 600000 && p.general < 13) return 'Trop cher';
  if (age <= 22 && pot >= p.general + 1.5) return 'Bon potentiel';
  if (p.club === SANS_CLUB || (p.fin != null && p.fin <= fe)) return 'Opportunité : fin de contrat';
  if (age >= 32) return 'Fin de carrière proche';
  if (p.general >= 12) return 'À suivre';
  return 'Peu convaincant';
}

// Tire au sort le rapport (3 à 6 joueurs correspondant aux critères).
export function genererRapport(m: Mission, players: Player[], clubsZone: string[], userClub: string, fe: number, iso: string): Rapport {
  const set = new Set(clubsZone);
  const pool = players.filter((p) => p.club !== userClub && (m.zone === 'libres' ? p.club === SANS_CLUB : set.has(p.club)) && (!m.poste || p.poste === m.poste) && (p.age ?? 27) <= m.ageMax && p.general >= m.niveauMin);
  const n = 3 + Math.floor(Math.random() * 4);
  const err = marge(m.skill, m.duree);
  const joueurs: LigneRapport[] = [];
  for (let i = 0; i < n && pool.length; i++) {
    const p = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const pot = potentielEffectif(p);
    joueurs.push({ id: p.id, nom: p.nom, poste: p.poste, age: p.age, club: p.club, niveau: estimer(p.general, err), potentiel: estimer(pot, err), avis: avisRecruteur(p, pot, fe) });
  }
  return { mission: m, date: iso, joueurs };
}

export const fenetre = (f: Fourchette) => `${note(f[0])} – ${note(f[1])}`;
export { finSaison, indemnite };

// Messages de la boîte de réception liés au scouting : un par rapport terminé. Identifiants stables : `scout-{idMission}`.
export function messagesScouting(s: ScoutingState | undefined, iso: string): Message[] {
  return normaliser(s).rapports.map((r) => ({
    id: `scout-${r.mission.id}`, cat: 'marche', de: 'Directeur sportif', d: iso,
    titre: 'Rapport de scouting : {zone_tr}', corps: '{recruteur} a terminé sa mission de scouting ({poste_tr}, {zone_tr}) : {n} joueurs à étudier.',
    v: { zone_tr: zoneLabel(r.mission.zone), recruteur: r.mission.nom, poste_tr: r.mission.poste ?? 'Tous les postes', n: r.joueurs.length },
    lignes: r.joueurs.map((j) => ({ k: '{nom} ({poste_tr}) : niveau estimé {niv}, potentiel estimé {pot}. Avis : {avis_tr}.', v: { nom: j.nom, poste_tr: j.poste, niv: fenetre(j.niveau), pot: fenetre(j.potentiel), avis_tr: j.avis } })),
    lien: { to: '/scouting', label: 'Voir le rapport' }, lu: false,
  }));
}
