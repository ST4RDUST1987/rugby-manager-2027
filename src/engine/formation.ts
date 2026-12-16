import infra from '../data/infra.json';
import { POSTES, type Player } from '../data/types';
import { finSaison } from './marche';
import { LEAGUES } from './season';

// Joueur issu du centre de formation et promu en équipe première : on garde son profil au moment de la promotion.
// k = nombre de saisons terminées à ce moment-là ; il évolue ensuite comme les autres joueurs.
export interface Promu { joueur: Player; k: number }

// ---------------------------------------------------------------------------------------------------------------
// Centre de formation : académie déterministe, calculée à partir de (club, k, effectif) — rien n'est sauvegardé
// avant la promotion d'un jeune (qui, lui, est copié dans game.data.promus).

const mulberry = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const generalOf = (caps: Record<string, number | null>) => Object.values(caps).reduce<number>((s, v) => s + (v ?? 0), 0) / 23;

const PRENOMS_FR = ['Enzo', 'Noah', 'Léo', 'Gabin', 'Timéo', 'Evan', 'Mathéo', 'Rayan', 'Sacha', 'Ethan', 'Lilian', 'Adrien', 'Dorian', 'Florian', 'Corentin', 'Jordan', 'Alexis', 'Kévin', 'Anthony', 'Quentin'];
const NOMS_FR = ['Dupuy', 'Lasserre', 'Sarrazin', 'Cazaux', 'Duprat', 'Larrieu', 'Camou', 'Barthe', 'Soulier', 'Pouget', 'Marty', 'Delmas', 'Escande', 'Fargues', 'Lamothe', 'Teyssier', 'Cazalet', 'Peyrat', 'Gaillard', 'Berthier'];
const PRENOMS_EN = ['Archie', 'Rory', 'Cameron', 'Fraser', 'Kieran', 'Aidan', 'Declan', 'Owen', 'Callan', 'Tadhg', 'Ross', 'Jamie', 'Billy', 'Charlie', 'Freddie', 'Alfie', 'Seb', 'Joe', 'Will', 'Sam'];
const NOMS_EN = ['Mitchell', 'Fraser', 'Doyle', 'Hopkins', 'Barnes', 'Nolan', 'Gibson', 'Lawson', 'Pearce', 'Dixon', 'Morgan', 'Bennett', 'Henderson', 'Griffiths', 'McKay', 'Reynolds', 'Carter', 'Marshall', 'Webb', 'Fox'];

export const AGE_LIBERATION = 21; // un jeune non promu est libéré à cet âge
export const AGE_ESPOIR = 25; // « espoir » de l'effectif : moins de 25 ans
export const nbPromotion = (noteCentre: number) => 3 + noteCentre;
export const noteCentre = (club: string): number => (infra as Record<string, { formation?: number }>)[club]?.formation ?? 3;
export const LIBELLES_CENTRE = ['Rudimentaire', 'Modeste', 'Correct', 'Performant', 'Référence européenne'];
const FRANCAIS = new Set(LEAGUES.filter((l) => l.id === 'top14' || l.id === 'prod2').flatMap((l) => l.clubs));
export const clubFrancais = (club: string) => FRANCAIS.has(club);

export interface Jeune { joueur: Player; potentiel: number } // potentiel = valeur réelle (cachée au joueur)

export const niveauClub = (players: Player[], club: string) => {
  const top = players.filter((p) => p.club === club).map((p) => p.general).sort((a, b) => b - a).slice(0, 23);
  return top.length ? top.reduce((s, v) => s + v, 0) / top.length : 10;
};

