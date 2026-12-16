import { Alert, Badge, Button, Card, Group, Loader, SegmentedControl, Stack, Table, Text, Title } from '@mantine/core';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Finales } from '../components/Finales';
import { clubSchedule, fmtDate, roundDate, totalRounds } from '../engine/season';
import { useT } from '../i18n';
import { useGame } from '../save/GameContext';
import { useSeason } from '../season/useSeason';

const RES_BG = { V: '#1d3a2f', N: '#2b2f1d', D: '#3a1f1f' } as const;

export default function Calendrier() {
  const t = useT();
  const { ready, club, saison, league, phase, finie, afficheFinale, label, jouer } = useSeason();
  const { game, setGame } = useGame();
  const [filtre, setFiltre] = useState('tous');
  if (!ready) return <Loader color="rugby" />;
  if (!league) return <Text c="dimmed">{t("Ce club ne fait partie d'aucun championnat jouable.")}</Text>;

  const total = totalRounds(league);
  const sched = clubSchedule(league, club, saison);
  const rows = sched.filter((s): s is NonNullable<typeof s> => !!s && (filtre === 'tous' || (filtre === 'dom' ? s.home : !s.home)));
  const last = Math.min(saison.journee, total) - 1;
  const lastRes = last >= 0 ? saison.resultats[league.id][last] : null;
  const etat = phase === 'reguliere' ? t('journée {n}', { n: saison.journee + 1 }) : phase === 'finales' ? t('phases finales') : t('saison terminée');
  const finales = saison.finales.matchs[league.id];

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={1} size="h2">{t('Calendrier')}</Title>
          <Text c="dimmed" size="sm">{t('{club} · {league} · saison {annee} · {etat}', { club, league: league.nom, annee: saison.annee, etat })}</Text>
        </div>
        <Group>
          <SegmentedControl value={filtre} onChange={setFiltre} data={[{ label: t('Tous les matchs'), value: 'tous' }, { label: t('Domicile'), value: 'dom' }, { label: t('Extérieur'), value: 'ext' }]} />
          <Button variant="default" disabled={saison.journee === 0} onClick={() => { if (window.confirm(t('Recommencer la saison à zéro ? Tous les résultats seront effacés.'))) setGame({ ...game, data: { ...game.data, saison: undefined, dernierMatch: undefined } }); }}>{t('Recommencer la saison')}</Button>
          <Button color="rugby" c="#04241a" onClick={jouer}>{label}</Button>
        </Group>
      </Group>

      {phase === 'finales' && (
        <Alert color="blue" title={t('Phases finales')}>
          {afficheFinale ? t('Votre club est qualifié : {a} contre {b}.', { a: afficheFinale[0], b: afficheFinale[1] }) : t("Votre club n'est pas qualifié pour ce tour : les matchs seront simulés sans vous.")}
        </Alert>
      )}
      {finie && (
        <Alert color="orange" title={t('Saison terminée')}>
          {t("Passez à l'écran de fin de saison pour voir le bilan, télécharger votre sauvegarde et commencer la suivante.")} <Button component={Link} to="/fin-de-saison" size="xs" variant="light" ml="sm">{t('Fin de saison')}</Button>
        </Alert>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <Card withBorder padding="sm" style={{ flex: '1.4 1 460px', minWidth: 0 }}>
          <Title order={2} size="h4" m="xs">{t('Calendrier du {club}', { club })}</Title>
          <div style={{ overflowX: 'auto', maxHeight: 640, overflowY: 'auto' }}>
            <Table verticalSpacing={6} style={{ whiteSpace: 'nowrap' }} stickyHeader>
              <Table.Thead><Table.Tr><Table.Th>{t('Journée')}</Table.Th><Table.Th>{t('Date')}</Table.Th><Table.Th>{t('Lieu')}</Table.Th><Table.Th>{t('Adversaire')}</Table.Th><Table.Th>{t('Score')}</Table.Th></Table.Tr></Table.Thead>
              <Table.Tbody>
                {rows.map((s) => (
                  <Table.Tr key={s.round} style={s.round === saison.journee ? { background: 'rgba(76,199,150,.10)' } : undefined}>
                    <Table.Td>{t('J{n}', { n: s.round + 1 })}</Table.Td>
                    <Table.Td>{fmtDate(roundDate(s.round, saison.annee))}</Table.Td>
                    <Table.Td>{s.home ? t('Domicile') : t('Extérieur')}</Table.Td>
                    <Table.Td fw={s.round === saison.journee ? 700 : 400}>{s.opponent}</Table.Td>
                    <Table.Td>{s.result ? <span style={{ background: RES_BG[s.result], padding: '2px 10px', borderRadius: 6, fontWeight: 700 }}>{s.mine} - {s.theirs}</span> : '–'}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </div>
        </Card>

        <Card withBorder padding="lg" style={{ flex: '1 1 340px', minWidth: 0 }}>
          {finales.length > 0 ? (
            <>
              <Title order={2} size="h4" mb="xs">{t('Phases finales · {league}', { league: league.nom })}</Title>
              <Finales tours={finales} club={club} />
            </>
          ) : (
            <>
              <Title order={2} size="h4" mb="xs">{lastRes ? t('Résultats de la journée {n}', { n: last + 1 }) : t('Résultats')}</Title>
              {!lastRes && <Text size="sm" c="dimmed">{t("Aucune journée jouée pour l'instant. Cliquez sur « Jouer la journée 1 ».")}</Text>}
              {lastRes?.map(([h, a, sh, sa], i) => (
                <Group key={i} justify="space-between" wrap="nowrap" gap="xs" py={8} style={{ borderTop: '1px solid #27382f' }}>
                  <Text size="sm" style={{ flex: 1 }} fw={league.clubs[h] === club ? 700 : 400}>{league.clubs[h]}</Text>
                  <Badge variant="light" color="gray" radius="sm">{sh} - {sa}</Badge>
                  <Text size="sm" style={{ flex: 1 }} ta="right" fw={league.clubs[a] === club ? 700 : 400}>{league.clubs[a]}</Text>
                </Group>
              ))}
              {phase === 'reguliere' && saison.journee >= total && <Text size="xs" c="dimmed" mt="md">{t('Votre championnat est terminé : les autres finissent leur saison régulière.')}</Text>}
            </>
          )}
        </Card>
      </div>
    </Stack>
  );
}
