import type { Player } from '../data/types';
import { autoLineup, lineupDispo, type Lineup } from './lineup';
import { preparer, roundIndex, type Etat } from './absences';
import { loc } from '../i18n';
import { simulate, type MatchResult } from './match';

export type LeagueId = 'top14' | 'prod2' | 'urc' | 'prem';
export interface Zone { from: number; to: number; color: string; label: string }
export interface League { id: LeagueId; nom: string; clubs: string[]; legs: 1 | 2; extra?: number; zones: Zone[] }

const G = '#4cc796', B = '#74c0fc', R = '#ff8787';
export const LEAGUES: League[] = [
  { id: 'top14', nom: 'Top 14', legs: 2,
    clubs: ['LOU', 'UBB', 'Racing 92', 'Stade Français Paris', 'ASM Clermont', 'Stade Toulousain', 'La Rochelle', 'RC Toulon', 'Montpellier Herault Rugby', 'Section Paloise', 'USA Perpignan', 'Aviron Bayonnais', 'Castres Olympique', 'Rugby Club Vannes'],
    zones: [{ from: 1, to: 2, color: G, label: 'Demi-finales directes' }, { from: 3, to: 6, color: B, label: 'Barrages' }, { from: 14, to: 14, color: R, label: 'Relégation en Pro D2' }] },
  { id: 'prod2', nom: 'Pro D2', legs: 2,
    clubs: ['AS Béziers Hérault', 'CA Brive', 'FC Grenoble', 'Sporting Union Agen', 'Stade Aurillacois', 'Biarritz Olympique', 'Nissa Rugby', 'US Colomiers', 'US Dax', 'US Montauban', 'RC Narbonne', 'USON Nevers', 'Oyonnax Rugby', 'Provence Rugby', 'Soyaux-Angoulême XV Charente', 'Valence Romans Drôme Rugby'],
    zones: [{ from: 1, to: 2, color: G, label: 'Demi-finales directes' }, { from: 3, to: 6, color: B, label: 'Barrages' }] },
  { id: 'urc', nom: 'URC', legs: 1, extra: 3,
    clubs: ['Benetton', 'Bulls', 'Cardiff Rugby', 'Connacht', 'Dragons', 'Edinburgh', 'Glasgow Warriors', 'Leinster', 'Lions', 'Munster', 'Ospreys', 'Scarlets', 'Sharks', 'Stormers', 'Ulster', 'Zebre Parma'],
    zones: [{ from: 1, to: 4, color: G, label: 'Quarts de finale directs' }, { from: 5, to: 8, color: B, label: 'Barrages' }] },
  { id: 'prem', nom: 'Premiership', legs: 2,
    clubs: ['Bath Rugby', 'Bristol Bears', 'Exeter Chiefs', 'Gloucester Rugby', 'Harlequins', 'Leicester Tigers', 'Newcastle Falcons', 'Northampton Saints', 'Sale Sharks', 'Saracens'],
    zones: [{ from: 1, to: 4, color: G, label: 'Phase finale' }] },
];

// Un match de saison régulière : [domicile, extérieur, score dom., score ext., essais dom., essais ext.] (indices dans league.clubs)
export type Played = [number, number, number, number, number, number];
// Un match de phase finale
export interface Finale { a: string; b: string; sa: number; sb: number; w: string; prol: boolean }
export interface Saison {
  annee: string; journee: number; // journee = nombre de journées de saison régulière jouées
  clubs: Record<LeagueId, string[]>;
  resultats: Record<LeagueId, Played[][]>;
  finales: { tour: number; matchs: Record<LeagueId, Finale[][]>; acces?: Finale | null }; // tour = nombre de tours joués (0 à 4 : le 4e est le match d'accession)
}

export const emptySaison = (annee = '2026-27', clubs?: Record<LeagueId, string[]>): Saison => ({
  annee, journee: 0,
  clubs: clubs ?? { top14: LEAGUES[0].clubs, prod2: LEAGUES[1].clubs, urc: LEAGUES[2].clubs, prem: LEAGUES[3].clubs },
  resultats: { top14: [], prod2: [], urc: [], prem: [] },
  finales: { tour: 0, matchs: { top14: [], prod2: [], urc: [], prem: [] } },
});
export const nextAnnee = (a: string) => { const y = Number(a.slice(0, 4)) + 1; return `${y}-${String((y + 1) % 100).padStart(2, '0')}`; };

