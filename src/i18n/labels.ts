import { loc, tr } from './index';

// Affichage des clés logiques françaises (postes, capacités, nationalités) : les données restent en français.
export const tPoste = (p: string) => tr(p);
export const tCap = (nom: string) => tr(nom);
export const tNat = (code: string) => tr(code);

// Rang ordinal : 1er, 2e… en français ; 1st, 2nd, 3rd, 4th… en anglais.
export function ordinal(n: number): string {
  if (loc() !== 'en-GB') return n === 1 ? '1er' : `${n}e`;
  const m = n % 100;
  if (m >= 11 && m <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}

// Hauteur en mètres à partir de cm : 1,85 m (fr) / 1.85 m (en).
export const metres = (cm: number) => `${(cm / 100).toLocaleString(loc(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;
