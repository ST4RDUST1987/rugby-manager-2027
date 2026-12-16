import { Card, Text } from '@mantine/core';

export function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card withBorder padding="md">
      <Text size="xs" fw={600} c="dimmed" tt="uppercase" style={{ letterSpacing: '.04em' }}>{label}</Text>
      <Text fz={26} fw={700}>{value}</Text>
      {sub && <Text size="sm" c="dimmed">{sub}</Text>}
    </Card>
  );
}
