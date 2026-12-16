import { Anchor, Button, Card, Group, Loader, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Kpi } from '../components/Kpi';
import { usePlayers } from '../data/usePlayers';
import type { Lineup } from '../engine/lineup';
import type { MatchResult } from '../engine/match';
import { clubSchedule, fmtDate, roundDate, standings } from '../engine/season';
import { finSaison } from '../engine/marche';
import { budgetOf, plafond, type Fin } from '../engine/finances';
import { meur, note } from '../format';
import { useSeason } from '../season/useSeason';
import { useGame } from '../save/GameContext';
import { useT } from '../i18n';
import { ordinal } from '../i18n/labels';

const DEFAULT_CLUB = 'Stade Toulousain';

export default function Accueil() {
  const t = useT();
  const players = usePlayers();
  const { game, lastBackup } = useGame();
  const club = (game.data.clubName as string | undefined) ?? DEFAULT_CLUB;
  const comp = game.data.composition as { club: string; lineup: Lineup } | undefined;
  const adversaire = game.data.adversaire as string | undefined;
  const dernier = (game.data.dernierMatch as { result: MatchResult } | undefined)?.result;
  const systeme = (game.data.tactique as { systeme?: string } | undefined)?.systeme ?? '1-3-3-1';

  const { saison, league, finie, phase, afficheFinale, label, jouer } = useSeason();
  if (!players) return <Loader color="rugby" />;
  const squad = players.filter((p) => p.club === club);
  const payroll = squad.reduce((s, p) => s + p.salaire, 0);
  const top = [...squad].sort((a, b) => b.general - a.general).slice(0, 23);
  const level = top.length ? top.reduce((s, p) => s + p.general, 0) / top.length : 0;
  const rows = league ? standings(league, saison.resultats[league.id]) : [];
  const rang = rows.findIndex((r) => r.club === club) + 1;
  const mon = rows.find((r) => r.club === club);
  const sched = league ? clubSchedule(league, club, saison) : [];
  const joues = sched.filter((s): s is NonNullable<typeof s> => !!s && !!s.result);
  const forme = joues.slice(-5).map((s) => s.result).join(' ');
  const prochain = league && phase === 'reguliere' ? sched[saison.journee] : null;
  const hasJiff = squad.some((p) => p.jiff !== null);

  // Tâches calculées à partir de l'état réel du jeu.
  const byId = new Map(squad.map((p) => [p.id, p]));
  const lineup = comp && comp.club === club ? Object.fromEntries(Object.entries(comp.lineup).filter(([, id]) => byId.has(id))) : {};
  const nFilled = Object.keys(lineup).length;
  const nJiff = Object.values(lineup).filter((id) => byId.get(id)?.jiff).length;
  const todo: { c: string; a: string; b: string; to?: string }[] = [];
  if (nFilled < 23) todo.push({ c: '#ff8787', a: t('Feuille de match incomplète'), b: t('{n} joueurs sur 23 alignés.', { n: nFilled }), to: '/composition' });
  else if (hasJiff && nJiff < 16) todo.push({ c: '#ffa94d', a: t('Quota JIFF non atteint'), b: t('{n} JIFF alignés, objectif 16.', { n: nJiff }), to: '/composition' });
  if (!lastBackup) todo.push({ c: '#ffa94d', a: t('Aucune sauvegarde de secours'), b: t('Téléchargez le fichier de secours depuis le menu de gauche.') });
  const fin = game.data.finances as Fin | undefined;
  const capInfo = league ? plafond(league.id, budgetOf(club, fin && fin.club === club ? fin.facteur : 1), ((game.data.historique as unknown[] | undefined) ?? []).length) : null;
  if (capInfo && payroll > capInfo.montant) todo.push({ c: '#ff8787', a: t('Plafond salarial dépassé'), b: t('{a} pour un plafond de {b}.', { a: meur(payroll), b: meur(capInfo.montant) }), to: '/finances' });
  if (fin && fin.club === club && fin.tresorerie < 0) todo.push({ c: '#ff8787', a: t('Trésorerie négative'), b: t('Solde : {m}.', { m: meur(fin.tresorerie) }), to: '/finances' });
  const kSaisons = ((game.data.historique as unknown[] | undefined) ?? []).length;
  const nFin = squad.filter((p) => p.fin != null && p.fin <= 2027 + kSaisons).length;
  if (nFin > 0) todo.push({ c: '#ffa94d', a: t('Contrats arrivant à échéance'), b: t('{n} joueur(s) libres à la fin de la saison si non prolongés.', { n: nFin }), to: '/recrutement' });
  const nFin2 = squad.filter((p) => p.fin === 2027 + kSaisons + 1).length;
  if (nFin2 > 0) todo.push({ c: '#74c0fc', a: t("Contrats expirant l'an prochain"), b: t('{n} joueur(s) dont le contrat se termine en {annee}.', { n: nFin2, annee: finSaison(kSaisons) + 1 }), to: '/recrutement' });
  if (finie) todo.push({ c: '#ffa94d', a: t('Saison terminée'), b: t('Bilan, montées et descentes, sauvegarde.'), to: '/fin-de-saison' });
  if (!dernier) todo.push({ c: '#74c0fc', a: t('Aucun match joué'), b: t('Cliquez sur « Jouer la journée 1 ».') });

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={1} size="h2">{t('Tableau de bord')}</Title>
          <Text c="dimmed" size="sm">{club} · {t('saison {s}', { s: saison.annee })}</Text>
        </div>
        <Button color="rugby" c="#04241a" disabled={!league} onClick={jouer}>{label} →</Button>
      </Group>

      <SimpleGrid cols={{ base: 2, md: 4 }}>
        <Kpi label={t('Classement')} value={mon && mon.j ? ordinal(rang) : '–'} sub={mon && mon.j ? t('{pts} pts · {diff} de différence', { pts: mon.pts, diff: `${mon.diff > 0 ? '+' : ''}${mon.diff}` }) : league?.nom} />
        <Kpi label={t('Forme (5 derniers)')} value={forme || '–'} sub={joues.length ? t('{v} victoire(s) sur {n} match(s)', { v: joues.filter((s) => s.result === 'V').length, n: joues.length }) : t('Aucun match joué')} />
        <Kpi label={t("Niveau de l'équipe")} value={note(level)} sub={t('Système {s} · {n} joueurs', { s: systeme, n: squad.length })} />
        <Kpi label={t('Masse salariale')} value={meur(payroll)} sub={hasJiff ? t('Plafond Top 14 : {m}', { m: meur(11e6) }) : undefined} />
      </SimpleGrid>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <Card withBorder padding="lg" style={{ flex: '2 1 460px', minWidth: 0 }}>
          <Group justify="space-between" mb="sm"><Title order={2} size="h4">{t('Prochain match')}</Title>{league && <Text size="sm" c="dimmed">{league.nom} · {phase === 'reguliere' ? t('J{n}', { n: saison.journee + 1 }) : phase === 'finales' ? t('phases finales') : t('saison terminée')}</Text>}</Group>
          <Group justify="space-around" py="md" style={{ borderTop: '1px solid #27382f', borderBottom: '1px solid #27382f' }}>
            {prochain ? (<><Text fw={600}>{prochain.home ? club : prochain.opponent}</Text><Text c="dimmed" fw={700}>{t('vs')}</Text><Text fw={600}>{prochain.home ? prochain.opponent : club}</Text></>) : afficheFinale ? (<><Text fw={600}>{afficheFinale[0]}</Text><Text c="dimmed" fw={700}>{t('vs')}</Text><Text fw={600}>{afficheFinale[1]}</Text></>) : <Text c="dimmed">{finie ? t('La saison est terminée.') : phase === 'finales' ? t('Votre club n\'est pas qualifié pour ce tour.') : t('Pas de match cette semaine.')}</Text>}
          </Group>
          {prochain && <Text size="sm" c="dimmed" mt="sm">{prochain.home ? t('À domicile') : t('À l\'extérieur')} · {fmtDate(roundDate(saison.journee, saison.annee))}</Text>}
          {dernier && (<>
            <Title order={2} size="h4" mt="lg" mb="sm">{t('Dernier match')}</Title>
            <Group justify="space-around" py="md" style={{ borderTop: '1px solid #27382f' }}>
              <Text fw={600}>{dernier.home}</Text>
              <Text fz={28} fw={700}>{dernier.scoreHome} <Text span c="dimmed">-</Text> {dernier.scoreAway}</Text>
              <Text fw={600}>{dernier.away}</Text>
            </Group>
          </>)}
        </Card>

        <Card withBorder padding="lg" style={{ flex: '1 1 300px', minWidth: 0 }}>
          <Title order={2} size="h4" mb="xs">{t('À traiter')}</Title>
          {todo.length === 0 && <Text c="dimmed" size="sm">{t("Rien d'urgent. Tout est en ordre.")}</Text>}
          {todo.map((t) => (
            <Group key={t.a} wrap="nowrap" align="flex-start" gap="md" py={10} style={{ borderTop: '1px solid #27382f' }}>
              <span style={{ marginTop: 7, width: 8, height: 8, borderRadius: '50%', background: t.c, flex: '0 0 8px' }} />
              <div>
                <Text fw={600} size="sm">{t.to ? <Anchor component={Link} to={t.to} c="#e3ede7">{t.a}</Anchor> : t.a}</Text>
                <Text size="sm" c="dimmed">{t.b}</Text>
              </div>
            </Group>
          ))}
        </Card>
      </div>
    </Stack>
  );
}
