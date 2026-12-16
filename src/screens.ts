// Liste des 17 écrans du menu, dans l'ordre de la sidebar.
// Quand un écran est codé, on remplace son « Placeholder » dans App.tsx.
export interface Screen {
  path: string;
  label: string;
  description: string;
}

export const screens: Screen[] = [
  { path: '/', label: 'Tableau de bord', description: 'Prochain match, classement, tâches à traiter.' },
  { path: '/inbox', label: 'Boîte de réception', description: 'Messages du staff, du président, rapports de match.' },
  { path: '/effectif', label: 'Effectif', description: 'Tous les joueurs du club, avec tri et filtres.' },
  { path: '/composition', label: 'Composition', description: 'Feuille de match, glisser-déposer des joueurs sur le terrain.' },
  { path: '/tactique', label: 'Tactique', description: 'Système de jeu, mobilité, animation, défense.' },
  { path: '/match', label: 'Match', description: 'Match en direct, remplacements, consignes.' },
  { path: '/calendrier', label: 'Calendrier', description: 'Matchs du club et résultats de la journée.' },
  { path: '/classements', label: 'Classements', description: 'Top 14, Pro D2, URC, Premiership.' },
  { path: '/staff', label: 'Staff', description: 'Entraîneurs, préparateur, médecin, recruteur.' },
  { path: '/entrainement', label: 'Entraînement', description: 'Thème et intensité de la semaine.' },
  { path: '/formation', label: 'Centre de formation', description: 'Jeunes du club, niveau et potentiel.' },
  { path: '/stade', label: 'Stade', description: 'Capacité et infrastructures.' },
  { path: '/finances', label: 'Finances', description: 'Budget, salary cap, produits et charges.' },
  { path: '/scouting', label: 'Scouting', description: 'Joueurs suivis et rapports.' },
  { path: '/recrutement', label: 'Recrutement', description: 'Marché des transferts, fins de contrat, prêts.' },
  { path: '/club', label: 'Infos Club', description: 'Fiche du club et objectifs de la direction.' },
  { path: '/vision', label: 'Vision du Club', description: 'Confiance du président et jauges.' },
  { path: '/options', label: 'Options', description: 'Langue du jeu et devise.' },
];
