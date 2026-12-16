import { CAPACITY_GROUPS, type Player } from '../data/types';
import { LEAGUES } from './season';
import { bonus, type Training } from './training';

// Évolution des joueurs entre deux saisons. Déterministe : une même saison produit toujours le même résultat,
// donc la sauvegarde ne retient que le nombre de saisons écoulées.
const mulberry = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const GROUP = new Map<string, string>();
for (const g of CAPACITY_GROUPS) for (const c of g.caps) GROUP.set(c, g.titre);
const SPEED = new Set(['Vitesse', 'Accélération', 'Agilité']);

// Variation moyenne d'une capacité sur une saison, selon l'âge et le type de capacité.
function trend(cap: string, age: number): number {
  const g = GROUP.get(cap);
  if (g === 'Physique') {
    let d = age <= 21 ? 0.7 : age <= 25 ? 0.3 : age <= 28 ? 0 : age <= 31 ? -0.35 : -0.9;
    if (SPEED.has(cap) && age >= 27) d -= 0.25;
    return d;
  }
  if (g === 'Technique') return age <= 21 ? 0.8 : age <= 25 ? 0.4 : age <= 30 ? 0.1 : age <= 33 ? -0.1 : -0.3;
  return age <= 21 ? 0.7 : age <= 28 ? 0.3 : age <= 33 ? 0.2 : -0.1;
}

const PRENOMS_FR = ['Lucas', 'Hugo', 'Louis', 'Théo', 'Mathis', 'Nathan', 'Maxime', 'Paul', 'Antoine', 'Baptiste', 'Clément', 'Romain', 'Enzo', 'Tom', 'Axel', 'Kylian', 'Valentin', 'Julien', 'Pierre', 'Yanis'];
const NOMS_FR = ['Martin', 'Bernard', 'Dubois', 'Laurent', 'Lacroix', 'Faure', 'Rousseau', 'Mercier', 'Blanc', 'Garnier', 'Chevalier', 'Perrin', 'Morel', 'Girard', 'Fabre', 'Lambert', 'Bonnet', 'Francois', 'Roux', 'Vidal'];
const PRENOMS_EN = ['Jack', 'Oliver', 'Harry', 'Callum', 'Ryan', 'Liam', 'Connor', 'Ewan', 'Rhys', 'Finn', 'Sean', 'Dylan', 'Ben', 'Tom', 'Max', 'Josh', 'Cian', 'Evan', 'Luke', 'Noah'];
const NOMS_EN = ['Smith', 'Jones', 'Taylor', 'Brown', 'Wilson', 'Evans', 'Murphy', 'Kelly', 'Walsh', 'Ryan', 'Hughes', 'Campbell', 'Stewart', 'Reid', 'Clarke', 'Hall', 'Wood', 'Cooper', 'Bell', 'Ward'];

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const roundProb = (x: number, rnd: () => number) => { const b = Math.trunc(x); const f = x - b; return b + (rnd() < Math.abs(f) ? Math.sign(f) : 0); };
const generalOf = (caps: Record<string, number | null>) => Object.values(caps).reduce<number>((s, v) => s + (v ?? 0), 0) / 23;

function step(players: Player[], s: number, train?: Training): Player[] {
  const out: Player[] = [];
  const retired: Player[] = [];
  const clubLevel = new Map<string, number>();
  const byClub = new Map<string, Player[]>();
  for (const p of players) { const a = byClub.get(p.club); if (a) a.push(p); else byClub.set(p.club, [p]); }
  for (const [c, ps] of byClub) { const top = ps.map((p) => p.general).sort((a, b) => b - a).slice(0, 23); clubLevel.set(c, top.reduce((x, y) => x + y, 0) / Math.max(1, top.length)); }

  for (const p of players) {
    const rnd = mulberry(p.id * 7919 + (s + 1) * 104729);
    const age = p.age ?? 26;
    if (age >= 35 && rnd() < (age - 34) * 0.35) { retired.push(p); continue; }
    const f = (rnd() - 0.5) * 0.8; // facteur propre au joueur cette saison
    const caps: Record<string, number | null> = {};
    for (const [k, v] of Object.entries(p.caps)) {
      if (v === null) { caps[k] = null; continue; }
      let d = trend(k, age);
      if (train && p.club === train.club) {
        d += bonus(train, k, age);
        if (train.intensite === 'intense' && age >= 30 && GROUP.get(k) === 'Physique') d -= 0.15; // fatigue des anciens
      }
      if (d > 0) d *= Math.min(1, Math.max(0.15, (20 - v) / 8)); // plus c'est haut, plus c'est dur de progresser
      caps[k] = clamp(v + roundProb(d + f + (rnd() - 0.5) * 0.6, rnd), 1, 20);
    }
    const general = generalOf(caps);
    out.push({ ...p, age: p.age === null ? null : p.age + 1, caps, general, salaire: Math.round((p.salaire * (1 + 0.08 * (general - p.general))) / 1000) * 1000 });
  }

  // Les joueurs partis à la retraite sont remplacés par un jeune du club formé au même poste.
  const french = new Set(LEAGUES.filter((l) => l.id === 'top14' || l.id === 'prod2').flatMap((l) => l.clubs));
  let n = 0;
  for (const r of retired) {
    if (r.club === 'Sans club') continue; // les joueurs libres qui arrêtent ne sont pas remplacés
    const rnd = mulberry(r.id * 31 + (s + 1) * 7);
    const fr = french.has(r.club);
    const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
    const target = Math.max(6, (clubLevel.get(r.club) ?? 10) - 2.5 + (rnd() - 0.5) * 2);
    const ratio = target / Math.max(5, r.general);
    const caps: Record<string, number | null> = {};
    for (const [k, v] of Object.entries(r.caps)) caps[k] = v === null ? null : clamp(Math.round(v * ratio + (rnd() - 0.5) * 2), 1, 20);
    out.push({
      id: 200000 + s * 10000 + n++, nom: fr ? `${pick(PRENOMS_FR)} ${pick(NOMS_FR)}` : `${pick(PRENOMS_EN)} ${pick(NOMS_EN)}`, poste: r.poste, nat: fr ? 'France' : r.nat,
      naissance: `${2026 + s + 1 - 19}-06-15`, age: 19, club: r.club, caps, taille: r.taille, poids: r.poids, general: generalOf(caps),
      salaire: Math.max(30000, Math.round((r.salaire * 0.2) / 1000) * 1000), jiff: r.jiff === null ? null : true, fin: 2029 + s,
    });
  }
  return out;
}

const cache = new Map<string, Player[]>();
let baseRef: Player[] | null = null;
// Joueurs après k saisons écoulées (k = 0 : données du fichier Excel). trainings[s] = entraînement du club du joueur pendant la saison s.
export function rosterAt(base: Player[], k: number, trainings: (Training | undefined)[] = []): Player[] {
  if (baseRef !== base) { cache.clear(); baseRef = base; }
  let cur = base;
  for (let s = 1; s <= k; s++) {
    const key = `${s}|${JSON.stringify(trainings.slice(0, s))}`;
    let next = cache.get(key);
    if (!next) { next = step(cur, s - 1, trainings[s - 1]); cache.set(key, next); }
    cur = next;
  }
  return cur;
}

// Évolution d'une petite liste de joueurs entre la saison s0 et la saison s1 (sans cache), pour les jeunes promus.
export function evoluer(list: Player[], s0: number, s1: number, trainings: (Training | undefined)[] = []): Player[] {
  let cur = list;
  for (let s = s0; s < s1; s++) cur = step(cur, s, trainings[s]);
  return cur;
}