export const leaguesOf = (s: Saison): League[] => LEAGUES.map((l) => ({ ...l, clubs: s.clubs[l.id] }));
export const leagueOfClub = (s: Saison, club: string) => leaguesOf(s).find((l) => l.clubs.includes(club));
export const totalRounds = (l: League) => l.legs * (l.clubs.length - 1) + (l.extra ?? 0);
export const maxRounds = (s: Saison) => Math.max(...leaguesOf(s).map(totalRounds));
export const phaseOf = (s: Saison): 'reguliere' | 'finales' | 'terminee' => (s.journee < maxRounds(s) ? 'reguliere' : s.finales.tour < 4 ? 'finales' : 'terminee');
export const TOURS = ['Barrages et quarts de finale', 'Demi-finales', 'Finale', 'Match d\'accession'];

const startOf = (annee: string) => { const d = new Date(Number(annee.slice(0, 4)), 8, 1); while (d.getDay() !== 6) d.setDate(d.getDate() + 1); return d; };
export const roundDate = (r: number, annee = '2026-27') => new Date(startOf(annee).getTime() + r * 7 * 86400000);
export const fmtDate = (d: Date) => d.toLocaleDateString(loc(), { day: 'numeric', month: 'short' });

// Calendrier : tables de Berger (chaque club rencontre tous les autres, aller puis retour).
export function fixtures(l: League): [number, number][][] {
  const n = l.clubs.length;
  const rounds: [number, number][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const round: [number, number][] = [r % 2 === 0 ? [n - 1, r] : [r, n - 1]];
    for (let k = 1; k < n / 2; k++) {
      const a = (r + k) % (n - 1), b = (r - k + (n - 1)) % (n - 1);
      round.push(k % 2 === 1 ? [a, b] : [b, a]);
    }
    rounds.push(round);
  }
  const swapped = rounds.map((rd) => rd.map(([a, b]) => [b, a] as [number, number]));
  const all = l.legs === 2 ? [...rounds, ...swapped] : rounds;
  // Journées supplémentaires (URC) : revanches des premières journées, avec domicile inversé.
  return l.extra ? [...all, ...swapped.slice(0, l.extra)] : all;
}

export interface Row { club: string; j: number; v: number; n: number; d: number; pf: number; pc: number; diff: number; bonus: number; pts: number }
export function standings(l: League, res: Played[][]): Row[] {
  const rows: Row[] = l.clubs.map((club) => ({ club, j: 0, v: 0, n: 0, d: 0, pf: 0, pc: 0, diff: 0, bonus: 0, pts: 0 }));
  for (const round of res) for (const [h, a, sh, sa, th, ta] of round) {
    for (const [me, ps, pa, tries] of [[h, sh, sa, th], [a, sa, sh, ta]] as number[][]) {
      const r = rows[me];
      r.j++; r.pf += ps; r.pc += pa;
      const win = ps > pa, draw = ps === pa;
      if (win) { r.v++; r.pts += 4; } else if (draw) { r.n++; r.pts += 2; } else r.d++;
      if (tries >= 4) { r.bonus++; r.pts++; }
      if (!win && !draw && pa - ps <= 7) { r.bonus++; r.pts++; }
    }
  }
  rows.forEach((r) => { r.diff = r.pf - r.pc; });
  return rows.sort((a, b) => b.pts - a.pts || b.diff - a.diff || b.pf - a.pf || a.club.localeCompare(b.club, 'fr'));
}

