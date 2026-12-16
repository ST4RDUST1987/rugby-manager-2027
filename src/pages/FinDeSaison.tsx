import { Alert, Button, Card, Group, Loader, Stack, Table, Text, Title } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Finales } from '../components/Finales';
import { bilan, LEAGUES, nextAnnee, nouvelleSaison, standings } from '../engine/season';
import { usePlayers } from '../data/usePlayers';
import { bilanSaison, initFin, type Fin } from '../engine/finances';
import { coachForTheme, masseStaff, genStaff, startYear, type Member } from '../engine/staff';
import { centreOf, DEFAULT_PROGRAMME, themeAuto, type Programme } from '../engine/training';
import { finSaison } from '../engine/marche';
import { useT } from '../i18n';
import { useGame } from '../save/GameContext';
import { useSeason } from '../season/useSeason';

type Hist = { annee: string; champions: Record<string, string>; promus: string[]; relegues: string[]; entrainement?: { club: string; theme: string; intensite: 'legere' | 'normale' | 'intense'; centre: number; coach: number } };

export default function FinDeSaison() {
  const t = useT();
  const { ready, club, saison, leagues, league, finie } = useSeason();
  const players = usePlayers();
  const { game, setGame, downloadBackup, lastBackup } = useGame();
  if (!ready) return <Loader color="rugby" />;
  if (!finie || !league) {
    return (
      <Stack gap="md">
        <Title order={1} size="h2">{t('Fin de saison')}</Title>
        <Text c="dimmed">{t("La saison {annee} n'est pas terminée. Les phases finales ont lieu après la dernière journée de saison régulière.", { annee: saison.annee })}</Text>
        <Button component={Link} to="/calendrier" variant="default" w={200}>{t('Retour au calendrier')}</Button>
      </Stack>
    );
  }
  const b = bilan(saison);
  const rows = standings(league, saison.resultats[league.id]);
  const rang = rows.findIndex((r) => r.club === club) + 1;
  const mon = rows[rang - 1];
  const hist = (game.data.historique as Hist[] | undefined) ?? [];
  const suivante = nextAnnee(saison.annee);
  const lance = () => {
    const partants = (players ?? []).filter((p) => p.club === club && p.fin != null && p.fin <= finSaison(hist.length)).length;
    const avert = partants > 0 ? '\n' + t('{n} joueur(s) de votre club en fin de contrat partiront libres s\'ils ne sont pas prolongés.', { n: partants }) : '';
    if (!window.confirm(t('Commencer la saison {annee} ? Montée et descente seront appliquées.', { annee: suivante }) + avert)) return;
    const prog = (game.data.programme as Programme | undefined) ?? DEFAULT_PROGRAMME;
    const theme = prog.auto && players ? themeAuto(players.filter((p) => p.club === club)) : prog.theme;
    const st = game.data.staff as { club: string; membres: Member[] } | undefined;
    const staff = st && st.club === club ? st.membres : genStaff(club);
    const coach = coachForTheme(staff, theme);
    const payroll = (players ?? []).filter((p) => p.club === club).reduce((x, p) => x + p.salaire, 0);
    const fPrev = game.data.finances as Fin | undefined;
    const base = fPrev && fPrev.club === club ? fPrev : initFin(club, payroll, masseStaff(staff));
    const { fin: fin1 } = bilanSaison(base, saison.annee, payroll, masseStaff(staff), rang, rows.length);
    const finances = { ...fin1, facteur: fin1.facteur * (b.promus.includes(club) ? 1.15 : b.relegues.includes(club) ? 0.8 : 1) };
    const restants = staff.filter((m) => m.fin > startYear(saison.annee) + 1); // les contrats arrivés à terme prennent fin
    setGame({ ...game, data: { ...game.data, finances, staff: { club, membres: restants }, saison: nouvelleSaison(saison), dernierMatch: undefined, historique: [...hist, { annee: saison.annee, champions: b.champions, promus: b.promus, relegues: b.relegues, entrainement: { club, theme, intensite: prog.intensite, centre: centreOf(club), coach } }] } });
  };

  return (
    <Stack gap="md">
      <div>
        <Title order={1} size="h2">{t('Fin de saison {annee}', { annee: saison.annee })}</Title>
        <Text c="dimmed" size="sm">{t('{club} · {league} : {rang}e sur {n} avec {pts} points', { club, league: league.nom, rang, n: rows.length, pts: mon.pts })}</Text>
      </div>
      <Alert color={lastBackup ? 'green' : 'orange'} title={t('Sauvegarde')}>
        {lastBackup ? t('Dernière sauvegarde de secours : {date}.', { date: lastBackup }) + ' ' : t("Vous n'avez pas encore téléchargé de fichier de secours.") + ' '}{t('Téléchargez-en un avant de commencer la saison suivante.')}
        <Button size="xs" variant="light" ml="sm" onClick={downloadBackup}>{t('Télécharger le fichier de secours')}</Button>
      </Alert>

      <Card withBorder padding="lg">
        <Title order={2} size="h4" mb="xs">{t('Champions')}</Title>
        <Table><Table.Tbody>
          {LEAGUES.map((l) => <Table.Tr key={l.id}><Table.Td c="dimmed" w={140}>{l.nom}</Table.Td><Table.Td fw={700}>{b.champions[l.id]}</Table.Td></Table.Tr>)}
        </Table.Tbody></Table>
      </Card>

      <Card withBorder padding="lg">
        <Title order={2} size="h4" mb="xs">{t('Montée et descente')}</Title>
        <Text size="sm">{t('Montent en Top 14 :')} <b>{b.promus.join(', ')}</b></Text>
        <Text size="sm">{t('Descendent en Pro D2 :')} <b>{b.relegues.join(', ')}</b></Text>
        {b.acces && <Text size="sm" c="dimmed" mt="xs">{t("Match d'accession : {a} {sa} - {sb} {b}", { a: b.acces.a, sa: b.acces.sa, sb: b.acces.sb, b: b.acces.b })}{b.acces.prol ? ' ' + t('(prol.)') : ''}{'. '}{t('Le 14e du Top 14 descend directement, le champion de Pro D2 monte directement.')}</Text>}
        {(b.promus.includes(club) || b.relegues.includes(club)) && <Text size="sm" mt="xs" c={b.promus.includes(club) ? 'rugby.4' : 'red.4'}>{b.promus.includes(club) ? t('Votre club est promu en Top 14 !') : t('Votre club est relégué en Pro D2.')}</Text>}
      </Card>

      <Card withBorder padding="lg">
        <Title order={2} size="h4" mb="xs">{t('Phases finales · {league}', { league: league.nom })}</Title>
        <Finales tours={saison.finales.matchs[league.id]} club={club} />
      </Card>

      <Group>
        <Button color="rugby" c="#04241a" onClick={lance}>{t('Commencer la saison {annee}', { annee: suivante })}</Button>
        <Text size="sm" c="dimmed">{t('Les joueurs vieillissent et évoluent ; les retraités sont remplacés par des jeunes du club. Contrats et transferts ne sont pas encore codés.')}</Text>
      </Group>
      {leagues.length > 0 && hist.length > 0 && (
        <Card withBorder padding="lg">
          <Title order={2} size="h4" mb="xs">{t('Historique')}</Title>
          <Table><Table.Tbody>{hist.map((h) => <Table.Tr key={h.annee}><Table.Td>{h.annee}</Table.Td><Table.Td>Top 14 : {h.champions.top14}</Table.Td><Table.Td>Pro D2 : {h.champions.prod2}</Table.Td></Table.Tr>)}</Table.Tbody></Table>
        </Card>
      )}
    </Stack>
  );
}
