import type { Evenement } from './marche';
import { tr } from '../i18n';
import { euro } from '../format';
import type { Jauge } from './vision';

// Messages de la boîte de réception, enregistrés dans game.data.messages.
// Le texte est un gabarit français (clé de traduction) + variables : il est traduit à l'affichage.
// Une variable dont le nom se termine par _eur est un montant en euros, formaté selon la devise choisie.
export type CatMessage = 'match' | 'marche' | 'contrats' | 'club' | 'finances';
export type Vars = Record<string, string | number>;
// Conséquences d'une décision du joueur (données pures, enregistrées avec le message).
export interface Effet {
  tresorerie?: number; jauges?: Partial<Record<Jauge, number>>;
  soin?: { id: number; debut: number; val: 'chirurgie' | 'conge' | 'refus' }; // modifie l'absence en cours
  prolonger?: { id: number; nom: string; salaire: number; fin: number };
  reponse: string; rv?: Vars; // texte de confirmation (gabarit français + variables)
}
export interface Choix { id: string; label: string; v?: Vars; effet: Effet }
export interface Message {
  id: string; cat: CatMessage; de: string; d: string; // d = date ISO
  titre: string; corps: string; v?: Vars; evts?: Evenement[];
  lignes?: { k: string; v?: Vars }[]; // lignes supplémentaires (rapports)
  auto?: Partial<Record<Jauge, number>>; // effet automatique sur les jauges à la réception
  choix?: Choix[]; reponse?: string; // décision proposée, et identifiant du choix retenu
  lien?: { to: string; label: string }; lu: boolean;
}
export const MAX_MESSAGES = 150;

// _eur : montant en euros formaté selon la devise ; _tr : texte français à traduire.
export function fmtVars(v?: Vars) {
  if (!v) return undefined;
  const o: Vars = {};
  for (const [k, x] of Object.entries(v)) o[k] = k.endsWith('_eur') && typeof x === 'number' ? euro(x) : k.endsWith('_tr') && typeof x === 'string' ? tr(x) : x;
  return o;
}
export const rendre = (fr: string, v?: Vars) => tr(fr, fmtVars(v));

// Ajoute les nouveaux messages (ceux dont l'identifiant n'existe pas encore) en tête de liste.
export function fusion(existants: Message[], nouveaux: Message[]): Message[] {
  const ids = new Set(existants.map((m) => m.id));
  const ajout = nouveaux.filter((m) => !ids.has(m.id));
  if (!ajout.length) return existants;
  const all = [...ajout, ...existants];
  return all.length > MAX_MESSAGES ? [...all.filter((m) => !m.lu), ...all.filter((m) => m.lu)].slice(0, MAX_MESSAGES) : all;
}