// Affiches du tour de phases finales (têtes de série connues après la saison régulière).
export function finalePairs(l: League, s: Saison, tour: number): [string, string][] {
  const seed = standings(l, s.resultats[l.id]).map((r) => r.club);
  const m = s.finales.matchs[l.id];
  const w = (t: number, i: number) => m[t]?.[i]?.w ?? '';
  const sd = (n: number) => seed[n - 1];
  if (l.id === 'top14' || l.id === 'prod2') {
    if (tour === 0) return [[sd(3), sd(6)], [sd(4), sd(5)]];
    if (tour === 1) return [[sd(1), w(0, 1)], [sd(2), w(0, 0)]];
    return [[w(1, 0), w(1, 1)]];
  }
  if (l.id === 'urc') {
    if (tour === 0) return [[sd(1), sd(8)], [sd(2), sd(7)], [sd(3), sd(6)], [sd(4), sd(5)]];
    if (tour === 1) return [[w(0, 0), w(0, 3)], [w(0, 1), w(0, 2)]];
    return [[w(1, 0), w(1, 1)]];
  }
  if (tour === 0) return [];
  if (tour === 1) return [[sd(1), sd(4)], [sd(2), sd(3)]];
  return [[w(1, 0), w(1, 1)]];
}
// Match d'accession : 13e du Top 14 contre le finaliste battu de la Pro D2.
export function accesPair(s: Saison): [string, string] | null {
  const [t14] = leaguesOf(s);
  const rows = standings(t14, s.resultats.top14);
  const fin = s.finales.matchs.prod2[2]?.[0];
  if (!fin || rows.length < 13) return null;
  return [rows[12].club, fin.w === fin.a ? fin.b : fin.a];
}
export const champion = (s: Saison, id: LeagueId) => s.finales.matchs[id][2]?.[0]?.w ?? null;

export interface UserTeam { club: string; lineup: Lineup; buteur?: string }

// Équipe provisoire pour un club dont l'effectif n'est pas encore renseigné (niveau moyen de Pro D2).
const SYNTH: [string, number][] = [['Pilier', 6], ['Talonneur', 3], ['2ème ligne', 5], ['3ème ligne', 6], ['Demi de mêlée', 3], ['Ouverture', 3], ['Centre', 4], ['Ailier', 4], ['Arrière', 2]];
export function synthSquad(club: string): Player[] {
  let id = -1000 - club.length * 100; const out: Player[] = [];
  for (const [poste, n] of SYNTH) for (let i = 1; i <= n; i++) out.push({ id: id--, nom: `Joueur ${club} ${out.length + 1}`, poste, nat: '', naissance: null, age: null, club, caps: {}, taille: null, poids: null, general: 11.1, salaire: 0, jiff: null });
  return out;
}

const mix = (...n: number[]) => n.reduce((a, b) => (Math.imul(a ^ b, 2654435761) + 1013904223) | 0, 12345) >>> 1;

function squads(players: Player[], clubs: string[]) {
  const by = new Map<string, Player[]>();
  for (const p of players) { const a = by.get(p.club); if (a) a.push(p); else by.set(p.club, [p]); }
  for (const c of clubs) if (!by.get(c)?.length) by.set(c, synthSquad(c));
  return by;
}

