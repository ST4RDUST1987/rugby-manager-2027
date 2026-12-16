import type { Player } from '../data/types';
import { absenceOf, formeDe, libelleForme, retour, type Etat } from './absences';
import { charges, total, type Fin } from './finances';
import type { Choix, Message } from './inbox';
import { finSaison } from './marche';

// Messages « vie du club » : incidents de joueurs, supporters, rapports mensuels, demandes à décision.
// Chaque fonction renvoie des messages à identifiant stable : la boîte de réception ne les ajoute qu'une fois.
export interface Ctx {
  club: string; an: string; k: number; R: number; journee: number; iso: string; mois: string; budget: number;
  mine: Player[]; etat?: Etat; resultats: ('V' | 'N' | 'D')[]; rang: number; nClubs: number; rangMax: number;
  fin?: Fin; payroll: number; staffMasse: number; cap: number | null; ligue: string;
}

const NOM_ABS = { blessure: 'Blessure', maladie: 'Maladie', personnel: 'Problème personnel', paternite: 'Congé paternité' } as const;

export function messagesIncidents(c: Ctx): Message[] {
  const out: Message[] = [];
  for (const p of c.mine) {
    const a = c.etat?.absences.find((x) => x.id === p.id && x.debut === c.R);
    if (!a) continue;
    const base = { id: `abs-${p.id}-${c.R}`, d: c.iso, lu: false, lien: { to: '/effectif', label: 'Voir l\'effectif' } };
    const v = { nom: p.nom, detail_tr: a.detail, n: a.duree };
    if (a.type === 'blessure') {
      const choix: Choix[] | undefined = a.gravite === 'legere' ? undefined : [
        { id: 'chirurgie', label: 'Opération et rééducation accélérée (coût {m_eur})', v: { m_eur: 40000 }, effet: { tresorerie: -40000, soin: { id: p.id, debut: a.debut, val: 'chirurgie' }, reponse: 'Le staff médical opère {nom} : son retour est avancé.', rv: { nom: p.nom } } },
        { id: 'classique', label: 'Rééducation classique, sans frais', effet: { reponse: 'Le staff médical suit le protocole classique pour {nom}.', rv: { nom: p.nom } } },
      ];
      out.push({ ...base, cat: 'match', de: 'Staff médical', titre: 'Blessure : {nom}', corps: '{nom} souffre de : {detail_tr}. Absence estimée : {n} journée(s).' + (a.gravite === 'grave' ? ' Le staff médical craint une longue indisponibilité.' : ''), v, choix, auto: a.gravite === 'grave' ? { vestiaire: -2 } : undefined });
    } else if (a.type === 'maladie') out.push({ ...base, cat: 'match', de: 'Staff médical', titre: 'Malade : {nom}', corps: '{nom} est touché par : {detail_tr}. Il sera absent {n} journée(s).', v });
    else if (a.type === 'paternite') out.push({ ...base, cat: 'club', de: 'Staff', titre: 'Congé paternité : {nom}', corps: 'Félicitations ! {nom} devient papa et sera absent {n} journée(s).', v, auto: { vestiaire: 1 } });
    else out.push({ ...base, cat: 'club', de: 'Staff', titre: 'Problème personnel : {nom}', corps: '{nom} traverse une période difficile ({detail_tr}). Il demande à s\'absenter.', v, choix: [
      { id: 'conge', label: 'Lui accorder quelques jours', effet: { jauges: { vestiaire: 4 }, soin: { id: p.id, debut: a.debut, val: 'conge' }, reponse: '{nom} apprécie votre soutien. Le vestiaire aussi.', rv: { nom: p.nom } } },
      { id: 'refus', label: 'Lui demander de rester disponible', effet: { jauges: { vestiaire: -5 }, soin: { id: p.id, debut: a.debut, val: 'refus' }, reponse: '{nom} reste disponible, mais le vestiaire n\'apprécie pas.', rv: { nom: p.nom } } },
    ] });
  }
  return out;
}

