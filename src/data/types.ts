export interface Player {
  id: number;
  nom: string;
  poste: string;
  nat: string;
  naissance: string | null; // AAAA-MM-JJ
  age: number | null;
  club: string;
  caps: Record<string, number | null>; // les 23 capacités, notes de 1 à 20
  taille: number | null; // cm
  poids: number | null; // kg
  general: number; // moyenne des 23 capacités
  salaire: number; // € par an
  jiff: boolean | null; // null = non applicable (clubs anglo-celtes)
  fin?: number | null; // année de fin de contrat (la saison 2026-27 se termine en 2027) ; null = joueur libre
}

export const CAPACITY_GROUPS: { titre: string; caps: string[] }[] = [
  { titre: 'Technique', caps: ['Mêlée', 'Passe', 'Jeu au pied', 'Plaquage', 'Positionnement', 'Touche', 'Rucking', 'Skills', 'Transformation'] },
  { titre: 'Mental', caps: ['Agressivité', 'Courage', 'Anticipation', 'Détermination', 'Leadership', 'Vision du jeu', "Travail d'équipe"] },
  { titre: 'Physique', caps: ['Accélération', 'Agilité', 'Endurance', 'Force', 'Puissance', 'Qualités physiques naturelles', 'Vitesse'] },
];

export const POSTES = ['Pilier', 'Talonneur', '2ème ligne', '3ème ligne', 'Demi de mêlée', 'Ouverture', 'Centre', 'Ailier', 'Arrière'];
