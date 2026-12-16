import { Anchor, Box, Text } from '@mantine/core';
import { loc, useT } from '../i18n';
import { useGame } from '../save/GameContext';

// Rappel permanent : la sauvegarde de secours est un fichier à télécharger.
export function SaveReminder() {
  const { lastBackup, downloadBackup } = useGame();
  const t = useT();
  return (
    <Box p="sm" style={{ borderRadius: 8, background: '#1d3a2a', fontSize: 12, lineHeight: 1.5 }}>
      <Text size="xs" c="#a9c9b3">
        {t('Sauvegarde de secours : {date}', { date: lastBackup ? new Date(lastBackup).toLocaleDateString(loc()) : t('jamais téléchargée') })}
      </Text>
      <Anchor component="button" type="button" size="xs" fw={600} c="#8ce99a" onClick={downloadBackup}>
        {t('Télécharger le fichier de secours')}
      </Anchor>
    </Box>
  );
}
