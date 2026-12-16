import { Badge, Card, Group, Stack, Text, Title } from '@mantine/core';
import { useT } from '../i18n';
import type { Screen } from '../screens';

// Écran vide en attendant son codage. Il rappelle ce que l'écran devra faire.
export function Placeholder({ screen }: { screen: Screen }) {
  const t = useT();
  return (
    <Stack gap="md">
      <Group justify="space-between" align="center">
        <div>
          <Title order={1} size="h2">{t(screen.label)}</Title>
          <Text c="dimmed" size="sm">{t(screen.description)}</Text>
        </div>
        <Badge variant="light" color="orange">{t('À coder')}</Badge>
      </Group>
      <Card withBorder padding="xl">
        <Text c="dimmed">
          {t("Cet écran sera construit d'après la maquette validée « {label} ».", { label: t(screen.label) })}
        </Text>
      </Card>
    </Stack>
  );
}
