import { useEffect, useMemo, useState } from 'react';
import { evoluer, rosterAt } from '../engine/evolution';
import { appliquerMarche } from '../engine/marche';
import { LEAGUES } from '../engine/season';
import type { Transfert } from '../engine/transferts';
import type { Promu } from '../engine/formation';
import type { Training } from '../engine/training';
import { useGame } from '../save/GameContext';
import type { Player } from './types';

// Les joueurs de base sont chargés une seule fois, à la demande (le fichier pèse environ 1,6 Mo).
let cache: Player[] | null = null;
let pending: Promise<Player[]> | null = null;

function load(): Promise<Player[]> {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = import('./players.json').then((m) => {
      cache = m.default as Player[];
      return cache;
    });
  }
  return pending;
}

function useBase(): Player[] | null {
  const [players, setPlayers] = useState<Player[] | null>(cache);
  useEffect(() => {
    let alive = true;
    load().then((p) => { if (alive) setPlayers(p); });
    return () => { alive = false; };
  }, []);
  return players;
}

// Nombre de saisons terminées : c'est lui qui détermine l'évolution des joueurs.
function useHistorique(): (Training | undefined)[] {
  const { game } = useGame();
  const h = (game.data.historique as { entrainement?: Training }[] | undefined) ?? [];
  return useMemo(() => h.map((x) => x.entrainement), [h]);
}

const CLUBS = LEAGUES.flatMap((l) => l.clubs);

// Joueurs dans leur état actuel (après évolution).
export function usePlayers(): Player[] | null {
  const base = useBase();
  const tr = useHistorique(); const k = tr.length;
  const { game } = useGame();
  const transferts = (game.data.transferts as Transfert[] | undefined) ?? [];
  const userClub = (game.data.clubName as string | undefined) ?? 'Stade Toulousain';
  const promus = (game.data.promus as Promu[] | undefined) ?? [];
  return useMemo(() => {
    if (!base) return null;
    // Les jeunes promus évoluent à partir de leur saison de promotion.
    const evolues = promus.flatMap((q) => evoluer([q.joueur], q.k, k, tr));
    return appliquerMarche([...rosterAt(base, k, tr), ...evolues], k, userClub, transferts, CLUBS).players;
  }, [base, k, tr, transferts, promus, userClub]);
}

// Joueurs tels qu'ils étaient à la saison précédente, par identifiant (null à la première saison).
export function usePrevious(): Map<number, Player> | null {
  const base = useBase();
  const tr = useHistorique(); const k = tr.length;
  return useMemo(() => (base && k > 0 ? new Map(rosterAt(base, k - 1, tr).map((p) => [p.id, p])) : null), [base, k, tr]);
}

// Mouvements du marché (fins de contrat, signatures, transferts) et joueurs de la saison courante, pour l'écran Recrutement.
export function useMarche() {
  const base = useBase();
  const tr = useHistorique(); const k = tr.length;
  const { game } = useGame();
  const transferts = (game.data.transferts as Transfert[] | undefined) ?? [];
  const userClub = (game.data.clubName as string | undefined) ?? 'Stade Toulousain';
  return useMemo(() => (base ? appliquerMarche(rosterAt(base, k, tr), k, userClub, transferts, CLUBS).evenements : []), [base, k, tr, transferts, userClub]);
}