export function messagesSupporters(c: Ctx): Message[] {
  const r = c.resultats; const n = r.length;
  const out: Message[] = [];
  if (n >= 3 && r.slice(-3).every((x) => x === 'V') && (n === 3 || r[n - 4] !== 'V'))
    out.push({ id: `supp-ok-${c.an}-${n}`, cat: 'club', de: 'Président', d: c.iso, lu: false, titre: 'Les supporters sont enthousiastes', auto: { supporters: 3 }, corps: 'Trois victoires de suite : le stade est en fête et les ventes de billets progressent. Les supporters réclament une séance de dédicaces.',
      choix: [{ id: 'dedicaces', label: 'Organiser une séance de dédicaces (coût {m_eur})', v: { m_eur: 10000 }, effet: { tresorerie: -10000, jauges: { supporters: 5, vestiaire: 1 }, reponse: 'La séance de dédicaces est un succès populaire.' } }, { id: 'rien', label: 'Ne rien organiser', effet: { reponse: 'Vous restez concentré sur la suite de la saison.' } }] });
  if (n >= 3 && r.slice(-3).every((x) => x === 'D') && (n === 3 || r[n - 4] !== 'D'))
    out.push({ id: `supp-ko-${c.an}-${n}`, cat: 'club', de: 'Président', d: c.iso, lu: false, titre: 'Les supporters sont mécontents', auto: { supporters: -4, president: -2 }, corps: 'Trois défaites de suite : des sifflets ont retenti à la fin du dernier match et la presse locale s\'en mêle. Comment réagissez-vous ?',
      choix: [
        { id: 'rencontre', label: 'Rencontrer les supporters (coût {m_eur})', v: { m_eur: 20000 }, effet: { tresorerie: -20000, jauges: { supporters: 6 }, reponse: 'La rencontre avec les supporters apaise les tensions.' } },
        { id: 'presse', label: 'Communiquer dans la presse', effet: { jauges: { supporters: 2 }, reponse: 'Votre communiqué calme un peu les esprits.' } },
        { id: 'ignorer', label: 'Ne rien faire', effet: { jauges: { supporters: -3, president: -2 }, reponse: 'Le silence du club est mal perçu.' } }] });
  return out;
}

export function messagesDecisions(c: Ctx): Message[] {
  const out: Message[] = [];
  const fe = finSaison(c.k);
  // Un joueur clé en fin de contrat demande à prolonger.
  const cle = c.mine.filter((p) => p.fin != null && p.fin <= fe && p.general >= 13).sort((a, b) => b.general - a.general)[0];
  if (cle && c.journee >= 4) {
    const sal = Math.round((cle.salaire * 1.1) / 1000) * 1000;
    out.push({ id: `prolong-${cle.id}-${c.k}`, cat: 'contrats', de: 'Directeur sportif', d: c.iso, lu: false, titre: '{nom} veut parler de son avenir', corps: '{nom} ({poste}, niveau {niv}) arrive en fin de contrat et souhaite être fixé. Son agent demande une prolongation de 2 ans à {sal_eur} par an.', v: { nom: cle.nom, poste: cle.poste, niv: Math.round(cle.general * 10) / 10, sal_eur: sal },
      choix: [
        { id: 'prolonger', label: 'Prolonger de 2 ans à {sal_eur} par an', v: { sal_eur: sal }, effet: { prolonger: { id: cle.id, nom: cle.nom, salaire: sal, fin: cle.fin! + 2 }, jauges: { vestiaire: 2 }, reponse: '{nom} signe sa prolongation de 2 ans.', rv: { nom: cle.nom } } },
        { id: 'plus-tard', label: 'Reporter la discussion', effet: { jauges: { vestiaire: -2 }, reponse: '{nom} patientera, mais il est impatient.', rv: { nom: cle.nom } } }] });
  }
  // Propositions d'autres clubs pour des joueurs en dernière année de contrat (tirées au sort puis enregistrées).
  for (const r of c.etat?.rivaux ?? []) {
    const p = c.mine.find((x) => x.id === r.id);
    if (!p || r.k !== c.k || p.fin == null || p.fin > fe) continue; // déjà prolongé, parti ou proposition d'une autre saison
    const sal2 = Math.round((r.salaire * 1.1) / 1000) * 1000;
    out.push({ id: `rival-${r.id}-${r.k}`, cat: 'contrats', de: 'Directeur sportif', d: c.iso, lu: false, titre: 'Offre de {club} pour {nom}', corps: '{club} propose à {nom}, dont le contrat se termine en {annee}, un contrat de {ans} ans à {sal_eur} par an. Sans prolongation de votre part, il pourrait partir libre cet été.', v: { club: r.club, nom: p.nom, annee: p.fin, ans: r.ans, sal_eur: r.salaire },
      choix: [
        { id: 'aligner', label: 'S\'aligner : prolonger de {ans} ans à {sal_eur} par an', v: { ans: r.ans, sal_eur: r.salaire }, effet: { prolonger: { id: p.id, nom: p.nom, salaire: r.salaire, fin: fe + r.ans }, jauges: { vestiaire: 1 }, reponse: '{nom} accepte de rester : il prolonge de {ans} ans.', rv: { nom: p.nom, ans: r.ans } } },
        { id: 'depasser', label: 'Dépasser l\'offre : prolonger de {ans} ans à {sal_eur} par an', v: { ans: r.ans + 1, sal_eur: sal2 }, effet: { prolonger: { id: p.id, nom: p.nom, salaire: sal2, fin: fe + r.ans + 1 }, jauges: { vestiaire: 2 }, reponse: '{nom} est flatté par votre offre supérieure et prolonge de {ans} ans.', rv: { nom: p.nom, ans: r.ans + 1 } } },
        { id: 'laisser', label: 'Ne pas s\'aligner (il partira libre à la fin de la saison)', effet: { jauges: { vestiaire: -2 }, reponse: '{nom} se prépare à quitter le club à la fin de la saison.', rv: { nom: p.nom } } }] });
  }
  // Proposition de sponsor, une fois par saison.
  if (c.journee >= 2) {
    const a = Math.round((c.budget * 0.015) / 5000) * 5000, b = Math.round((c.budget * 0.03) / 5000) * 5000;
    out.push({ id: `sponsor-${c.an}`, cat: 'finances', de: 'Président', d: c.iso, lu: false, titre: 'Proposition d\'un sponsor maillot', corps: 'Deux sponsors se disputent la manche de notre maillot. Le premier offre une prime de {a_eur} sans conditions ; le second offre {b_eur}, mais exige un logo envahissant qui déplaît aux supporters.', v: { a_eur: a, b_eur: b },
      choix: [
        { id: 'a', label: 'Accepter le premier sponsor (+{m_eur})', v: { m_eur: a }, effet: { tresorerie: a, jauges: { president: 2 }, reponse: 'Le premier sponsor est signé : {m_eur} versés au club.', rv: { m_eur: a } } },
        { id: 'b', label: 'Accepter le second sponsor (+{m_eur}, supporters mécontents)', v: { m_eur: b }, effet: { tresorerie: b, jauges: { president: 3, supporters: -5 }, reponse: 'Le second sponsor est signé : {m_eur} versés au club, mais les supporters grincent.', rv: { m_eur: b } } },
        { id: 'non', label: 'Refuser les deux', effet: { jauges: { president: -2 }, reponse: 'Vous refusez les deux offres. Le président est déçu.' } }] });
  }
  return out;
}

