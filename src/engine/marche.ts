import type { Player } from '../data/types';
import { tr } from '../i18n';
import { budgetBase } from './finances';
import { indemnite, SANS_CLUB, type Transfert } from './transferts';

// Marché vivant : à chaque intersaison, les clubs prolongent ou libèrent leurs joueurs en fin de contrat,
// signent des joueurs libres et se vendent des joueurs entre eux. Tout est déterministe (même saison = mêmes mouvements),
// donc la sauvegarde ne retient que les décisions du joueur.
const mulberry = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export type TypeEvt = 'prolongation' | 'depart' | 'liberation' | 'signature' | 'transfert' | 'retour';
export interface Evenement { s: number; type: TypeEvt; id: number; nom: string; poste: string; general: number; de: string; vers: string; user: boolean }

// Année de fin de la saison d'indice s (0 = 2026-27).
export const finSaison = (s: number) => 2027 + s;

export function appliquerMarche(base: Player[], k: number, userClub: string, transferts: Transfert[], clubsJeu: string[]): { players: Player[]; evenements: Evenement[] } {
  const pl = base.map((p) => ({ ...p, fin: p.fin ?? null }));
  const byId = new Map(pl.map((p) => [p.id, p]));
  const evenements: Evenement[] = [];
  const ia = clubsJeu.filter((c) => c !== userClub);
  const evt = (s: number, type: TypeEvt, p: Player, de: string, vers: string) => evenements.push({ s, type, id: p.id, nom: p.nom, poste: p.poste, general: p.general, de, vers, user: de === userClub || vers === userClub });

  const pretDe = new Map<number, { club: string; pret: 'titulaire' | 'remplacant' }>();
  for (let s = 0; s <= k; s++) {
    // Décisions du joueur pendant la saison s (signatures, libérations, prolongations, ventes).
    for (const t of transferts) {
      if (t.k !== s) continue;
      const p = byId.get(t.id); if (!p) continue;
      if (t.pret) pretDe.set(p.id, { club: t.de, pret: t.pret }); else pretDe.delete(p.id);
      p.club = t.vers; p.salaire = t.salaire; p.fin = t.fin ?? finSaison(s) + 2;
    }
    if (s === k) break;

    // Intersaison s -> s+1 : retour des prêts (avec bonus de progression), puis fins de contrat.
    for (const [id, pd] of pretDe) {
      const p = byId.get(id); if (!p) continue;
      const r = mulberry(id * 193 + s * 41 + 9);
      const prob = pd.pret === 'titulaire' ? 0.5 : 0.2;
      const caps = { ...p.caps };
      for (const key of Object.keys(caps)) { const v = caps[key]; if (v && v > 0 && r() < prob) caps[key] = Math.min(20, v + 1); }
      const general = Object.values(caps).reduce<number>((a, v) => a + (v ?? 0), 0) / 23;
      evt(s, 'retour', p, p.club, pd.club);
      p.caps = caps; p.general = general; p.club = pd.club;
    }
    pretDe.clear();
    // Fins de contrat.
    const Y = finSaison(s);
    for (const p of pl) {
      if (p.club === SANS_CLUB || p.fin == null || p.fin > Y) continue;
      if (p.club === userClub) { evt(s, 'depart', p, p.club, SANS_CLUB); p.club = SANS_CLUB; p.fin = null; continue; }
      const r = mulberry(p.id * 131 + s * 17 + 3);
      const garde = r() < (p.general >= 12 ? 0.9 : 0.78);
      if (garde) { p.fin = Y + 1 + Math.floor(r() * 3); p.salaire = Math.round((p.salaire * 1.04) / 1000) * 1000; evt(s, 'prolongation', p, p.club, p.club); }
      else { evt(s, 'liberation', p, p.club, SANS_CLUB); p.club = SANS_CLUB; p.fin = null; }
    }
    // Les clubs signent des joueurs libres (les meilleurs partent vite).
    for (const p of pl) {
      if (p.club !== SANS_CLUB) continue;
      const r = mulberry(p.id * 53 + s * 29 + 11);
      if (r() < Math.min(0.9, Math.max(0.1, 0.25 + (p.general - 9) * 0.12)) && ia.length) {
        const vers = ia[Math.floor(r() * ia.length)];
        evt(s, 'signature', p, SANS_CLUB, vers); p.club = vers; p.fin = Y + 2;
      }
    }
    // Transferts payants entre clubs : quelques bons joueurs montent vers un club plus riche.
    const r = mulberry(s * 977 + 5);
    const cand = pl.filter((p) => p.club !== SANS_CLUB && p.club !== userClub && clubsJeu.includes(p.club) && p.general >= 12 && (p.age ?? 30) <= 31);
    const nb: Record<string, number> = {};
    for (const p of pl) nb[p.club] = (nb[p.club] ?? 0) + 1;
    for (let i = 0; i < 10 && cand.length; i++) {
      const p = cand.splice(Math.floor(r() * cand.length), 1)[0];
      const riches = ia.filter((c) => budgetBase(c) >= budgetBase(p.club) * 1.1 && c !== p.club);
      if (!riches.length || nb[p.club] <= 32) continue;
      const vers = riches[Math.floor(r() * riches.length)];
      evt(s, 'transfert', p, p.club, vers); nb[p.club]--; p.club = vers; p.fin = Y + 3;
    }
  }
  return { players: pl, evenements };
}

// Offres d'autres clubs pour des joueurs du club du joueur, pour la saison k (déterministe, traitées une à une).
export interface Offre { id: number; nom: string; poste: string; general: number; salaire: number; acheteur: string; montant: number }
export function offresRecues(players: Player[], k: number, userClub: string, clubsJeu: string[], traitees: number[]): Offre[] {
  const ia = clubsJeu.filter((c) => c !== userClub);
  const out: Offre[] = [];
  for (const p of players) {
    if (p.club !== userClub || traitees.includes(p.id)) continue;
    const r = mulberry(p.id * 71 + k * 1013 + 7);
    if (p.general < 11.5 || r() > 0.04 + (p.general - 11.5) * 0.05) continue;
    const riches = ia.filter((c) => budgetBase(c) >= budgetBase(userClub) * 0.9);
    if (!riches.length) continue;
    const acheteur = riches[Math.floor(r() * riches.length)];
    const montant = Math.round((Math.max(indemnite({ ...p, club: 'x' }), 60000) * (0.9 + r() * 0.5)) / 5000) * 5000;
    out.push({ id: p.id, nom: p.nom, poste: p.poste, general: p.general, salaire: p.salaire, acheteur, montant });
  }
  return out.sort((a, b) => b.general - a.general).slice(0, 3);
}

// Texte d'un événement dans la langue courante.
export function texteEvt(e: Evenement): string {
  if (e.type === 'prolongation') return tr('{nom} ({club}) prolonge son contrat.', { nom: e.nom, club: e.de });
  if (e.type === 'depart') return tr('{nom} quitte votre club libre : contrat arrivé à terme.', { nom: e.nom });
  if (e.type === 'liberation') return tr('{nom} n\'est pas prolongé par {club} et devient libre.', { nom: e.nom, club: e.de });
  if (e.type === 'signature') return tr('{nom} signe à {club} (joueur libre).', { nom: e.nom, club: e.vers });
  if (e.type === 'retour') return tr('{nom} revient de prêt de {club}.', { nom: e.nom, club: e.de });
  return tr('{nom} quitte {de} pour {vers}.', { nom: e.nom, de: e.de, vers: e.vers });
}
