import { Anchor, Badge, Card, Group, Loader, Progress, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';
import { ordinal } from '../i18n/labels';
import { Link } from 'react-router-dom';
import { Kpi } from '../components/Kpi';
import infra from '../data/infra.json';
import { budgetBase, budgetOf, type Fin } from '../engine/finances';
import { standings } from '../engine/season';
import { genStaff, ROLES, type Member } from '../engine/staff';
import { objectifSaison } from '../engine/vision';
import { meur } from '../format';
import { useT } from '../i18n';
import { useGame } from '../save/GameContext';
import { useSeason } from '../season/useSeason';

type Hist = { annee: string; champions?: Record<string, string>; promus?: string[]; relegues?: string[]; rang?: number; ligue?: string; objectifAtteint?: boolean };
type Infra = { centre?: number; formation?: number; medical?: number; echauffement?: number };
const INFRAS: [keyof Infra, string][] = [['centre', "Centre d'entraînement"], ['formation', 'Centre de formation'], ['medical', 'Infrastructure médicale'], ['echauffement', "Zone d'échauffement"]];

export default function InfosClub() {
  const t = useT();
  const { ready, club, saison, league } = useSeason();
  const { game } = useGame();
  if (!ready) return <Loader color="rugby" />;

  const fin = game.data.finances as Fin | undefined;
  const budget = budgetOf(club, fin && fin.club === club ? fin.facteur : 1);
  const inf = (infra as Record<string, Infra>)[club] ?? {};
  const rangBudget = league ? [...league.clubs].sort((a, b) => budgetBase(b) - budgetBase(a)).indexOf(club) + 1 : null;
  const obj = league ? objectifSaison(club, league) : null;
  const rows = league ? standings(league, saison.resultats[league.id] ?? []) : [];
  const rang = rows.findIndex((r) => r.club === club) + 1;
  const commence = saison.journee > 0 && rang > 0;
  const hist = (game.data.historique as Hist[] | undefined) ?? [];
  const titres = hist.filter((h) => Object.values(h.champions ?? {}).includes(club)).length;
  const st = game.data.staff as { club: string; membres: Member[] } | undefined;
  const staff = st && st.club === club ? st.membres : genStaff(club);
  const pourvus = ROLES.filter((r) => staff.some((m) => m.role === r.role)).length;

  return (
    <Stack gap="md">
      <div>
        <Title order={1} size="h2">{t('Infos Club')}</Title>
        <Text c="dimmed" size="sm">{club} · {league?.nom ?? '—'} · {t('saison {annee}', { annee: saison.annee })}</Text>
      </div>

      <SimpleGrid cols={{ base: 2, md: 4 }}>
        <Kpi label={t('Club')} value={club} sub={league?.nom} />
        <Kpi label={t('Budget annuel')} value={meur(budget)} sub={rangBudget ? t('{r} budget sur {n} du championnat', { r: ordinal(rangBudget), n: league!.clubs.length }) : undefined} />
        <Kpi label={t('Titres de champion')} value={String(titres)} sub={t('{n} saison(s) terminée(s)', { n: hist.length })} />
        <Kpi label={t('Staff')} value={`${pourvus} / ${ROLES.length}`} sub={t('postes pourvus')} />
      </SimpleGrid>

      <Card withBorder padding="lg">
        <Group justify="space-between" mb="xs">
          <Title order={2} size="h4">{t('Objectif de la saison')}</Title>
          {obj && (!commence ? <Badge color="gray" variant="light">{t('Saison non commencée')}</Badge> : rang <= obj.rangMax ? <Badge color="rugby" variant="light">{t('Dans les clous')}</Badge> : <Badge color="orange">{t('En retard')}</Badge>)}
        </Group>
        {obj && <>
          <Text>{t(obj.libelle, obj.vars)}</Text>
          <Text size="sm" c="dimmed" mt={4}>{commence ? t('Classement actuel : {rang}e sur {n} ({j} journée(s) jouée(s)).', { rang, n: rows.length, j: saison.journee }) : t('Le classement sera disponible après la première journée.')}</Text>
        </>}
        <Text size="sm" mt="xs"><Anchor component={Link} to="/vision" c="rugby">{t('Voir la vision du club')}</Anchor></Text>
      </Card>

      <Card withBorder padding="lg">
        <Title order={2} size="h4" mb="sm">{t('Infrastructures')}</Title>
        {INFRAS.map(([k, lib]) => (
          <div key={k} style={{ marginBottom: 10 }}>
            <Group justify="space-between"><Text size="sm">{t(lib)}</Text><Text size="sm" fw={700}>{inf[k] != null ? `${inf[k]} / 5` : '—'}</Text></Group>
            <Progress value={((inf[k] ?? 0) / 5) * 100} color="rugby" size="sm" aria-label={t(lib)} />
          </div>
        ))}
      </Card>

      <Card withBorder padding="lg">
        <Title order={2} size="h4" mb="xs">{t('Palmarès et historique')}</Title>
        {hist.length === 0 ? <Text size="sm" c="dimmed">{t('Aucune saison terminée pour le moment.')}</Text> : (
          <Table>
            <Table.Thead><Table.Tr><Table.Th>{t('Saison')}</Table.Th><Table.Th>{t('Championnat')}</Table.Th><Table.Th ta="right">{t('Rang')}</Table.Th><Table.Th>{t('Résultat')}</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>{[...hist].reverse().map((h) => {
              const champ = Object.values(h.champions ?? {}).includes(club);
              const res = champ ? t('Champion') : h.promus?.includes(club) ? t('Promu') : h.relegues?.includes(club) ? t('Relégué') : h.objectifAtteint === undefined ? '—' : h.objectifAtteint ? t('Objectif atteint') : t('Objectif manqué');
              return (
                <Table.Tr key={h.annee}>
                  <Table.Td>{h.annee}</Table.Td>
                  <Table.Td>{h.ligue ?? '—'}</Table.Td>
                  <Table.Td ta="right">{h.rang ?? '—'}</Table.Td>
                  <Table.Td c={champ || h.promus?.includes(club) ? 'rugby.4' : h.relegues?.includes(club) ? 'red.4' : undefined}>{res}</Table.Td>
                </Table.Tr>
              );
            })}</Table.Tbody>
          </Table>
        )}
      </Card>
    </Stack>
  );
}
