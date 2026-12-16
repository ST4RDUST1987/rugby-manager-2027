import { useEffect, useMemo } from 'react';
import { usePlayers, useMarche } from '../data/usePlayers';
import { budgetBase, budgetOf, plafond, type Fin } from '../engine/finances';
import { fusion, type Message } from '../engine/inbox';
import { messagesDecisions, messagesIncidents, messagesRapports, messagesSupporters, type Ctx } from '../engine/messages';
import { appliquerDelta, defaultVision, JOURNEES_ULTIMATUM, objectifSaison, offresPoste, POINTS_ULTIMATUM, SEUIL_LIMOGEAGE_SAISON, SEUIL_ULTIMATUM, type Limogeage, type Ultimatum, type Vision } from '../engine/vision';
import { useObjectifs } from '../season/useObjectifs';
import { genStaff, masseStaff, type Member } from '../engine/staff';
import { etatVide, tirage, type Etat, type Proposition } from '../engine/absences';
import { finSaison, offresRecues } from '../engine/marche';
import type { MatchResult } from '../engine/match';
import { roundIndex } from '../engine/absences';
import { genererRapport, MAX_RAPPORTS, messagesScouting, normaliser, type ScoutingState } from '../engine/scouting';
import { clubSchedule, LEAGUES, maxRounds, roundDate, standings } from '../engine/season';
import { useGame } from '../save/GameContext';
import { useSeason } from '../season/useSeason';

const niveau = (ps: { general: number }[]) => { const t = ps.map((p) => p.general).sort((a, b) => b - a).slice(0, 23); return t.length ? t.reduce((s, x) => s + x, 0) / t.length : 0; };
const CLUBS = LEAGUES.flatMap((l) => l.clubs);

