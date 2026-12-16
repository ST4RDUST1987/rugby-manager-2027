import { AppShell, Burger, Group, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { Route, Routes } from 'react-router-dom';
import { Placeholder } from './components/Placeholder';
import { Sidebar } from './components/Sidebar';
import Effectif from './pages/Effectif';
import Composition from './pages/Composition';
import Tactique from './pages/Tactique';
import Match from './pages/Match';
import Accueil from './pages/Accueil';
import Calendrier from './pages/Calendrier';
import Classements from './pages/Classements';
import FinDeSaison from './pages/FinDeSaison';
import Entrainement from './pages/Entrainement';
import StaffPage from './pages/Staff';
import Formation from './pages/Formation';
import Finances from './pages/Finances';
import Options from './pages/Options';
import Recrutement from './pages/Recrutement';
import Inbox from './pages/Inbox';
import { Limogeage } from './components/Limogeage';
import { InboxWatcher } from './components/InboxWatcher';
import InfosClub from './pages/InfosClub';
import Vision from './pages/Vision';
import Joueur from './pages/Joueur';
import Scouting from './pages/Scouting';
import { useT } from './i18n';
import { screens } from './screens';
import { gameColors } from './theme';

export default function App() {
  const t = useT();
  const [opened, { toggle, close }] = useDisclosure();
  return (
    <AppShell
      header={{ height: { base: 52, sm: 0 } }}
      navbar={{ width: 232, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding="lg"
      styles={{ main: { background: gameColors.page }, header: { background: gameColors.sidebar, borderColor: gameColors.line } }}
    >
      <AppShell.Header hiddenFrom="sm">
        <Group h="100%" px="md">
          <Burger opened={opened} onClick={toggle} size="sm" color="white" aria-label={t('Ouvrir le menu')} />
          <Text fw={700} c="white">Rugby Manager 2027</Text>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar style={{ border: 0 }}>
        <Sidebar onNavigate={close} />
      </AppShell.Navbar>
      <AppShell.Main>
        <InboxWatcher />
        <Limogeage />
        <Routes>
          {screens.map((s) => (
            <Route key={s.path} path={s.path} element={s.path === '/effectif' ? <Effectif /> : s.path === '/composition' ? <Composition /> : s.path === '/tactique' ? <Tactique /> : s.path === '/match' ? <Match /> : s.path === '/' ? <Accueil /> : s.path === '/entrainement' ? <Entrainement /> : s.path === '/staff' ? <StaffPage /> : s.path === '/finances' ? <Finances /> : s.path === '/calendrier' ? <Calendrier /> : s.path === '/classements' ? <Classements /> : s.path === '/inbox' ? <Inbox /> : s.path === '/options' ? <Options /> : s.path === '/recrutement' ? <Recrutement /> : s.path === '/formation' ? <Formation /> : s.path === '/club' ? <InfosClub /> : s.path === '/vision' ? <Vision /> : s.path === '/scouting' ? <Scouting /> : <Placeholder screen={s} />} />
          ))}
          <Route path="/fin-de-saison" element={<FinDeSaison />} />
          <Route path="/joueur/:id" element={<Joueur />} />
        </Routes>
      </AppShell.Main>
    </AppShell>
  );
}
