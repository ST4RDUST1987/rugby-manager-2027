import { Badge, Card, Group, Loader, Select, SimpleGrid, Stack, Table, Text, TextInput, Title, UnstyledButton } from '@mantine/core';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Kpi } from '../components/Kpi';
import { POSTES, type Player } from '../data/types';
import { usePlayers, usePrevious } from '../data/usePlayers';
import { delta, deltaColor, euro, generalColor, meur, note } from '../format';
import { LEAGUES } from '../engine/season';
import { useGame } from '../save/GameContext';
import { loc, useT } from '../i18n';
import { useDispo } from '../season/useDispo';
import { metres, tNat, tPoste } from '../i18n/labels';

type SortKey = 'nom' | 'poste' | 'age' | 'nat' | 'general' | 'taille' | 'poids' | 'salaire';
const DEFAULT_CLUB = 'Stade Toulousain';

const posteRank = (p: string) => POSTES.indexOf(p);

export default function Effectif() {
  const t = useT();
  const dispo = useDispo();
  const players = usePlayers();
  const prev = usePrevious();
  const { game, setGame } = useGame();
  const navigate = useNavigate();
  const club = (game.data.clubName as string | undefined) ?? DEFAULT_CLUB;
  const [poste, setPoste] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'general', dir: -1 });

  const clubs = useMemo(() => (players ? [...new Set(players.map((p) => p.club))].filter((c) => LEAGUES.some((l) => l.clubs.includes(c))).sort((a, b) => a.localeCompare(b, loc())) : []), [players]);
  const squad = useMemo(() => (players ? players.filter((p) => p.club === club) : []), [players, club]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = squad.filter((p) => (!poste || p.poste === poste) && (!q || p.nom.toLowerCase().includes(q)));
    const val = (p: Player): string | number => {
      if (sort.key === 'poste') return posteRank(p.poste);
      if (sort.key === 'nat') return tNat(p.nat);
      return (p[sort.key] ?? (sort.dir === 1 ? Infinity : -Infinity)) as string | number;
    };
    return [...list].sort((a, b) => {
      const x = val(a), y = val(b);
      const c = typeof x === 'string' ? x.localeCompare(y as string, loc()) : (x as number) - (y as number);
      return c * sort.dir || b.general - a.general;
    });
  }, [squad, poste, search, sort, t]);

  if (!players) return <Loader color="rugby" />;

  const avgAge = squad.length ? squad.reduce((s, p) => s + (p.age ?? 0), 0) / squad.filter((p) => p.age).length : 0;
  const payroll = squad.reduce((s, p) => s + p.salaire, 0);
  const jiff = squad.filter((p) => p.jiff).length;
  const hasJiff = squad.some((p) => p.jiff !== null);

  const Th = ({ k, children, right }: { k: SortKey; children: string; right?: boolean }) => (
    <Table.Th ta={right ? 'right' : 'left'} aria-sort={sort.key === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <UnstyledButton fz="xs" fw={600} onClick={() => setSort((s) => (s.key === k ? { key: k, dir: (s.dir * -1) as 1 | -1 } : { key: k, dir: 1 }))}>
        {t(children)}{sort.key === k ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}
      </UnstyledButton>
    </Table.Th>
  );

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={1} size="h2">{t('Effectif')}</Title>
          <Text c="dimmed" size="sm">{club} · {t('{n} joueurs', { n: squad.length })}</Text>
        </div>
        <Select
          label={t('Club affiché')}
          data={clubs}
          value={club}
          onChange={(v) => v && setGame({ ...game, data: { ...game.data, clubName: v } })}
          searchable
          allowDeselect={false}
          w={280}
        />
      </Group>

      <SimpleGrid cols={{ base: 2, md: 4 }}>
        <Kpi label={t('Joueurs')} value={String(squad.length)} />
        <Kpi label={t('Âge moyen')} value={avgAge ? `${avgAge.toLocaleString(loc(), { maximumFractionDigits: 1 })} ${t('ans')}` : '–'} />
        <Kpi label={t('Masse salariale')} value={meur(payroll)} />
        <Kpi label="JIFF" value={hasJiff ? String(jiff) : '–'} sub={hasJiff ? t('Objectif de la feuille : 16 sur 23') : t('Règle propre à la France')} />
      </SimpleGrid>

      <Group>
        <TextInput placeholder={t('Rechercher un joueur')} value={search} onChange={(e) => setSearch(e.currentTarget.value)} w={260} aria-label={t('Rechercher un joueur')} />
        <Select placeholder={t('Tous les postes')} data={POSTES.map((p) => ({ value: p, label: tPoste(p) }))} value={poste} onChange={setPoste} clearable w={200} aria-label={t('Filtrer par poste')} />
        <Text size="sm" c="dimmed">{t('{n} affichés', { n: rows.length })}</Text>
      </Group>

      <Card withBorder padding={0} style={{ overflowX: 'auto' }}>
        <Table highlightOnHover verticalSpacing={6} horizontalSpacing="sm" style={{ whiteSpace: 'nowrap' }}>
          <Table.Thead>
            <Table.Tr>
              <Th k="nom">Joueur</Th><Th k="poste">Poste</Th><Th k="age" right>Âge</Th><Th k="nat">Nationalité</Th>
              <Th k="general" right>Général</Th>{prev && <Table.Th ta="right">{t('Évol.')}</Table.Th>}<Th k="taille" right>Taille</Th><Th k="poids" right>Poids</Th><Table.Th>{t('Statut')}</Table.Th><Table.Th>{t('Forme')}</Table.Th><Table.Th>{t('Disponibilité')}</Table.Th><Th k="salaire" right>Salaire annuel</Th><Table.Th ta="right">{t('Fin de contrat')}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map((p) => (
              <Table.Tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/joueur/${p.id}`)}>
                <Table.Td fw={600}>{p.nom}</Table.Td>
                <Table.Td>{tPoste(p.poste)}</Table.Td>
                <Table.Td ta="right">{p.age ?? '–'}</Table.Td>
                <Table.Td>{tNat(p.nat)}</Table.Td>
                <Table.Td ta="right"><Badge variant="light" color={generalColor(p.general)} radius="sm" w={52}>{note(p.general)}</Badge></Table.Td>
                {prev && (() => { const o = prev.get(p.id); if (!o) return <Table.Td ta="right"><Badge size="sm" variant="light" color="blue">{t('Nouveau')}</Badge></Table.Td>; const d = Math.round((p.general - o.general) * 10) / 10; return <Table.Td ta="right" c={deltaColor(d)}>{delta(d)}</Table.Td>; })()}
                <Table.Td ta="right">{p.taille ? metres(p.taille) : '–'}</Table.Td>
                <Table.Td ta="right">{p.poids ? `${p.poids} kg` : '–'}</Table.Td>
                <Table.Td>{p.jiff === null ? '' : <Badge variant="outline" size="sm" color={p.jiff ? 'rugby' : 'gray'}>{p.jiff ? t('JIFF') : t('Non-JIFF')}</Badge>}</Table.Td>
                <Table.Td>{(() => { const l = dispo.libelleForme(dispo.formeDe(p)); return <Badge size="sm" variant="light" color={l === 'Excellente' ? 'rugby' : l === 'Bonne' ? 'teal' : l === 'Moyenne' ? 'gray' : 'orange'}>{t(l)}</Badge>; })()}</Table.Td>
                <Table.Td>{(() => { const a = dispo.abs(p); return a ? <Badge size="sm" variant="light" color={a.type === 'blessure' ? 'red' : 'orange'}>{t(a.type === 'blessure' ? 'Blessé' : a.type === 'maladie' ? 'Malade' : a.type === 'paternite' ? 'Congé paternité' : 'Absent')} · {t('{n} j.', { n: dispo.joursRestants(p) })}</Badge> : <Text span size="xs" c="dimmed">{t('Disponible')}</Text>; })()}</Table.Td>
                <Table.Td ta="right">{euro(p.salaire)}</Table.Td>
                <Table.Td ta="right">{p.fin ?? '–'}</Table.Td>
              </Table.Tr>
            ))}
            {rows.length === 0 && <Table.Tr><Table.Td colSpan={prev ? 12 : 11}><Text c="dimmed" ta="center" py="md">{t('Aucun joueur ne correspond à ces filtres.')}</Text></Table.Td></Table.Tr>}
          </Table.Tbody>
        </Table>
      </Card>
    </Stack>
  );
}
