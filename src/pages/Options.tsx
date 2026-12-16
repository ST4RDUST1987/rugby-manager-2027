import { Card, SegmentedControl, Stack, Text, Title } from '@mantine/core';
import { gameColors } from '../theme';
import { useOptions, useT } from '../i18n';
import { euro, meur } from '../format';

export default function Options() {
  const t = useT();
  const { lang, currency, setLang, setCurrency } = useOptions();
  return (
    <Stack maw={640}>
      <Title order={2}>{t('Options')}</Title>
      <Card padding="lg" radius="md" style={{ background: gameColors.card, border: `1px solid ${gameColors.line}` }}>
        <Stack gap="xs">
          <Text fw={600}>{t('Langue du jeu')}</Text>
          <SegmentedControl value={lang} onChange={(v) => setLang(v as 'fr' | 'en')} data={[{ value: 'fr', label: 'Français' }, { value: 'en', label: 'English' }]} />
          <Text size="sm" c="dimmed">{t('Les noms de joueurs et de clubs ne changent pas.')}</Text>
        </Stack>
      </Card>
      <Card padding="lg" radius="md" style={{ background: gameColors.card, border: `1px solid ${gameColors.line}` }}>
        <Stack gap="xs">
          <Text fw={600}>{t('Devise')}</Text>
          <SegmentedControl value={currency} onChange={(v) => setCurrency(v as 'EUR' | 'GBP')} data={[{ value: 'EUR', label: '€ Euro' }, { value: 'GBP', label: '£ Livre sterling' }]} />
          <Text size="sm" c="dimmed">{t('Le jeu garde les montants en euros ; l\'affichage est converti au taux fixe de 1 € = 0,865 £. Exemple : {a} = {b}.', { a: euro(100000), b: meur(7400000) })}</Text>
        </Stack>
      </Card>
    </Stack>
  );
}
