import { createTheme, type MantineColorsTuple } from '@mantine/core';

// Vert rugby : la couleur d'accent du jeu (boutons, barres, éléments actifs).
const rugbyGreen: MantineColorsTuple = [
  '#e6fcf5', '#c3f5e0', '#97ecc9', '#6fdcae', '#4cc796',
  '#35b080', '#2b8a3e', '#237232', '#1b5e20', '#13421a',
];

export const theme = createTheme({
  primaryColor: 'rugby',
  primaryShade: 4,
  colors: { rugby: rugbyGreen },
  fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif',
  defaultRadius: 'md',
  components: {
    Card: { styles: { root: { background: '#18231f', borderColor: '#27382f' } } },
    Paper: { styles: { root: { background: '#18231f', borderColor: '#27382f' } } },
  },
});

// Couleurs propres au jeu (mode sombre « Nuit verte »).
export const gameColors = {
  page: '#111a17',
  card: '#18231f',
  line: '#27382f',
  sidebar: '#13261b',
  sidebarText: '#d3e9d9',
  sidebarActive: '#2b8a3e',
};