// Rapports mensuels : forme, finances, contrats (trois messages distincts).
export function messagesRapports(c: Ctx): Message[] {
  if (c.journee < 1) return [];
  const out: Message[] = [];
  const dispo = c.mine.map((p) => ({ p, a: absenceOf(c.etat, p.id, c.R) }));
  const indispos = dispo.filter((x) => x.a);
  const f = c.mine.map((p) => ({ p, f: formeDe(c.etat, p.id) })).sort((a, b) => b.f - a.f);
  out.push({ id: `rapport-forme-${c.mois}`, cat: 'match', de: 'Staff médical', d: c.iso, lu: false, titre: 'Rapport mensuel : état de forme', corps: '{n} joueur(s) indisponible(s) sur {total}.', v: { n: indispos.length, total: c.mine.length },
    lignes: [
      ...indispos.slice(0, 8).map((x) => ({ k: 'Indisponible : {nom} ({detail_tr}), retour dans {j} journée(s).', v: { nom: x.p.nom, detail_tr: x.a!.detail, j: Math.max(1, retour(x.a!) - c.R) } })),
      ...f.slice(0, 3).map((x) => ({ k: 'En grande forme : {nom} ({etat_tr}).', v: { nom: x.p.nom, etat_tr: libelleForme(x.f) } })),
      ...f.slice(-3).map((x) => ({ k: 'À ménager : {nom} ({etat_tr}).', v: { nom: x.p.nom, etat_tr: libelleForme(x.f) } })),
    ], lien: { to: '/effectif', label: 'Voir l\'effectif' } });
  if (c.fin) {
    const ch = total(charges(c.payroll, c.staffMasse, c.fin.structure, c.club));
    out.push({ id: `rapport-finances-${c.mois}`, cat: 'finances', de: 'Président', d: c.iso, lu: false, titre: 'Rapport mensuel : finances', corps: 'Point financier du mois.', lignes: [
      { k: 'Trésorerie : {m_eur}.', v: { m_eur: c.fin.tresorerie } },
      { k: 'Masse salariale : {m_eur}.', v: { m_eur: c.payroll } },
      ...(c.cap ? [{ k: 'Marge sous le plafond salarial : {m_eur}.', v: { m_eur: c.cap - c.payroll } }] : []),
      { k: 'Résultat prévu de la saison : {m_eur}.', v: { m_eur: c.budget - ch } },
    ], lien: { to: '/finances', label: 'Voir les finances' } });
  }
  const fe = finSaison(c.k);
  const cet = c.mine.filter((p) => p.fin != null && p.fin <= fe), prochain = c.mine.filter((p) => p.fin === fe + 1);
  out.push({ id: `rapport-contrats-${c.mois}`, cat: 'contrats', de: 'Directeur sportif', d: c.iso, lu: false, titre: 'Rapport mensuel : contrats', corps: '{a} contrat(s) se terminent cette saison, {b} la saison prochaine.', v: { a: cet.length, b: prochain.length },
    lignes: cet.sort((x, y) => y.general - x.general).slice(0, 8).map((p) => ({ k: 'À prolonger : {nom} ({annee}).', v: { nom: p.nom, annee: p.fin! } })), lien: { to: '/recrutement', label: 'Gérer les contrats' } });
  return out;
}
