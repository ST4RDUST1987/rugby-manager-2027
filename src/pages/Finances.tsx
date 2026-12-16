import { Badge, Card, Group, Loader, Progress, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';
import { Kpi } from '../components/Kpi';
import { usePlayers } from '../data/usePlayers';
import { budgetOf, charges, initFin, plafond, produits, total, type Fin } from '../engine/finances';
import { genStaff, masseStaff, type Member } from '../engine/staff';
import { euro, meur } from '../format';
import { tr, useT } from '../i18n';
import { useGame } from '../save/GameContext';
import { useSeason } from '../season/useSeason';

const pct = (v: number, b: number) => tr('{n} %', { n: Math.round((100 * v) / b) });

function Ligne({ nom, montant, budget, color }: { nom: string; montant: number; budget: number; color: string }) {
  const t = useT();
  return (
    <div style={{ marginBottom: 10 }}>
      <Group justify="space-between"><Text size="sm">{t(nom)}</Text><Text size="sm" fw={700}>{meur(montant)}</Text></Group>
      <Progress value={Math.min(100, (100 * montant) / budget)} color={color} size="sm" aria-label={t(nom)} />
    </div>
  );
}

export default function Finances() {
  const t = useT();
  const players = usePlayers();
  const { club, saison, league } = useSeason();
  const { game } = useGame();
  if (!players) return <Loader color="rugby" />;

  const st = game.data.staff as { club: string; membres: Member[] } | undefined;
  const staff = masseStaff(st && st.club === club ? st.membres : genStaff(club));
  const payroll = players.filter((p) => p.club === club).reduce((s, p) => s + p.salaire, 0);
  const saved = game.data.finances as Fin | undefined;
  const fin = saved && saved.club === club ? saved : initFin(club, payroll, staff);
  const budget = budgetOf(club, fin.facteur);
  const k = ((game.data.historique as unknown[] | undefined) ?? []).length;
  const cap = plafond(league?.id, budget, k);
  const prod = produits(budget), ch = charges(payroll, staff, fin.structure, club);
  const totCh = total(ch), resultat = budget - totCh;
  const marge = cap ? cap.montant - payroll : null;

  return (
    <Stack gap="md">
      <div>
        <Title order={1} size="h2">{t('Finances')}</Title>
        <Text c="dimmed" size="sm">{club} · {t('budget annuel {montant}', { montant: meur(budget) })} · {t('saison {annee}', { annee: saison.annee })}</Text>
      </div>

      <SimpleGrid cols={{ base: 2, md: 4 }}>
        <Kpi label={t('Trésorerie')} value={meur(fin.tresorerie)} sub={fin.tresorerie < 0 ? t('Déficit : attention') : t('Solde du club')} />
        <Kpi label={t('Résultat prévu')} value={`${resultat >= 0 ? '+' : ''}${meur(resultat)}`} sub={t('Produits moins charges, avant classement')} />
        <Kpi label={t('Masse salariale')} value={meur(payroll)} sub={t('{pct} du budget', { pct: pct(payroll, budget) })} />
        <Kpi label={cap ? t('Marge sous plafond') : t('Plafond salarial')} value={marge === null ? t('Aucun') : meur(marge)} sub={cap ? cap.regle : t('Pas de plafond en URC')} />
      </SimpleGrid>

      {cap && (
        <Card withBorder padding="lg">
          <Group justify="space-between" mb="xs">
            <Title order={2} size="h4">{t('Plafond salarial')}</Title>
            {marge! < 0 ? <Badge color="red">{t('Plafond dépassé')}</Badge> : <Badge color="rugby" variant="light">{t('Conforme')}</Badge>}
          </Group>
          <Progress value={Math.min(100, (100 * payroll) / cap.montant)} color={marge! < 0 ? 'red' : (100 * payroll) / cap.montant > 92 ? 'orange' : 'rugby'} size="lg" aria-label={t('Utilisation du plafond')} />
          <Group justify="space-between" mt={6}><Text size="sm" c="dimmed">0</Text><Text size="sm">{t('{montant} utilisés ({pct})', { montant: meur(payroll), pct: pct(payroll, cap.montant) })}</Text><Text size="sm" c="dimmed">{meur(cap.montant)}</Text></Group>
          <Text size="xs" c="dimmed" mt="xs">{t('Les crédits internationaux ({montant} par joueur du XV de France) et les sanctions ne sont pas encore appliqués.', { montant: euro(180000) })}</Text>
        </Card>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <Card withBorder padding="lg" style={{ flex: '1 1 380px', minWidth: 0 }}>
          <Title order={2} size="h4" mb="sm">{t('Produits')} · {meur(budget)}</Title>
          {prod.map((l) => <Ligne key={l.nom} nom={l.nom} montant={l.montant} budget={budget} color="rugby" />)}
        </Card>
        <Card withBorder padding="lg" style={{ flex: '1 1 380px', minWidth: 0 }}>
          <Title order={2} size="h4" mb="sm">{t('Charges')} · {meur(totCh)}</Title>
          {ch.map((l) => <Ligne key={l.nom} nom={l.nom} montant={l.montant} budget={budget} color="orange" />)}
        </Card>
      </div>

      <Card withBorder padding="lg">
        <Title order={2} size="h4" mb="xs">{t('Bilans des saisons précédentes')}</Title>
        {fin.historique.length === 0 ? <Text size="sm" c="dimmed">{t('Le premier bilan arrive en fin de saison : les produits varient de +6 % (champion) à -6 % (dernier) selon le classement.')}</Text> : (
          <Table>
            <Table.Thead><Table.Tr><Table.Th>{t('Saison')}</Table.Th><Table.Th ta="right">{t('Produits')}</Table.Th><Table.Th ta="right">{t('Charges')}</Table.Th><Table.Th ta="right">{t('Résultat')}</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>{fin.historique.map((b) => <Table.Tr key={b.annee}><Table.Td>{b.annee}</Table.Td><Table.Td ta="right">{meur(b.revenus)}</Table.Td><Table.Td ta="right">{meur(b.charges)}</Table.Td><Table.Td ta="right" c={b.resultat >= 0 ? 'rugby.4' : 'red.4'}>{euro(b.resultat)}</Table.Td></Table.Tr>)}</Table.Tbody>
          </Table>
        )}
      </Card>
      <Text size="xs" c="dimmed">{t("Budgets issus de votre fichier des clubs ; la répartition des produits et des charges est une estimation. Pour les franchises de l'URC, une partie des salaires est en réalité prise en charge par les fédérations.")}</Text>
    </Stack>
  );
}
