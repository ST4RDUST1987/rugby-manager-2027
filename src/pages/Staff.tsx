import { Badge, Button, Card, Group, Modal, Progress, Stack, Table, Text, Title } from '@mantine/core';
import { useState } from 'react';
import { candidats, genStaff, masseStaff, ROLES, salaireStaff, startYear, type Member } from '../engine/staff';
import { euro, meur, noteColor } from '../format';
import { useT } from '../i18n';
import { useGame } from '../save/GameContext';
import { useSeason } from '../season/useSeason';

export default function StaffPage() {
  const t = useT();
  const { club, saison } = useSeason();
  const { game, setGame } = useGame();
  const [poste, setPoste] = useState<string | null>(null);
  const st = game.data.staff as { club: string; membres: Member[] } | undefined;
  const staff = st && st.club === club ? st.membres : genStaff(club);
  const save = (membres: Member[]) => setGame({ ...game, data: { ...game.data, staff: { club, membres } } });
  const an = startYear(saison.annee);
  const byRole = new Map(staff.map((m) => [m.role, m]));
  const vacants = ROLES.filter((r) => !byRole.has(r.role));

  const engager = (m: Member) => save([...staff.filter((x) => x.role !== m.role), m]);
  const renouveler = (m: Member) => save(staff.map((x) => (x === m ? { ...x, fin: x.fin + 2, salaire: Math.round((x.salaire * 1.1) / 5000) * 5000 } : x)));
  const licencier = (m: Member) => { if (window.confirm(t('Licencier {nom} ? Le poste deviendra vacant.', { nom: m.nom }))) save(staff.filter((x) => x !== m)); };

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={1} size="h2">{t('Staff')}</Title>
          <Text c="dimmed" size="sm">{club} · {staff.length === 1 ? t('{n} poste pourvu', { n: staff.length }) : t('{n} postes pourvus', { n: staff.length })} · {t('{montant} par an', { montant: meur(masseStaff(staff)) })}</Text>
        </div>
      </Group>

      <Card withBorder padding="sm">
        <div style={{ overflowX: 'auto' }}>
          <Table verticalSpacing={8} style={{ whiteSpace: 'nowrap' }}>
            <Table.Thead><Table.Tr><Table.Th>{t('Rôle')}</Table.Th><Table.Th>{t('Nom')}</Table.Th><Table.Th>{t('Compétence')}</Table.Th><Table.Th>{t('Fin de contrat')}</Table.Th><Table.Th ta="right">{t('Salaire annuel')}</Table.Th><Table.Th /></Table.Tr></Table.Thead>
            <Table.Tbody>
              {ROLES.map((r) => {
                const m = byRole.get(r.role);
                if (!m) return <Table.Tr key={r.role}><Table.Td>{t(r.role)}</Table.Td><Table.Td colSpan={4}><Badge variant="light" color="orange">{t('Vacant')}</Badge></Table.Td><Table.Td ta="right"><Button size="xs" variant="light" color="rugby" onClick={() => setPoste(r.role)}>{t('Recruter')}</Button></Table.Td></Table.Tr>;
                return (
                  <Table.Tr key={r.role}>
                    <Table.Td>{t(r.role)}</Table.Td>
                    <Table.Td fw={700}>{m.nom}</Table.Td>
                    <Table.Td><Group gap="xs" wrap="nowrap"><Progress value={m.skill * 5} color={noteColor(m.skill)} size="sm" w={90} aria-label={t('Compétence')} /><Text size="sm" fw={700}>{m.skill} / 20</Text></Group></Table.Td>
                    <Table.Td>{m.fin}{m.fin <= an + 1 && <Badge ml="xs" size="sm" color="orange" variant="light">{t('Cette saison')}</Badge>}</Table.Td>
                    <Table.Td ta="right">{euro(m.salaire)}</Table.Td>
                    <Table.Td ta="right"><Group gap={6} justify="flex-end" wrap="nowrap">
                      {m.fin <= an + 1 && <Button size="xs" variant="light" color="rugby" onClick={() => renouveler(m)}>{t('Renouveler')}</Button>}
                      <Button size="xs" variant="default" onClick={() => setPoste(r.role)}>{t('Remplacer')}</Button>
                      <Button size="xs" variant="subtle" color="red" onClick={() => licencier(m)}>{t('Licencier')}</Button>
                    </Group></Table.Td>
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        </div>
      </Card>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <Card withBorder padding="lg" style={{ flex: '1 1 420px', minWidth: 0 }}>
          <Title order={2} size="h4" mb="xs">{t('Ce que fait le staff')}</Title>
          {ROLES.map((r) => <Text key={r.role} size="sm" py={3}><b>{t(r.role)}</b> <Text span c="dimmed" size="sm">· {t(r.effet)}</Text></Text>)}
          <Text size="xs" c="dimmed" mt="sm">{t('Un entraîneur de 10/20 donne ×1 aux progressions de son thème ; 16/20 donne ×1,3 ; un poste vacant ×0,6. Un contrat qui arrive à terme se termine en fin de saison : renouvelez-le avant.')}</Text>
        </Card>
        <Card withBorder padding="lg" style={{ flex: '1 1 300px', minWidth: 0 }}>
          <Title order={2} size="h4" mb="xs">{t('Postes à pourvoir')}</Title>
          {vacants.length === 0 && <Text size="sm" c="dimmed">{t('Tous les postes sont pourvus.')}</Text>}
          {vacants.map((v) => <Group key={v.role} justify="space-between" py={6} style={{ borderTop: '1px solid #27382f' }}><Text size="sm">{t(v.role)}</Text><Badge variant="light" color="orange">{t('Vacant')}</Badge></Group>)}
        </Card>
      </div>
      <Text size="xs" c="dimmed">{t("Les noms et niveaux du staff sont fictifs, générés d'après le budget du club. Les salaires ne sont pas encore reliés aux finances.")}</Text>

      <Modal opened={!!poste} onClose={() => setPoste(null)} title={poste ? t('Recruter : {role}', { role: t(poste) }) : ''} size="lg">
        {poste && (
          <Table verticalSpacing={8}>
            <Table.Thead><Table.Tr><Table.Th>{t('Nom')}</Table.Th><Table.Th>{t('Compétence')}</Table.Th><Table.Th ta="right">{t('Salaire')}</Table.Th><Table.Th /></Table.Tr></Table.Thead>
            <Table.Tbody>
              {candidats(club, poste, saison.annee).map((c) => (
                <Table.Tr key={c.nom}>
                  <Table.Td fw={600}>{c.nom}</Table.Td><Table.Td>{c.skill} / 20</Table.Td><Table.Td ta="right">{euro(salaireStaff(poste, c.skill))}</Table.Td>
                  <Table.Td ta="right"><Button size="xs" color="rugby" c="#04241a" onClick={() => { engager(c); setPoste(null); }}>{t('Engager')}</Button></Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Modal>
    </Stack>
  );
}
