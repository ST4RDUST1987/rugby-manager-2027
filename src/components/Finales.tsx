import { Badge, Group, Stack, Text } from '@mantine/core';
import type { Finale } from '../engine/season';
import { useT } from '../i18n';

const NOMS = ['Barrages et quarts de finale', 'Demi-finales', 'Finale'];
export function Finales({ tours, club }: { tours: Finale[][]; club?: string }) {
  const t = useT();
  return (
    <Stack gap="md">
      {tours.map((tour, i) => tour.length > 0 && (
        <div key={i}>
          <Text fw={700} size="sm" mb={4}>{t(NOMS[i])}</Text>
          {tour.map((m, j) => (
            <Group key={j} justify="space-between" wrap="nowrap" gap="xs" py={6} style={{ borderTop: '1px solid #27382f' }}>
              <Text size="sm" style={{ flex: 1 }} fw={m.w === m.a ? 700 : 400} c={m.a === club ? 'rugby.4' : undefined}>{m.a}</Text>
              <Badge variant="light" color="gray" radius="sm">{m.sa} - {m.sb}{m.prol ? ' ' + t('(prol.)') : ''}</Badge>
              <Text size="sm" style={{ flex: 1 }} ta="right" fw={m.w === m.b ? 700 : 400} c={m.b === club ? 'rugby.4' : undefined}>{m.b}</Text>
            </Group>
          ))}
        </div>
      ))}
    </Stack>
  );
}