// Composant invisible : observe l'état du jeu et dépose les nouveaux messages dans la boîte de réception.
export function InboxWatcher() {
  const players = usePlayers();
  const evenements = useMarche();
  const { club, saison, league, phase, finie } = useSeason();
  const { game, setGame } = useGame();
  const objs = useObjectifs();
  const existants = (game.data.messages as Message[] | undefined) ?? [];
  const k = ((game.data.historique as unknown[] | undefined) ?? []).length;
  const dernier = (game.data.dernierMatch as { result: MatchResult } | undefined)?.result;
  const fin = game.data.finances as Fin | undefined;
  const traitees = (game.data.offresTraitees as { k: number; ids: number[] } | undefined);

  const nouveaux = useMemo(() => {
    if (!players || !league) return [] as Message[];
    const etatCourant = game.data.etat as Etat | undefined;
    if (!etatCourant || etatCourant.R !== roundIndex(saison)) return [] as Message[]; // on attend le tirage de la journée
    const out: Message[] = [];
    const an = saison.annee;
    const iso = (r: number) => roundDate(Math.min(r, maxRounds(saison)), an).toISOString();
    const now = iso(saison.journee);
    const mine = players.filter((p) => p.club === club);
    const rows = standings(league, saison.resultats[league.id]);
    const rang = rows.findIndex((r) => r.club === club) + 1;

    // 1. Message du président en début de saison.
    const rangBudget = [...league.clubs].sort((a, b) => budgetBase(b) - budgetBase(a)).indexOf(club) + 1;
    const tiers = rangBudget <= league.clubs.length / 3 ? 'haut' : rangBudget <= (2 * league.clubs.length) / 3 ? 'milieu' : 'bas';
    out.push({ id: `bienvenue-${an}`, cat: 'club', de: 'Président', d: iso(0), titre: 'Bienvenue pour la saison {annee}', lu: false,
      corps: tiers === 'haut' ? 'Notre budget nous place parmi les favoris de {ligue}. Le conseil attend une place en phases finales et une belle saison. Budget annuel : {budget_eur}.' : tiers === 'milieu' ? 'Nous sommes un club du ventre mou de {ligue}. Le conseil attend un maintien tranquille et, si possible, une place dans la première moitié du classement. Budget annuel : {budget_eur}.' : 'Notre budget est l\'un des plus modestes de {ligue}. L\'objectif du conseil est le maintien. Budget annuel : {budget_eur}.',
      v: { annee: an, ligue: league.nom, budget_eur: budgetOf(club, fin && fin.club === club ? fin.facteur : 1) }, lignes: [{ k: 'Objectif du conseil : ' + objectifSaison(club, league).libelle, v: objectifSaison(club, league).vars }] });

    // 2. Analyse de l'adversaire avant le prochain match de championnat.
    const sched = clubSchedule(league, club, saison);
    const prochain = phase === 'reguliere' ? sched[saison.journee] : null;
    if (prochain) {
      const nOpp = niveau(players.filter((p) => p.club === prochain.opponent)); const nMoi = niveau(mine);
      const rOpp = rows.findIndex((r) => r.club === prochain.opponent) + 1;
      out.push({ id: `analyse-${an}-${saison.journee}`, cat: 'match', de: 'Adjoint', d: now, titre: 'Analyse de l\'adversaire : {adv}', lu: false,
        corps: (prochain.home ? '{ligue} · journée {j} · à domicile.' : '{ligue} · journée {j} · à l\'extérieur.') + '\nNiveau estimé de l\'adversaire : {niv_adv} (vous : {niv_moi}). Classement : {rang} sur {n}.\n' + (nOpp > nMoi + 0.5 ? 'Conseil de l\'adjoint : adversaire supérieur sur le papier. Soignez la discipline et jouez la possession.' : nOpp < nMoi - 0.5 ? 'Conseil de l\'adjoint : nous sommes favoris. Imposez votre rythme dès le début du match.' : 'Conseil de l\'adjoint : match équilibré, la composition et la tactique feront la différence.'),
        v: { adv: prochain.opponent, ligue: league.nom, j: saison.journee + 1, niv_adv: Math.round(nOpp * 10) / 10, niv_moi: Math.round(nMoi * 10) / 10, rang: rOpp, n: league.clubs.length },
        lien: { to: '/composition', label: 'Voir la composition' } });
    }

    // 3. Rapport du dernier match joué.
    if (dernier && (dernier.home === club || dernier.away === club)) {
      const moi = dernier.home === club ? dernier.scoreHome : dernier.scoreAway; const eux = dernier.home === club ? dernier.scoreAway : dernier.scoreHome;
      out.push({ id: `match-${an}-${saison.journee}-${saison.finales.tour}`, cat: 'match', de: 'Staff', d: now, lu: false, titre: 'Rapport de match : {dom} {a} - {b} {ext}', auto: moi > eux ? { supporters: 2, vestiaire: 2, president: 1 } : moi < eux ? { supporters: -2, vestiaire: -2, president: -1 } : undefined,
        corps: (moi > eux ? 'Victoire ! ' : moi === eux ? 'Match nul. ' : 'Défaite. ') + 'Classement actuel : {rang} sur {n} en {ligue}.',
        v: { dom: dernier.home, ext: dernier.away, a: dernier.scoreHome, b: dernier.scoreAway, rang, n: league.clubs.length, ligue: league.nom }, lien: { to: '/classements', label: 'Voir le classement' } });
    }

    // 4. Offres d'autres clubs pour des joueurs du club.
    const dejaTraitees = traitees && traitees.k === k ? traitees.ids : [];
    for (const o of offresRecues(players, k, club, CLUBS, dejaTraitees))
      out.push({ id: `offre-${k}-${o.id}`, cat: 'marche', de: 'Directeur sportif', d: now, lu: false, titre: 'Offre reçue pour {nom}',
        corps: '{club} propose {montant_eur} pour {nom} ({poste}). Vous pouvez accepter ou refuser dans l\'onglet « Offres reçues » du Recrutement.', v: { nom: o.nom, club: o.acheteur, montant_eur: o.montant, poste: o.poste }, lien: { to: '/recrutement', label: 'Ouvrir le Recrutement' } });

    // 5. Contrats et mercato.
    const fe = finSaison(k);
    const exp = mine.filter((p) => p.fin != null && p.fin <= fe);
    if (exp.length) out.push({ id: `contrats-${k}`, cat: 'contrats', de: 'Directeur sportif', d: iso(0), lu: false, titre: 'Contrats arrivant à échéance',
      corps: '{n} joueur(s) arrivent en fin de contrat en {annee} : {noms}. Sans prolongation, ils partiront libres à la fin de la saison.', v: { n: exp.length, annee: fe, noms: exp.slice(0, 6).map((p) => p.nom).join(', ') + (exp.length > 6 ? '…' : '') }, lien: { to: '/recrutement', label: 'Gérer les contrats' } });
    const evts = evenements.filter((e) => e.s === k - 1 && (e.user || e.general >= 13.5)).sort((a, b) => Number(b.user) - Number(a.user) || b.general - a.general).slice(0, 10);
    if (k > 0 && evts.length) out.push({ id: `mercato-${k}`, cat: 'marche', de: 'Directeur sportif', d: iso(0), lu: false, titre: 'Le mercato en bref', corps: 'Principaux mouvements de l\'intersaison :', evts, lien: { to: '/recrutement', label: 'Voir l\'activité du marché' } });

    // 6. Finances.
    if (fin && fin.club === club && fin.tresorerie < 0) out.push({ id: `tresorerie-${an}`, cat: 'finances', de: 'Président', d: now, lu: false, titre: 'Trésorerie négative', corps: 'Le solde du club est de {m_eur}. Le conseil vous demande de redresser la situation.', v: { m_eur: fin.tresorerie }, lien: { to: '/finances', label: 'Voir les finances' } });
    const cap = plafond(league.id, budgetOf(club, fin && fin.club === club ? fin.facteur : 1), k);
    const payroll = mine.reduce((s, p) => s + p.salaire, 0);
    if (cap && payroll > cap.montant) out.push({ id: `plafond-${an}`, cat: 'finances', de: 'Président', d: now, lu: false, titre: 'Plafond salarial dépassé', corps: 'La masse salariale ({a_eur}) dépasse le plafond ({b_eur}). Des sanctions pourraient s\'appliquer.', v: { a_eur: payroll, b_eur: cap.montant }, lien: { to: '/finances', label: 'Voir les finances' } });

    // 7. Fin de saison.
    const obj = objectifSaison(club, league);
    const atteint = rang > 0 && rang <= obj.rangMax;
    if (finie) out.push({ id: `fin-${an}`, cat: 'club', de: 'Président', d: now, lu: false, titre: 'Saison {annee} terminée', auto: atteint ? { president: 10, supporters: 5 } : { president: -10, supporters: -5 }, corps: atteint ? 'Le championnat est terminé : vous finissez {rang}e sur {n}. Objectif atteint : le conseil est satisfait. Consultez le bilan de la saison.' : 'Le championnat est terminé : vous finissez {rang}e sur {n}. Objectif manqué : le conseil est déçu. Consultez le bilan de la saison.', v: { annee: an, rang, n: league.clubs.length }, lien: { to: '/fin-de-saison', label: 'Voir la fin de saison' } });
    // 8. Vie du club : incidents, supporters, décisions, rapports mensuels.
    const staffSave = game.data.staff as { club: string; membres: Member[] } | undefined;
    const date = new Date(now);
    const ctx: Ctx = {
      club, an, k, R: roundIndex(saison), journee: saison.journee, iso: now, mois: `${an}-${date.getFullYear()}-${date.getMonth()}`, budget: budgetOf(club, fin && fin.club === club ? fin.facteur : 1),
      mine, etat: game.data.etat as Etat | undefined, resultats: sched.filter((x): x is NonNullable<typeof x> => !!x && !!x.result).map((x) => x.result as 'V' | 'N' | 'D'),
      rang, nClubs: league.clubs.length, rangMax: objectifSaison(club, league).rangMax, fin: fin && fin.club === club ? fin : undefined,
      payroll, staffMasse: masseStaff(staffSave && staffSave.club === club ? staffSave.membres : genStaff(club)), cap: cap ? cap.montant : null, ligue: league.nom,
    };
    if (phase === 'reguliere') out.push(...messagesIncidents(ctx), ...messagesSupporters(ctx), ...messagesDecisions(ctx), ...messagesRapports(ctx));
    if (finie && objs) {
      const sec = objs.secondaires;
      const auto: Partial<Record<'president' | 'supporters' | 'vestiaire', number>> = {};
      for (const o of sec) for (const [j, d] of Object.entries(o.etat === 'atteint' ? o.ok : o.ko)) auto[j as 'president'] = (auto[j as 'president'] ?? 0) + (d ?? 0);
      out.push({ id: `objectifs-${an}`, cat: 'club', de: 'Président', d: now, lu: false, titre: 'Bilan des objectifs secondaires', corps: 'Le conseil a étudié les objectifs secondaires de la saison {annee}.', v: { annee: an }, auto,
        lignes: sec.map((o) => ({ k: (o.etat === 'atteint' ? 'Objectif atteint : ' : 'Objectif manqué : ') + o.libelle, v: o.vars })), lien: { to: '/vision', label: 'Voir la vision du club' } });
    }
    out.push(...messagesScouting(game.data.scouting as ScoutingState | undefined, now));
    const supprimes = new Set((game.data.supprimes as string[] | undefined) ?? []);
    return out.filter((m) => !supprimes.has(m.id));
  }, [players, league, saison, club, phase, finie, objs, k, dernier, fin, traitees, evenements, game.data.etat, game.data.scouting, game.data.staff, game.data.supprimes]);

  // Tirage au sort : à chaque nouvelle journée, nouveaux incidents, nouvel état de forme et propositions de clubs rivaux.
  const R = roundIndex(saison);
  const etatSaved = game.data.etat as Etat | undefined;
  useEffect(() => {
    if (!players || !league || (etatSaved && etatSaved.R === R)) return;
    const { etat } = tirage(players, R, etatSaved ?? etatVide());
    const fe = finSaison(k);
    const rivaux: Proposition[] = [...etat.rivaux.filter((r) => r.k === k)];
    if (phase === 'reguliere' && saison.journee >= 3) {
      const riches = LEAGUES.flatMap((l) => l.clubs).filter((c) => c !== club && budgetBase(c) >= budgetBase(club) * 0.8);
      for (const p of players) {
        if (p.club !== club || p.fin == null || p.fin > fe || p.general < 11.5 || rivaux.some((r) => r.id === p.id)) continue;
        if (Math.random() < 0.07) rivaux.push({ id: p.id, nom: p.nom, club: riches[Math.floor(Math.random() * riches.length)] ?? 'Racing 92', salaire: Math.round((p.salaire * (1.12 + Math.random() * 0.3)) / 1000) * 1000, ans: Math.random() < 0.4 ? 3 : 2, k, R });
      }
    }
    // Missions de scouting terminées : le rapport est tiré au sort une seule fois puis enregistré.
    const sc = normaliser(game.data.scouting as ScoutingState | undefined);
    const finies = sc.missions.filter((m) => R >= m.debut + m.duree);
    const scouting = finies.length ? { ...sc, missions: sc.missions.filter((m) => R < m.debut + m.duree), rapports: [...finies.map((m) => genererRapport(m, players, m.zone === 'libres' ? [] : (saison.clubs as unknown as Record<string, string[]>)[m.zone] ?? [], club, fe, new Date().toISOString().slice(0, 10))).reverse(), ...sc.rapports].slice(0, MAX_RAPPORTS) } : game.data.scouting;
    setGame({ ...game, data: { ...game.data, etat: { ...etat, rivaux }, scouting } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [players, league, R, etatSaved?.R]);

  const cle = nouveaux.map((m) => m.id).filter((id) => !existants.some((e) => e.id === id)).join('|');
  useEffect(() => {
    if (!cle) return;
    const ids = new Set(existants.map((m) => m.id));
    let vision = (game.data.vision as Vision | undefined);
    if (!vision || vision.club !== club) vision = defaultVision(club);
    for (const m of nouveaux) if (!ids.has(m.id) && m.auto) vision = appliquerDelta(vision, m.auto);
    // Ultimatum du président et limogeage.
    const extra: Message[] = [];
    let ult = game.data.ultimatum as Ultimatum | undefined;
    let lim = game.data.limogeage as Limogeage | undefined;
    if (league && !lim) {
      const rows = standings(league, saison.resultats[league.id]);
      const pts = rows.find((r) => r.club === club)?.pts ?? 0;
      const iso0 = new Date().toISOString();
      const clubs = LEAGUES.flatMap((l) => l.clubs);
      if (ult && ult.k === k && ult.statut === 'actif') {
        if (pts >= ult.ptsCible) {
          ult = { ...ult, statut: 'leve' }; vision = appliquerDelta(vision, { president: 12 });
          extra.push({ id: `ultimatum-leve-${saison.annee}`, cat: 'club', de: 'Président', d: iso0, lu: false, titre: 'Ultimatum levé', corps: 'Les résultats sont repartis dans le bon sens : le président retire son ultimatum et vous renouvelle sa confiance.' });
        } else if (saison.journee >= ult.jusqua || finie) {
          ult = { ...ult, statut: 'echec' }; lim = { club, an: saison.annee, raison: 'ultimatum', offres: offresPoste(club, clubs) };
          extra.push({ id: `limoge-${saison.annee}`, cat: 'club', de: 'Président', d: iso0, lu: false, titre: 'Vous êtes limogé', corps: 'Les résultats demandés n\'ont pas été atteints. Le conseil d\'administration met fin à vos fonctions à la tête de {club}.', v: { club } });
        }
      } else if ((!ult || ult.k !== k) && phase === 'reguliere' && saison.journee >= 6 && vision.president < SEUIL_ULTIMATUM) {
        const jusqua = Math.min(saison.journee + JOURNEES_ULTIMATUM, 30);
        ult = { k, an: saison.annee, journeeDebut: saison.journee, jusqua, ptsDepart: pts, ptsCible: pts + POINTS_ULTIMATUM, statut: 'actif' };
        extra.push({ id: `ultimatum-${saison.annee}`, cat: 'club', de: 'Président', d: iso0, lu: false, titre: 'Ultimatum du président', corps: 'Le président n\'a plus confiance. Vous avez jusqu\'à la journée {j} pour prendre au moins {p} points au classement ({cible} points au total). Sinon, vous serez limogé.', v: { j: jusqua, p: POINTS_ULTIMATUM, cible: pts + POINTS_ULTIMATUM }, lien: { to: '/vision', label: 'Voir la vision du club' } });
      }
      if (!lim && finie && vision.president < SEUIL_LIMOGEAGE_SAISON) {
        lim = { club, an: saison.annee, raison: 'saison', offres: offresPoste(club, clubs) };
        extra.push({ id: `limoge-${saison.annee}`, cat: 'club', de: 'Président', d: iso0, lu: false, titre: 'Vous êtes limogé', corps: 'Après une saison décevante et une confiance au plus bas, le conseil d\'administration met fin à vos fonctions à la tête de {club}.', v: { club } });
      }
    }
    setGame({ ...game, data: { ...game.data, messages: fusion(existants, [...nouveaux, ...extra]), vision, ultimatum: ult, limogeage: lim } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);
  return null;
}
