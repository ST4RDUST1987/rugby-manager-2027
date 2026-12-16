import { Card, Group, Loader, SegmentedControl, Stack, Table, Text, Title } from '@mantine/core';
import { useState } from 'react';
import { Finales } from '../components/Finales';
import { standings, totalRounds, type LeagueId } from '../engine/season';
import { useT } from '../i18n';
import { useSeason } from '../season/useSeason';

export default function Classements() {
  const t = useT();
  const { ready, club, saison, leagues, league: mine } = useSeason();
  const [id, setId] = useState<LeagueId>(mine?.id ?? 'top14');
  if (!ready) return <Loader color="rugby" />;
  const league = leagues.find((l) => l.id === id)!;
  const res = saison.resultats[id];
  const rows = standings(league, res);
  const zone = (pos: number) => league.zones.find((z) => pos >= z.from && pos <= z.to);

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={1} size="h2">{t('Classements')}</Title>
          <Text c="dimmed" size="sm">{t(res.length > 1 ? '{league} · après {n} journées sur {total}' : '{league} · après {n} journée sur {total}', { league: league.nom, n: res.length, total: totalRounds(league) })}</Text>
        </div>
        <SegmentedControl value={id} onChange={(v) => setId(v as LeagueId)} data={leagues.map((l) => ({ label: l.nom, value: l.id }))} />
      </Group>
      <Card withBorder padding="sm">
        <div style={{ overflowX: 'auto' }}>
          <Table verticalSpacing={6} highlightOnHover style={{ whiteSpace: 'nowrap' }}>
            <Table.Thead>
              <Table.Tr><Table.Th>#</Table.Th><Table.Th>{t('Club')}</Table.Th>{['Pts', 'J', 'V', 'N', 'D', 'Pour', 'Contre', 'Diff.', 'Bonus'].map((h) => <Table.Th key={h} ta="right">{t(h)}</Table.Th>)}</Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((r, i) => {
                const z = zone(i + 1);
                const me = r.club === club;
                return (
                  <Table.Tr key={r.club} style={me ? { background: 'rgba(76,199,150,.10)' } : undefined}>
                    <Table.Td><span style={{ display: 'inline-block', width: 4, height: 18, borderRadius: 2, background: z?.color ?? 'transparent', verticalAlign: 'middle', marginRight: 8 }} />{i + 1}</Table.Td>
                    <Table.Td fw={me ? 700 : 400}>{r.club}</Table.Td>
                    <Table.Td ta="right" fw={700}>{r.pts}</Table.Td>
                    <Table.Td ta="right">{r.j}</Table.Td><Table.Td ta="right">{r.v}</Table.Td><Table.Td ta="right">{r.n}</Table.Td><Table.Td ta="right">{r.d}</Table.Td>
                    <Table.Td ta="right">{r.pf}</Table.Td><Table.Td ta="right">{r.pc}</Table.Td>
                    <Table.Td ta="right">{r.diff > 0 ? '+' : ''}{r.diff}</Table.Td><Table.Td ta="right">{r.bonus}</Table.Td>
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        </div>
      </Card>
      <Group gap="lg">
        {league.zones.map((z) => <Group key={z.label} gap={6}><span style={{ width: 12, height: 12, borderRadius: 3, background: z.color }} /><Text size="sm" c="dimmed">{t(z.label)}</Text></Group>)}
      </Group>
      {saison.finales.matchs[id].some((t) => t.length > 0) && <Card withBorder padding="lg"><Title order={2} size="h4" mb="xs">{t('Phases finales')}</Title><Finales tours={saison.finales.matchs[id]} club={club} /></Card>}
      <Text size="xs" c="dimmed">{t('Barème : 4 points la victoire, 2 le nul, +1 pour 4 essais ou plus, +1 pour une défaite de 7 points ou moins. En phases finales, un match nul est départagé par une prolongation.')}</Text>
    </Stack>
  );
}
