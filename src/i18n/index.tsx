import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import EN from './en';

export type Lang = 'fr' | 'en';
export type Currency = 'EUR' | 'GBP';
export interface Options { lang: Lang; currency: Currency }

const KEY = 'rm-options';
// Taux fixe : 1 € = 0,865 £ (le plafond de la Premiership de 7,4 M€ s'affiche 6,4 M£).
export const GBP_PER_EUR = 0.865;

const read = (): Options => {
  try { const o = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { lang: o.lang === 'en' ? 'en' : 'fr', currency: o.currency === 'GBP' ? 'GBP' : 'EUR' }; } catch { return { lang: 'fr', currency: 'EUR' }; }
};

// État courant accessible hors composants React (moteur, formats). Mis à jour par le fournisseur à chaque rendu.
let current: Options = read();
export const getOptions = () => current;
export const loc = () => (current.lang === 'en' ? 'en-GB' : 'fr-FR');

// Traduction : la clé est le texte français (avec des {variables} éventuelles). En français, le texte est affiché tel quel.
type Vars = Record<string, string | number>;
const missing = new Set<string>();
(globalThis as unknown as { __missingI18n: Set<string> }).__missingI18n = missing;
export function tr(fr: string, vars?: Vars): string {
  let s = fr;
  if (current.lang === 'en') {
    const e = EN[fr];
    if (e === undefined) { if (/[A-Za-zÀ-ÿ]{3}/.test(fr)) missing.add(fr); } else s = e;
  }
  return vars ? s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? '')) : s;
}

interface Ctx extends Options { setLang: (l: Lang) => void; setCurrency: (c: Currency) => void }
const OptionsContext = createContext<Ctx>({ ...current, setLang: () => {}, setCurrency: () => {} });

export function OptionsProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<Options>(current);
  current = opts;
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(opts)); } catch { /* stockage indisponible */ } document.documentElement.lang = opts.lang; }, [opts]);
  return <OptionsContext.Provider value={{ ...opts, setLang: (lang) => setOpts((o) => ({ ...o, lang })), setCurrency: (currency) => setOpts((o) => ({ ...o, currency })) }}>{children}</OptionsContext.Provider>;
}
export const useOptions = () => useContext(OptionsContext);
// À appeler dans chaque composant qui affiche du texte : renvoie tr et re-rend le composant si la langue change.
export const useT = () => { useOptions(); return tr; };