// Joue l'étape suivante : une journée de saison régulière, ou un tour de phases finales, dans les 4 championnats.
export function playStep(saison: Saison, players: Player[], user: UserTeam, etat?: Etat): { saison: Saison; userMatch: MatchResult | null } {
  const phase = phaseOf(saison);
  if (phase === 'terminee') return { saison, userMatch: null };
  const leagues = leaguesOf(saison);
  // Absences et forme du jour : chaque club joue avec ses joueurs disponibles.
  const R = roundIndex(saison);
  const by = squads(players, leagues.flatMap((l) => l.clubs));
  for (const [c, ps] of by) by.set(c, preparer(ps, R, etat));
  const team = (club: string) => {
    const squad = by.get(club) ?? [];
    return club === user.club ? { club, players: squad, lineup: lineupDispo(user.lineup, squad), buteur: user.buteur } : { club, players: squad, lineup: autoLineup(squad) };
  };
  let userMatch: MatchResult | null = null;
  const keep = (res: MatchResult, a: string, b: string) => { if (a === user.club || b === user.club) userMatch = res; };

  if (phase === 'reguliere') {
    const r = saison.journee;
    const resultats = { ...saison.resultats };
    for (const l of leagues) {
      if (r >= totalRounds(l)) continue;
      const played: Played[] = fixtures(l)[r].map(([h, a]) => {
        const res = simulate(team(l.clubs[h]), team(l.clubs[a]), mix(r + 1, h, a, l.id.length));
        keep(res, l.clubs[h], l.clubs[a]);
        const tries = (side: 'home' | 'away') => res.events.filter((e) => e.type === 'try' && e.side === side).length;
        return [h, a, res.scoreHome, res.scoreAway, tries('home'), tries('away')];
      });
      resultats[l.id] = [...saison.resultats[l.id], played];
    }
    return { saison: { ...saison, journee: r + 1, resultats }, userMatch };
  }

  const tour = saison.finales.tour;
  if (tour === 3) {
    const pair = accesPair(saison);
    let acces: Finale | null = null;
    if (pair) {
      const res = simulate(team(pair[0]), team(pair[1]), mix(3000, pair[0].length, pair[1].length));
      keep(res, pair[0], pair[1]);
      let sa = res.scoreHome, sb = res.scoreAway, prol = false;
      if (sa === sb) { sa += 3; prol = true; }
      acces = { a: pair[0], b: pair[1], sa, sb, w: sa > sb ? pair[0] : pair[1], prol };
    }
    return { saison: { ...saison, finales: { ...saison.finales, tour: 4, acces } }, userMatch };
  }
  const matchs = { ...saison.finales.matchs };
  for (const l of leagues) {
    const done: Finale[] = finalePairs(l, saison, tour).map(([a, b], i) => {
      const res = simulate(team(a), team(b), mix(1000 + tour, i, a.length, b.length));
      keep(res, a, b);
      let sa = res.scoreHome, sb = res.scoreAway, prol = false;
      if (sa === sb) { sa += 3; prol = true; } // prolongation : avantage à la tête de série
      return { a, b, sa, sb, w: sa > sb ? a : b, prol };
    });
    matchs[l.id] = [...saison.finales.matchs[l.id], done];
  }
  return { saison: { ...saison, finales: { ...saison.finales, tour: tour + 1, matchs } }, userMatch };
}

// Résultats du club : un élément par journée (null si pas de match).
export function clubSchedule(l: League, club: string, saison: Saison) {
  const i = l.clubs.indexOf(club);
  return fixtures(l).map((round, r) => {
    const f = round.find(([h, a]) => h === i || a === i);
    if (!f) return null;
    const home = f[0] === i;
    const played = saison.resultats[l.id][r]?.find(([h, a]) => h === f[0] && a === f[1]);
    const mine = played ? (home ? played[2] : played[3]) : null;
    const theirs = played ? (home ? played[3] : played[2]) : null;
    return { round: r, home, opponent: l.clubs[home ? f[1] : f[0]], mine, theirs, result: mine === null ? null : mine! > theirs! ? 'V' : mine === theirs ? 'N' : 'D' } as const;
  });
}

// Bilan de fin de saison : champions, montées et descentes entre Top 14 et Pro D2.
export function bilan(saison: Saison) {
  const ls = leaguesOf(saison);
  const classT14 = standings(ls[0], saison.resultats.top14), classPD2 = standings(ls[1], saison.resultats.prod2);
  const champions = Object.fromEntries(ls.map((l) => [l.id, champion(saison, l.id) ?? standings(l, saison.resultats[l.id])[0].club])) as Record<LeagueId, string>;
  const promus = [champions.prod2 ?? classPD2[0].club];
  const relegues = [classT14[classT14.length - 1].club];
  const acces = saison.finales.acces ?? null;
  if (acces && acces.w === acces.b) { promus.push(acces.b); relegues.push(acces.a); } // le finaliste de Pro D2 gagne l'accession
  return { promus, relegues, champions, acces };
}

export function nouvelleSaison(saison: Saison): Saison {
  const { promus, relegues } = bilan(saison);
  const clubs = { ...saison.clubs };
  clubs.top14 = [...clubs.top14.filter((c) => !relegues.includes(c)), ...promus];
  clubs.prod2 = [...clubs.prod2.filter((c) => !promus.includes(c)), ...relegues];
  return emptySaison(nextAnnee(saison.annee), clubs);
}
