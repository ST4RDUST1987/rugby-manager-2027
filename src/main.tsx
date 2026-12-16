import '@mantine/core/styles.css';
import { MantineProvider } from '@mantine/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { GameProvider } from './save/GameContext';
import { theme } from './theme';
import { OptionsProvider, useOptions } from './i18n';

// Remontage complet de l'application quand la langue ou la devise change : tous les textes sont recalculés.
function Root() {
  const { lang, currency } = useOptions();
  return <App key={lang + currency} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme} forceColorScheme="dark">
      <OptionsProvider>
      <GameProvider>
        <HashRouter>
          <Root />
        </HashRouter>
      </GameProvider>
      </OptionsProvider>
    </MantineProvider>
  </StrictMode>,
);
