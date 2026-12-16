import infra from '../data/infra.json';
import { LEAGUES } from './season';

export interface Member { role: string; nom: string; skill: number; fin: number; salaire: number }
export const ROLES: { role: string; coef: number; effet: string }[] = [
  { role: 'Entraîneur des avants', coef: 1, effet: 'Entraînement : thème Conquête' },
  { role: 'Entraîneur des trois-quarts', coef: 1, effet: 'Entraînement : thème Attaque' },
  { role: 'Entraîneur de la défense', coef: 1, effet: 'Entraînement : thème Défense' },
  { role: 'Préparateur physique', coef: 0.7, effet: 'Entraînement : thème Physique (blessures à venir)' },
  { role: 'Entraîneur du jeu au pied', coef: 0.8, effet: 'Entraînement : thème Jeu au pied' },
  { role: 'Médecin du club', coef: 0.6, effet: 'À venir : blessures et retours de blessure' },
  { role: 'Kinésithérapeute', coef: 0.5, effet: 'À venir : blessures et retours de blessure' },
  { role: 'Responsable du recrutement', coef: 0.6, effet: 'Scouting : missions et rapports de joueurs' },
  { role: 'Recruteur France', coef: 0.4, effet: 'Scouting : une mission de plus en parallèle' },
  { role: 'Recruteur international', coef: 0.4, effet: 'Scouting : une mission de plus en parallèle' },
  { role: 'Analyste vidéo', coef: 0.5, effet: 'À venir : préparation des matchs' },
];
export const THEME_ROLE: Record<string, string> = {
  'Conquête': 'Entraîneur des avants', 'Attaque': 'Entraîneur des trois-quarts', 'Défense': 'Entraîneur de la défense',
  'Physique': 'Préparateur physique', 'Jeu au pied': 'Entraîneur du jeu au pied',
};
const COEF = new Map(ROLES.map((r) => [r.role, r.coef]));

// Les deux postes laissés vacants au départ (comme dans la maquette).
const VACANTS_AU_DEPART = new Set(['Entraîneur du jeu au pied', 'Analyste vidéo', 'Recruteur France', 'Recruteur international']);

const mulberry = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const PRE_FR = ['Bertrand', 'Mathieu', 'Rémi', 'Yann', 'Élise', 'Paul', 'Hugo', 'Christophe', 'Sébastien', 'Nicolas', 'Laurent', 'Stéphane', 'Julien', 'Sylvie', 'Thierry', 'Olivier'];
const NOM_FR = ['Lassalle', 'Dorgeval', 'Castagnet', 'Tisserand', 'Moulin', 'Verdier', 'Estèbe', 'Duclos', 'Marty', 'Sauvage', 'Cazenave', 'Lagarde', 'Pujol', 'Soulé', 'Barrère', 'Fournier'];
const PRE_EN = ['Andrew', 'Mark', 'Gareth', 'Neil', 'Simon', 'Ian', 'Colin', 'Stuart', 'Alan', 'Graham', 'Rory', 'Declan', 'Hamish', 'Craig', 'Paul', 'Emma'];
const NOM_EN = ['Mitchell', 'Henderson', 'Doyle', 'Griffiths', 'McKay', 'Fraser', 'Hopkins', 'Reynolds', 'Barnes', 'Nolan', 'Gibson', 'Lawson', 'Pearce', 'Dixon', 'Morgan', 'Bennett'];
const isFr = (club: string) => LEAGUES.slice(0, 2).some((l) => l.clubs.includes(club));
const fakeName = (r: () => number, club: string) => { const a = isFr(club) ? PRE_FR : PRE_EN, b = isFr(club) ? NOM_FR : NOM_EN; return `${a[Math.floor(r() * a.length)]} ${b[Math.floor(r() * b.length)]}`; };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export const salaireStaff = (role: string, skill: number) => Math.max(30000, Math.round((20000 * skill - 40000) * (COEF.get(role) ?? 1) / 5000) * 5000);
export const startYear = (annee: string) => Number(annee.slice(0, 4));

// Niveau moyen des staffs : dépend du budget du club (6 M€ → 7/20, 60 M€ → 16/20).
const levelOf = (club: string) => { const b = (infra as Record<string, { budget?: number }>)[club]?.budget ?? 12; return 7 + (9 * (Math.log(b) - Math.log(6))) / (Math.log(60) - Math.log(6)); };

// Staff de départ d'un club (déterministe : aucun besoin de le sauvegarder tant que le joueur n'y touche pas).
export function genStaff(club: string): Member[] {
  const out: Member[] = [];
  for (const { role } of ROLES) {
    if (VACANTS_AU_DEPART.has(role)) continue;
    const r = mulberry(hash(club + role));
    const skill = clamp(Math.round(levelOf(club) + (r() - 0.5) * 5), 5, 19);
    out.push({ role, nom: fakeName(r, club), skill, fin: 2027 + Math.floor(r() * 3), salaire: salaireStaff(role, skill) });
  }
  return out;
}

// Cinq candidats pour un poste, renouvelés chaque saison.
export function candidats(club: string, role: string, annee: string): Member[] {
  const r = mulberry(hash(club + role + annee));
  return Array.from({ length: 5 }, () => {
    const skill = clamp(Math.round(9 + r() * 8), 6, 18);
    return { role, nom: fakeName(r, club), skill, fin: startYear(annee) + 2, salaire: salaireStaff(role, skill) };
  }).sort((a, b) => b.skill - a.skill);
}

// Effet du membre sur l'entraînement : 0,75 (5/20) à 1,5 (20/20), 1,0 pour 10/20 ; poste vacant : 0,6.
export const coachMult = (m: Member | undefined) => (m ? 0.5 + m.skill / 20 : 0.6);
export const coachForTheme = (staff: Member[], theme: string) => coachMult(staff.find((m) => m.role === THEME_ROLE[theme]));
export const masseStaff = (staff: Member[]) => staff.reduce((s, m) => s + m.salaire, 0);
