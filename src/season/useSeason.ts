import { useNavigate } from 'react-router-dom';
import { useT } from '../i18n';
import { usePlayers } from '../data/usePlayers';
import { autoLineup, type Lineup } from '../engine/lineup';
import type { Etat } from '../engine/absences';
import { accesPair, emptySaison, finalePairs, leagueOfClub, leaguesOf, phaseOf, playStep, TOURS, type Saison } from '../engine/season';
import { useGame } from '../save/GameContext';

export const DEFAULT_CLUB = 'Stade Toulousain';

export function useSeason() {
  const t = useT();
  const players = usePlayers();
  const { game, setGame } = useGame();
  const navigate = useNavigate();
  const club = (game.data.clubName as string | undefined) ?? DEFAULT_CLUB;
  const saison = (game.data.saison as Saison | undefined) ?? emptySaison();
  const leagues = leaguesOf(saison);
  const league = leagueOfClub(saison, club);
  const phase = phaseOf(saison);
  const finie = phase === 'terminee';
  // Le club du joueur est-il encore en course dans le tour de phases finales à venir ?
  const pairsDuTour = phase !== 'finales' ? [] : saison.finales.tour === 3 ? [accesPair(saison)].filter((x): x is [string, string] => !!x) : league ? finalePairs(league, saison, saison.finales.tour) : [];
  const afficheFinale = pairsDuTour.find(([a, b]) => a === club || b === club) ?? null;
  const label = phase === 'reguliere' ? t('Jouer la journée {n}', { n: saison.journee + 1 }) : phase === 'finales' ? t('Jouer : {tour}', { tour: t(TOURS[saison.finales.tour]) }) : t('Voir la fin de saison');

  const jouer = () => {
    if (finie) { navigate('/fin-de-saison'); return; }
    if (!players || !league) return;
    const mine = players.filter((p) => p.club === club);
    const comp = game.data.composition as { club: string; lineup: Lineup; buteur?: string } | undefined;
    const ids = new Set(mine.map((p) => p.id));
    const valid = comp && comp.club === club ? Object.values(comp.lineup).filter((id) => ids.has(id)).length : 0;
    const lineup = comp && valid >= 15 ? comp.lineup : autoLineup(mine);
    const { saison: next, userMatch } = playStep(saison, players, { club, lineup, buteur: comp?.buteur }, game.data.etat as Etat | undefined);
    setGame({ ...game, data: { ...game.data, saison: next, ...(userMatch ? { dernierMatch: { result: userMatch } } : {}) } });
    navigate(userMatch ? '/match' : phaseOf(next) === 'terminee' ? '/fin-de-saison' : '/calendrier', userMatch ? { state: { replay: true } } : undefined);
  };

  return { ready: !!players, club, saison, leagues, league, phase, finie, afficheFinale, label, jouer };
}