// Académie du club à la saison k (k = saisons terminées) : jeunes de 17 à 20 ans, hors joueurs déjà promus.
export function academie(club: string, k: number, players: Player[], promusIds: Set<number>): Jeune[] {
  const nc = noteCentre(club);
  const n = nbPromotion(nc);
  const fr = clubFrancais(club);
  const niv = niveauClub(players, club);
  const parPoste = new Map<string, Player[]>();
  for (const p of players) if (p.club === club) { const a = parPoste.get(p.poste); if (a) a.push(p); else parPoste.set(p.poste, [p]); }
  const out: Jeune[] = [];
  const used = new Set<number>();
  for (let s = Math.max(0, k - 4); s <= k; s++) {
    for (let i = 0; i < n; i++) {
      const rnd = mulberry(hash(`${club}|${s}|${i}`));
      const a0 = 17 + (i % 3); // âge à l'entrée : 17, 18 ou 19 ans
      const ans = k - s;
      const age = a0 + ans;
      let id = 500000 + (hash(`${club}|${s}|${i}|id`) % 4000000);
      while (used.has(id)) id++;
      used.add(id);
      if (age >= AGE_LIBERATION || promusIds.has(id)) continue;
      const poste = POSTES[Math.floor(((i * 7 + s * 3 + Math.floor(rnd() * 3)) % 9 + 9) % 9)];
      const pool = (parPoste.get(poste) ?? []).filter((p) => (p.age ?? 26) >= 22);
      const pool2 = pool.length ? pool : parPoste.get(poste) ?? players.filter((p) => p.poste === poste);
      const modele = pool2.length ? pool2[Math.floor(rnd() * pool2.length)] : undefined;
      // niveau à l'entrée, potentiel, puis progression vers le potentiel (≈ 40 % de l'écart restant par an)
      const niv0 = clamp(niv - 4 + 0.5 * nc + (rnd() - 0.5) * 2.4 + (rnd() - 0.5) * 1.2, 5, 14);
      const marge = (1.2 + 0.7 * nc) * (a0 === 17 ? 1.3 : a0 === 18 ? 1 : 0.75) + rnd() * 1.6 - 0.4;
      const pot = clamp(niv0 + Math.max(0.3, marge), 6, 17);
      const niveau = niv0 + (pot - niv0) * (1 - Math.pow(0.6, ans));
      const rm = mulberry(hash(`${club}|${s}|${i}|caps`));
      const caps: Record<string, number | null> = {};
      const ratio = niveau / Math.max(5, modele?.general ?? niveau);
      for (const [c, v] of Object.entries(modele?.caps ?? {})) caps[c] = v === null ? null : clamp(Math.round(v * ratio + (rm() - 0.5) * 2.4), 1, 20);
      const prenoms = fr ? PRENOMS_FR : PRENOMS_EN, noms = fr ? NOMS_FR : NOMS_EN;
      const nom = `${prenoms[Math.floor(rnd() * prenoms.length)]} ${noms[Math.floor(rnd() * noms.length)]}`;
      const general = generalOf(caps);
      out.push({
        potentiel: Math.max(pot, general),
        joueur: {
          id, nom, poste, nat: fr ? 'France' : modele?.nat ?? 'Angleterre', naissance: `${2026 + k - age}-06-15`, age, club, caps,
          taille: modele?.taille ?? null, poids: modele?.poids ?? null, general, salaire: salairePromotion(general), jiff: fr ? true : null, fin: finSaison(k) + 3,
        },
      });
    }
  }
  return out.sort((x, y) => y.potentiel - x.potentiel);
}

// Salaire de promotion : 30 000 € à 70 000 € selon le niveau (8 → 30 000 ; 14 et plus → 70 000).
export const salairePromotion = (general: number) => Math.round((30000 + clamp((general - 8) / 6, 0, 1) * 40000) / 1000) * 1000;

// Potentiel réel d'un joueur déjà dans l'effectif (déterministe : âge, niveau, graine par id).
export function potentielEffectif(p: Player): number {
  const age = p.age ?? 26;
  if (age >= AGE_ESPOIR + 3) return p.general;
  const rnd = mulberry(p.id * 2654435 + 17);
  return clamp(p.general + Math.max(0, 25 - age) * 0.3 * (0.5 + rnd()) + (age <= 20 ? 0.4 : 0), p.general, 17);
}

// Incertitude (± points) de l'estimation : diminue avec la note du centre et la compétence du recruteur (0 si absent).
export const incertitude = (noteC: number, skillRecruteur: number) => clamp(2.4 - 0.25 * noteC - 0.07 * skillRecruteur, 0.5, 2.4);
// Fourchette estimée : le centre de la fourchette est décalé de façon déterministe par rapport à la vérité.
export function estimation(id: number, pot: number, err: number): [number, number] {
  const c = pot + (mulberry(id * 40503 + 7)() - 0.5) * err;
  return [Math.max(1, c - err), Math.min(20, c + err)];
}
