import { GBP_PER_EUR, getOptions, loc } from './i18n';

// Montants : stockés en euros dans le jeu, affichés dans la devise choisie dans les options.
const conv = (v: number) => (getOptions().currency === 'GBP' ? v * GBP_PER_EUR : v);
const sym = () => (getOptions().currency === 'GBP' ? '£' : '€');
export const euro = (v: number) => (getOptions().lang === 'en' ? `${sym()}${Math.round(conv(v)).toLocaleString(loc())}` : `${Math.round(conv(v)).toLocaleString(loc())} ${sym()}`);
export const meur = (v: number) => { const n = (conv(v) / 1e6).toLocaleString(loc(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }); return getOptions().lang === 'en' ? `${sym()}${n}M` : `${n} M${sym()}`; };
export const note = (v: number) => v.toLocaleString(loc(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// Variation signée (ex. +0,3) et sa couleur.
export const delta = (v: number) => (v > 0 ? '+' : '') + (Math.round(v * 10) / 10 || 0).toLocaleString(loc(), { minimumFractionDigits: 0, maximumFractionDigits: 1 });
export const deltaColor = (v: number) => (v > 0 ? 'rugby.4' : v < 0 ? 'red.4' : 'dimmed');

// Couleur d'une note sur 20 : vert (fort), orange (moyen), rouge (faible).
export const noteColor = (v: number) => (v >= 15 ? 'rugby.4' : v >= 10 ? 'orange.4' : 'red.4');
// Couleur du niveau général (échelle du jeu : 9 à 16).
export const generalColor = (v: number) => (v >= 13.5 ? 'rugby' : v >= 11.5 ? 'blue' : 'gray');
