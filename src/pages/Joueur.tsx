import { Anchor, Badge, Card, Group, Loader, Progress, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { Link, useParams } from 'react-router-dom';
import { CAPACITY_GROUPS } from '../data/types';
import { usePlayers, usePrevious } from '../data/usePlayers';
import { loc, useT } from '../i18n';
import { metres, tCap, tNat, tPoste } from '../i18n/labels';
import { delta, deltaColor, euro, generalColor, note, noteColor } from '../format';

export default function Joueur() {
  const t = useT();
  const { id } = useParams();
  const players = usePlayers();
  const prevMap = usePrevious();
  if (!players) return <Loader color="rugby" />;
  const p = players.find((x) => x.id === Number(id));
  if (!p) return <Text>{t('Joueur introuvable.')} <Anchor component={Link} to="/effectif">{t("Retour à l'effectif")}</Anchor></Text>;

  const before = prevMap?.get(p.id);
  const info: [string, string][] = [
    ['Club', p.club],
    ['Nationalité', tNat(p.nat)],
    ['Né le', p.naissance ? new Date(p.naissance + 'T12:00:00').toLocaleDateString(loc()) : '–'],
    ['Taille / poids', p.taille && p.poids ? `${metres(p.taille)} · ${p.poids} kg` : '–'],
    ['Salaire annuel', euro(p.salaire)],
  ];

  return (
    <Stack gap="md">
      <Anchor component={Link} to="/effectif" size="sm">{t("← Retour à l'effectif")}</Anchor>
      <Group justify="space-between">
        <div>
          <Title order={1} size="h2">{p.nom}</Title>
          <Text c="dimmed" size="sm">{tPoste(p.poste)} · {p.age ?? '–'} {t('ans')} · {tNat(p.nat)}</Text>
        </div>
        {p.jiff !== null && <Badge variant="light" size="lg" color={p.jiff ? 'rugby' : 'gray'}>{p.jiff ? t('JIFF') : t('Non-JIFF')}</Badge>}
      </Group>

      <SimpleGrid cols={{ base: 1, md: 3 }}>
        <Card withBorder padding="lg">
          <Stack align="center" gap={4}>
            <Badge color={generalColor(p.general)} variant="filled" radius="xl" style={{ width: 96, height: 96, fontSize: 30 }}>{note(p.general)}</Badge>
            <Text fw={600}>{t('Niveau général')}</Text>
            <Text size="sm" c="dimmed">{t('Moyenne des 23 capacités')}</Text>
          </Stack>
        </Card>
        <Card withBorder padding="lg" style={{ gridColumn: 'span 2' }}>
          <SimpleGrid cols={2} spacing="sm">
            {info.map(([k, v]) => (
              <div key={k}>
                <Text size="xs" c="dimmed">{t(k)}</Text>
                <Text fw={600}>{v}</Text>
              </div>
            ))}
          </SimpleGrid>
        </Card>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, md: 3 }}>
        {CAPACITY_GROUPS.map((g) => (
          <Card key={g.titre} withBorder padding="lg">
            <Title order={2} size="h4" mb="sm">{t(g.titre)}</Title>
            <Stack gap="sm">
              {g.caps.map((c) => {
                const v = p.caps[c];
                const dv = before && v !== null && before.caps[c] != null ? v - (before.caps[c] as number) : 0;
                return (
                  <Group key={c} wrap="nowrap" gap="sm">
                    <Text size="sm" style={{ flex: '0 0 130px' }}>{tCap(c)}</Text>
                    <Progress value={v ? v * 5 : 0} color={v ? noteColor(v) : 'gray'} size="sm" style={{ flex: 1 }} aria-label={tCap(c)} />
                    <Text size="sm" fw={700} w={24} ta="right">{v ?? '–'}</Text>
                    {before && <Text size="xs" w={26} ta="right" c={deltaColor(dv)}>{dv ? delta(dv) : ''}</Text>}
                  </Group>
                );
              })}
            </Stack>
          </Card>
        ))}
      </SimpleGrid>
      <Text size="xs" c="dimmed">{t("Notes sur 20. Les niveaux des joueurs de l'URC sont des estimations générées, à corriger.")}</Text>
    </Stack>
  );
}
