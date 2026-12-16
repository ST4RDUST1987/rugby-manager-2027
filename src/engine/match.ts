import type { Player } from '../data/types';
import type { Lineup } from './lineup';

// Moteur de match V1 : volontairement simple, à affiner plus tard (phases de jeu, remplacements, météo...).
export interface MatchEvent { minute: number; side: 'home' | 'away'; type: 'try' | 'conv' | 'pen' | 'card'; titre: string; detail: string; home: number; away: number;
  // Gabarits traduisibles (clé française + variables) ; absents des anciennes sauvegardes, qui n'ont que titre/detail.
  tk?: string; dk?: string; v?: Record<string, string> }
export interface MatchResult {
  home: string; away: string; scoreHome: number; scoreAway: number; events: MatchEvent[];
  stats: { label: string; home: number; away: number }[];
}
export interface TeamInput { club: string; lineup: Lineup; players: Player[]; buteur?: string }

const mulberry = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
const cap = (p: Player, k: string) => p.caps[k] ?? p.general;

function profile(t: TeamInput) {
  const by = new Map(t.players.map((p) => [p.id, p]));
  const get = (from: number, to: number) => { const r: Player[] = []; for (let n = from; n <= to; n++) { const p = by.get(t.lineup[n]); if (p) r.push(p); } return r; };
  const fw = get(1, 8), bk = get(9, 15), all = [...fw, ...bk];
  const pack = avg(fw.map((p) => (cap(p, 'Mêlée') + cap(p, 'Touche') + cap(p, 'Force') + cap(p, 'Rucking')) / 4));
  const attack = avg(bk.map((p) => (cap(p, 'Passe') + cap(p, 'Vitesse') + cap(p, 'Agilité') + cap(p, 'Vision du jeu')) / 4));
  const defense = avg(all.map((p) => (cap(p, 'Plaquage') + cap(p, 'Positionnement') + cap(p, 'Courage')) / 3));
  const kicker = (t.buteur && all.find((p) => p.nom === t.buteur)) || [...all].sort((a, b) => cap(b, 'Transformation') - cap(a, 'Transformation'))[0];
  const kick = kicker ? cap(kicker, 'Transformation') : 10;
  return { pack, attack, defense, kicker, kick, all, fw, bk, general: avg(all.map((p) => p.general)) };
}

export function simulate(home: TeamInput, away: TeamInput, seed: number): MatchResult {
  const rnd = mulberry(seed);
  const H = profile(home), A = profile(away);
  const sides = { home: { t: home, p: H }, away: { t: away, p: A } };
  const events: MatchEvent[] = [];
  let sh = 0, sa = 0;
  const poss = { home: 0, away: 0 }, terr = { home: 0, away: 0 };
  const last = (p: Player) => p.nom.split(' ').slice(-1)[0];
  const pick = (ps: Player[]) => ps[Math.floor(rnd() * ps.length)];

  for (let phase = 0; phase < 40; phase++) {
    const minute = Math.min(80, phase * 2 + 1 + Math.floor(rnd() * 2));
    const dH = (H.pack + H.attack) / 2 - (A.pack + A.attack) / 2;
    const side: 'home' | 'away' = rnd() < 0.5 + dH * 0.025 + 0.02 ? 'home' : 'away'; // léger avantage du terrain
    const att = sides[side].p, def = sides[side === 'home' ? 'away' : 'home'].p;
    poss[side]++; if (rnd() < 0.5 + (att.pack + att.attack - def.pack - def.attack) * 0.015) terr[side]++; else terr[side === 'home' ? 'away' : 'home']++;
    const edge = (att.attack + att.pack) / 2 - def.defense;
    const r = rnd();
    const push = (e: Omit<MatchEvent, 'home' | 'away' | 'minute'>, pts: number) => {
      if (side === 'home') sh += pts; else sa += pts;
      events.push({ minute, ...e, home: sh, away: sa });
    };
    const club = sides[side].t.club;
    if (r < 0.14 + edge * 0.012) {
      const sc = pick(rnd() < 0.55 ? att.bk : att.fw);
      push({ side, type: 'try', titre: `Essai · ${club}`, detail: `${sc.nom} aplatit.`, tk: 'Essai · {club}', dk: '{nom} aplatit.', v: { club, nom: sc.nom } }, 5);
      const ok = rnd() < 0.35 + att.kick * 0.03;
      if (ok) { push({ side, type: 'conv', titre: `Transformation · ${club}`, detail: `${att.kicker?.nom ?? 'Le buteur'} transforme.`, tk: 'Transformation · {club}', dk: att.kicker ? '{nom} transforme.' : 'Le buteur transforme.', v: { club, nom: att.kicker?.nom ?? '' } }, 2); }
    } else if (r < 0.25 + edge * 0.012) {
      if (rnd() < 0.3 + att.kick * 0.035) push({ side, type: 'pen', titre: `Pénalité · ${club}`, detail: `${att.kicker?.nom ?? 'Le buteur'} réussit la pénalité.`, tk: 'Pénalité · {club}', dk: att.kicker ? '{nom} réussit la pénalité.' : 'Le buteur réussit la pénalité.', v: { club, nom: att.kicker?.nom ?? '' } }, 3);
    } else if (r > 0.985) {
      const p = pick(def.all);
      events.push({ minute, side: side === 'home' ? 'away' : 'home', type: 'card', titre: `Carton jaune · ${sides[side === 'home' ? 'away' : 'home'].t.club}`, detail: `${last(p)} est sanctionné.`, tk: 'Carton jaune · {club}', dk: '{nom} est sanctionné.', v: { club: sides[side === 'home' ? 'away' : 'home'].t.club, nom: last(p) }, home: sh, away: sa });
    }
  }
  events.sort((a, b) => a.minute - b.minute);
  // Recalcule le score cumulé après le tri.
  let h = 0, a = 0;
  for (const e of events) { const pts = e.type === 'try' ? 5 : e.type === 'conv' ? 2 : e.type === 'pen' ? 3 : 0; if (e.side === 'home') h += pts; else a += pts; e.home = h; e.away = a; }
  const pct = (x: number, y: number) => Math.round((100 * x) / Math.max(1, x + y));
  const tackle = (d: number) => Math.max(60, Math.min(96, Math.round(70 + d * 1.6 + (rnd() - 0.5) * 4)));
  const scrum = (pk: number, other: number) => Math.max(55, Math.min(100, Math.round(85 + (pk - other) * 3 + (rnd() - 0.5) * 6)));
  return {
    home: home.club, away: away.club, scoreHome: h, scoreAway: a, events,
    stats: [
      { label: 'Possession', home: pct(poss.home, poss.away), away: pct(poss.away, poss.home) },
      { label: 'Territoire', home: pct(terr.home, terr.away), away: pct(terr.away, terr.home) },
      { label: 'Plaquages réussis', home: tackle(H.defense - 10), away: tackle(A.defense - 10) },
      { label: 'Mêlées gagnées', home: scrum(H.pack, A.pack), away: scrum(A.pack, H.pack) },
    ],
  };
}
