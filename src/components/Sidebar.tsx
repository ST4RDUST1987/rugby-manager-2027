import { Badge, Box, Group, NavLink, Stack, Text } from '@mantine/core';
import { NavLink as RouterLink, useLocation } from 'react-router-dom';
import { useT } from '../i18n';
import { useGame } from '../save/GameContext';
import { gameColors } from '../theme';
import { screens } from '../screens';
import { SaveReminder } from './SaveReminder';

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const { game } = useGame();
  const t = useT();
  const nonLus = ((game.data.messages as { lu: boolean }[] | undefined) ?? []).filter((m) => !m.lu).length;
  return (
    <Stack h="100%" gap={4} p="sm" style={{ background: gameColors.sidebar, color: gameColors.sidebarText }}>
      <Group gap="sm" px="xs" pb="md" pt={4}>
        <Box
          w={34}
          h={34}
          style={{ borderRadius: 8, background: gameColors.sidebarActive, color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700 }}
        >
          RM
        </Box>
        <div>
          <Text fw={700} c="white" size="sm">Rugby Manager</Text>
          <Text size="xs" c="#a9c9b3">{t('Saison {annee}', { annee: ((game.data.saison as { annee?: string } | undefined)?.annee) ?? '2026-27' })}</Text>
        </div>
      </Group>
      <Box mih={0} style={{ overflowY: 'auto', flex: 1 }}>
        {screens.map((s) => (
          <NavLink
            key={s.path}
            component={RouterLink}
            to={s.path}
            label={t(s.label)}
            active={s.path === '/' ? pathname === '/' : pathname.startsWith(s.path) || (s.path === '/effectif' && pathname.startsWith('/joueur'))}
            onClick={onNavigate}
            rightSection={s.path === '/inbox' && nonLus > 0 ? <Badge size="sm" color="rugby" c="#04241a" px={6}>{nonLus > 99 ? '99+' : nonLus}</Badge> : undefined}
            color="#2b8a3e"
            variant="filled"
            styles={{
              root: { borderRadius: 8, color: gameColors.sidebarText },
              label: { fontWeight: 500 },
            }}
          />
        ))}
      </Box>
      <SaveReminder />
    </Stack>
  );
}
