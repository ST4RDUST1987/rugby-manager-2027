import { Badge, Button, Card, Group, Loader, Modal, Select, Stack, Table, Tabs, Text, TextInput, Title } from '@mantine/core';
import { useMemo, useState } from 'react';
import { Kpi } from '../components/Kpi';
import { POSTES, type Player } from '../data/types';
import { useMarche, usePlayers } from '../data/usePlayers';
import { finSaison, offresRecues, texteEvt } from '../engine/marche';
import { budgetOf, initFin, plafond, type Fin } from '../engine/finances';
import { genStaff, masseStaff, type Member } from '../engine/staff';
import { EFFECTIF_MAX, EFFECTIF_MIN, indemnite, repondre, SANS_CLUB, salaireOffert, type Offre, type Transfert } from '../engine/transferts';
import { euro, generalColor, meur, note } from '../format';
import { useT } from '../i18n';
import { tPoste } from '../i18n/labels';
import { useGame } from '../save/GameContext';
import { useSeason } from '../season/useSeason';

export default function Recrutement() {
  const t = useT();
  const players = usePlayers();
  const { club, saison, league, leagues } = useSeason();
  const evenements = useMarche();
  const { game, setGame } = useGame();
  const [onglet, setOnglet] = useState<string | null>('libres');
  const [poste, setPoste] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [cible, setCible] = useState<Player | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);

  const clubsJeu = useMemo(() => new Set(leagues.flatMap((l) => l.clubs)), [leagues]);
  const transferts = (game.data.transferts as Transfert[] | undefined) ?? [];
  const mine = useMemo(() => (players ?? []).filter((p) => p.club === club), [players, club]);
  const liste = useMemo(() => {
    if (!players) return [];
    const q = search.trim().toLowerCase();
    return players
      .filter((p) => (onglet === 'libres' ? p.club === SANS_CLUB : p.club !== club && p.club !== SANS_CLUB && clubsJeu.has(p.club)))
      .filter((p) => (!poste || p.poste === poste) && (!q || p.nom.toLowerCase().includes(q)))
      .sort((a, b) => b.general - a.general)
      .slice(0, 60);
  }, [players, onglet, poste, search, club, clubsJeu]);
  if (!players) return <Loader color="rugby" />;

  const st = game.data.staff as { club: string; membres: Member[] } | undefined;
  const staff = masseStaff(st && st.club === club ? st.membres : genStaff(club));
  const payroll = mine.reduce((s, p) => s + p.salaire, 0);
  const saved = game.data.finances as Fin | undefined;
  const fin = saved && saved.club === club ? saved : initFin(club, payroll, staff);
  const k = ((game.data.historique as unknown[] | undefined) ?? []).length;
  const cap = plafond(league?.id, budgetOf(club, fin.facteur), k);
  const marge = cap ? cap.montant - payroll : null;

  const commit = (ts: Transfert[], tresorerie: number, extra: Record<string, unknown> = {}) => setGame({ ...game, data: { ...game.data, transferts: ts, finances: { ...fin, tresorerie }, ...extra } });
  const fe = finSaison(k);
  const traitees = ((game.data.offresTraitees as { k: number; ids: number[] } | undefined)?.k === k ? (game.data.offresTraitees as { k: number; ids: number[] }).ids : []);
  const offres = offresRecues(players, k, club, [...clubsJeu], traitees);
  const expirants = mine.filter((p) => p.fin != null && p.fin <= fe).sort((a, b) => b.general - a.general);
  const suivants = mine.filter((p) => p.fin === fe + 1).sort((a, b) => b.general - a.general);
  const dernier = evenements.filter((e) => e.s === k - 1);
  const marche = dernier.filter((e) => e.user || e.general >= 12).sort((a, b) => Number(b.user) - Number(a.user) || b.general - a.general).slice(0, 25);
  const rumeurs = players.filter((p) => p.club !== club && p.club !== SANS_CLUB && clubsJeu.has(p.club) && p.fin != null && p.fin <= fe && p.general >= 13).sort((a, b) => b.general - a.general).slice(0, 8);

  const proposer = (o: Offre) => {
    if (!cible) return;
    const motif = repondre(cible, o, { club, payroll, plafond: cap ? cap.montant : null, tresorerie: fin.tresorerie, effectif: mine.length, effectifVendeur: players.filter((p) => p.club === cible.club).length });
    if (motif) { setMessage({ ok: false, texte: motif }); return; }
    const frais = indemnite(cible);
    commit([...transferts, { id: cible.id, nom: cible.nom, de: cible.club, vers: club, k, frais, salaire: salaireOffert(cible, o), fin: fe + (cible.club === SANS_CLUB ? 1 : 2) }], fin.tresorerie - frais);
    setMessage({ ok: true, texte: t('{nom} rejoint {club}.', { nom: cible.nom, club }) });
    setCible(null);
  };

  const liberer = (p: Player) => {
    const cout = Math.round(p.salaire * 0.5);
    if (mine.length <= EFFECTIF_MIN) { setMessage({ ok: false, texte: t('Effectif trop réduit : {n} joueurs minimum.', { n: EFFECTIF_MIN }) }); return; }
    if (!window.confirm(t('Libérer {nom} ? Il faudra verser {montant} (6 mois de salaire).', { nom: p.nom, montant: euro(cout) }))) return;
    commit([...transferts, { id: p.id, nom: p.nom, de: club, vers: SANS_CLUB, k, frais: cout, salaire: p.salaire, fin: null }], fin.tresorerie - cout);
    setMessage({ ok: true, texte: t('{nom} est libéré de son contrat.', { nom: p.nom }) });
  };

  const prolonger = (p: Player, ans: number) => {
    const salaire = Math.round((p.salaire * (1 + 0.05 * ans)) / 1000) * 1000;
    if (cap && payroll - p.salaire + salaire > cap.montant) { setMessage({ ok: false, texte: t('Cette prolongation dépasserait le plafond salarial.') }); return; }
    commit([...transferts, { id: p.id, nom: p.nom, de: club, vers: club, k, frais: 0, salaire, fin: Math.max(p.fin ?? fe, fe) + ans }], fin.tresorerie);
    setMessage({ ok: true, texte: t('{nom} prolonge de {n} an(s) à {montant} par an.', { nom: p.nom, n: ans, montant: euro(salaire) }) });
  };
  const repondreOffre = (o: { id: number; nom: string; acheteur: string; montant: number; salaire: number }, accepte: boolean) => {
    const ids = [...traitees, o.id];
    if (!accepte) { setGame({ ...game, data: { ...game.data, offresTraitees: { k, ids } } }); return; }
    if (mine.length <= EFFECTIF_MIN) { setMessage({ ok: false, texte: t('Effectif trop réduit : {n} joueurs minimum.', { n: EFFECTIF_MIN }) }); return; }
    commit([...transferts, { id: o.id, nom: o.nom, de: club, vers: o.acheteur, k, frais: -o.montant, salaire: o.salaire, fin: fe + 2 }], fin.tresorerie + o.montant, { offresTraitees: { k, ids } });
    setMessage({ ok: true, texte: t('{nom} est vendu à {club} pour {montant}.', { nom: o.nom, club: o.acheteur, montant: euro(o.montant) }) });
  };

  const tableauFins = (liste: Player[], vide: string) => (
          <Table verticalSpacing={8} style={{ whiteSpace: 'nowrap' }}>
            <Table.Thead><Table.Tr><Table.Th>{t('Joueur')}</Table.Th><Table.Th>{t('Poste')}</Table.Th><Table.Th>{t('Âge')}</Table.Th><Table.Th>{t('Niveau')}</Table.Th><Table.Th ta="right">{t('Salaire annuel')}</Table.Th><Table.Th>{t('Prolonger de')}</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>
              {liste.map((p) => (
                <Table.Tr key={p.id}><Table.Td>{p.nom}</Table.Td><Table.Td>{tPoste(p.poste)}</Table.Td><Table.Td>{p.age ?? '–'}</Table.Td><Table.Td><Text span fw={700} c={generalColor(p.general)}>{note(p.general)}</Text></Table.Td><Table.Td ta="right">{euro(p.salaire)}</Table.Td>
                  <Table.Td><Group gap={4}>{[1, 2, 3].map((n) => <Button key={n} size="compact-sm" variant="light" onClick={() => prolonger(p, n)}>{t('{n} an(s)', { n })} · {euro(Math.round((p.salaire * (1 + 0.05 * n)) / 1000) * 1000)}</Button>)}</Group></Table.Td></Table.Tr>
              ))}
              {!liste.length && <Table.Tr><Table.Td colSpan={6}><Text c="dimmed" ta="center">{vide}</Text></Table.Td></Table.Tr>}
            </Table.Tbody>
          </Table>
  );
  const aperçu = (o: Offre) => (cible ? salaireOffert(cible, o) : 0);

  return (
    <Stack gap="md">
      <div>
        <Title order={1} size="h2">{t('Recrutement')}</Title>
        <Text c="dimmed" size="sm">{club} · {t('saison {annee}', { annee: saison.annee })}</Text>
      </div>
      <Group grow align="stretch">
        <Kpi label={cap ? t('Marge sous plafond') : t('Plafond salarial')} value={marge === null ? t('Aucun') : meur(marge)} sub={cap ? cap.regle : t('Pas de plafond en URC')} />
        <Kpi label={t('Trésorerie')} value={meur(fin.tresorerie)} sub={t('Solde du club')} />
        <Kpi label={t('Effectif')} value={`${mine.length} / ${EFFECTIF_MAX}`} sub={t('{n} joueurs minimum', { n: EFFECTIF_MIN })} />
      </Group>
      {message && <Badge size="lg" color={message.ok ? 'rugby' : 'red'} variant="light" style={{ height: 'auto', padding: 8, whiteSpace: 'normal' }}>{message.texte}</Badge>}

      <Tabs value={onglet} onChange={setOnglet}>
        <Tabs.List>
          <Tabs.Tab value="libres">{t('Joueurs libres')}</Tabs.Tab>
          <Tabs.Tab value="marche">{t('Marché des transferts')}</Tabs.Tab>
          <Tabs.Tab value="fins">{t('Fins de contrat')}{expirants.length ? ` (${expirants.length})` : ''}</Tabs.Tab>
          <Tabs.Tab value="offres">{t('Offres reçues')}{offres.length ? ` (${offres.length})` : ''}</Tabs.Tab>
          <Tabs.Tab value="activite">{t('Activité du marché')}</Tabs.Tab>
          <Tabs.Tab value="mes">{t('Mes transferts')}</Tabs.Tab>
        </Tabs.List>
      </Tabs>

      {onglet === 'libres' || onglet === 'marche' ? (
        <>
          <Group>
            <TextInput placeholder={t('Rechercher un joueur')} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
            <Select placeholder={t('Tous les postes')} clearable value={poste} onChange={setPoste} data={POSTES.map((p) => ({ value: p, label: tPoste(p) }))} />
          </Group>
          <Card withBorder padding="sm">
            <div style={{ overflowX: 'auto' }}>
              <Table verticalSpacing={8} style={{ whiteSpace: 'nowrap' }}>
                <Table.Thead><Table.Tr><Table.Th>{t('Joueur')}</Table.Th><Table.Th>{t('Poste')}</Table.Th><Table.Th>{t('Club')}</Table.Th><Table.Th>{t('Âge')}</Table.Th><Table.Th>{t('Niveau')}</Table.Th><Table.Th ta="right">{t('Salaire annuel')}</Table.Th><Table.Th>{t('Fin de contrat')}</Table.Th><Table.Th ta="right">{t('Indemnité')}</Table.Th><Table.Th /></Table.Tr></Table.Thead>
                <Table.Tbody>
                  {liste.map((p) => (
                    <Table.Tr key={p.id}>
                      <Table.Td>{p.nom}</Table.Td><Table.Td>{tPoste(p.poste)}</Table.Td><Table.Td>{p.club === SANS_CLUB ? t('Sans club') : p.club}</Table.Td><Table.Td>{p.age ?? '–'}</Table.Td>
                      <Table.Td><Text span fw={700} c={generalColor(p.general)}>{note(p.general)}</Text></Table.Td>
                      <Table.Td ta="right">{euro(p.salaire)}</Table.Td><Table.Td>{p.fin ?? '–'}</Table.Td><Table.Td ta="right">{p.club === SANS_CLUB ? t('Libre') : euro(indemnite(p))}</Table.Td>
                      <Table.Td><Button size="compact-sm" onClick={() => { setMessage(null); setCible(p); }}>{t('Proposer')}</Button></Table.Td>
                    </Table.Tr>
                  ))}
                  {!liste.length && <Table.Tr><Table.Td colSpan={9}><Text c="dimmed" ta="center">{t('Aucun joueur ne correspond.')}</Text></Table.Td></Table.Tr>}
                </Table.Tbody>
              </Table>
            </div>
          </Card>
          <Text size="xs" c="dimmed">{t('Les 60 meilleurs joueurs correspondant aux filtres. Les niveaux et salaires des joueurs URC sont des estimations générées, à corriger.')}</Text>
        </>
      ) : onglet === 'mes' ? (
        <Card withBorder padding="sm">
          <Table verticalSpacing={8} style={{ whiteSpace: 'nowrap' }}>
            <Table.Thead><Table.Tr><Table.Th>{t('Joueur')}</Table.Th><Table.Th>{t('De')}</Table.Th><Table.Th>{t('Vers')}</Table.Th><Table.Th ta="right">{t('Salaire annuel')}</Table.Th><Table.Th ta="right">{t('Indemnité')}</Table.Th><Table.Th>{t('Prêt')}</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>
              {[...transferts].reverse().map((x) => (
                <Table.Tr key={`${x.id}-${x.k}-${x.vers}`}><Table.Td>{x.nom}</Table.Td><Table.Td>{x.de}</Table.Td><Table.Td>{x.vers === SANS_CLUB ? t('Sans club') : x.vers}</Table.Td><Table.Td ta="right">{euro(x.salaire)}</Table.Td><Table.Td ta="right">{euro(x.frais)}</Table.Td><Table.Td>{x.pret ? (x.pret === 'titulaire' ? t('Prêt · titulaire') : t('Prêt · remplaçant')) : ''}</Table.Td></Table.Tr>
              ))}
              {!transferts.length && <Table.Tr><Table.Td colSpan={6}><Text c="dimmed" ta="center">{t('Aucun transfert pour le moment.')}</Text></Table.Td></Table.Tr>}
            </Table.Tbody>
          </Table>
        </Card>
      ) : onglet === 'fins' ? (
        <Card withBorder padding="sm">
          <Text size="sm" c="dimmed" mb="xs">{t('Un joueur dont le contrat se termine en {annee} quitte le club libre à la fin de la saison si vous ne le prolongez pas.', { annee: fe })}</Text>
          {tableauFins(expirants, t("Aucun contrat n'arrive à échéance cette saison."))}
          <Title order={2} size="h4" mt="lg" mb="xs">{t('À surveiller : contrats se terminant en {annee}', { annee: fe + 1 })}</Title>
          {tableauFins(suivants, t("Aucun contrat n'arrive à échéance l'an prochain."))}
        </Card>
      ) : onglet === 'offres' ? (
        <Card withBorder padding="sm">
          <Table verticalSpacing={8} style={{ whiteSpace: 'nowrap' }}>
            <Table.Thead><Table.Tr><Table.Th>{t('Joueur')}</Table.Th><Table.Th>{t('Poste')}</Table.Th><Table.Th>{t('Niveau')}</Table.Th><Table.Th>{t('Club acheteur')}</Table.Th><Table.Th ta="right">{t('Offre')}</Table.Th><Table.Th /></Table.Tr></Table.Thead>
            <Table.Tbody>
              {offres.map((o) => (
                <Table.Tr key={o.id}><Table.Td>{o.nom}</Table.Td><Table.Td>{tPoste(o.poste)}</Table.Td><Table.Td>{note(o.general)}</Table.Td><Table.Td>{o.acheteur}</Table.Td><Table.Td ta="right">{euro(o.montant)}</Table.Td>
                  <Table.Td><Group gap={4}><Button size="compact-sm" onClick={() => repondreOffre(o, true)}>{t('Accepter')}</Button><Button size="compact-sm" variant="default" onClick={() => repondreOffre(o, false)}>{t('Refuser')}</Button></Group></Table.Td></Table.Tr>
              ))}
              {!offres.length && <Table.Tr><Table.Td colSpan={6}><Text c="dimmed" ta="center">{t('Aucune offre pour vos joueurs pour le moment.')}</Text></Table.Td></Table.Tr>}
            </Table.Tbody>
          </Table>
        </Card>
      ) : (
        <Stack gap="md">
          <Card withBorder padding="md">
            <Title order={2} size="h4" mb="xs">{t('Rumeurs')}</Title>
            {rumeurs.length ? rumeurs.map((p) => <Text key={p.id} size="sm">{t('{nom} ({club}, niveau {niveau}) arrive en fin de contrat : il pourrait être libre cet été.', { nom: p.nom, club: p.club, niveau: note(p.general) })}</Text>) : <Text size="sm" c="dimmed">{t('Aucune rumeur pour le moment.')}</Text>}
          </Card>
          <Card withBorder padding="md">
            <Title order={2} size="h4" mb="xs">{t('Dernier mercato')}</Title>
            {marche.length ? marche.map((e, i) => <Text key={i} size="sm" fw={e.user ? 700 : 400}>{texteEvt(e)}</Text>) : <Text size="sm" c="dimmed">{t('Aucun mouvement : le mercato s\'ouvre à la fin de la première saison.')}</Text>}
          </Card>
        </Stack>
      )}

      {onglet === 'mes' && (
        <Card withBorder padding="sm">
          <Title order={2} size="h4" mb="xs">{t('Libérer un joueur')}</Title>
          <div style={{ overflowX: 'auto', maxHeight: 360 }}>
            <Table verticalSpacing={6} style={{ whiteSpace: 'nowrap' }}>
              <Table.Tbody>
                {[...mine].sort((a, b) => a.general - b.general).map((p) => (
                  <Table.Tr key={p.id}><Table.Td>{p.nom}</Table.Td><Table.Td>{tPoste(p.poste)}</Table.Td><Table.Td>{note(p.general)}</Table.Td><Table.Td ta="right">{euro(p.salaire)}</Table.Td><Table.Td><Button size="compact-sm" variant="default" onClick={() => liberer(p)}>{t('Libérer')}</Button></Table.Td></Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </div>
        </Card>
      )}

      <Modal opened={!!cible} onClose={() => setCible(null)} title={cible ? t('Proposer un contrat à {nom}', { nom: cible.nom }) : ''}>
        {cible && (
          <Stack>
            <Text size="sm">{cible.club === SANS_CLUB ? t('Joueur libre : aucune indemnité à verser.') : t('Indemnité de transfert à verser à {club} : {montant}.', { club: cible.club, montant: euro(indemnite(cible)) })}</Text>
            {message && !message.ok && <Text size="sm" c="red">{message.texte}</Text>}
            <Button onClick={() => proposer('standard')}>{t('Offre standard : {montant} par an', { montant: euro(aperçu('standard')) })}</Button>
            <Button variant="light" onClick={() => proposer('genereuse')}>{t('Offre généreuse : {montant} par an', { montant: euro(aperçu('genereuse')) })}</Button>
          </Stack>
        )}
      </Modal>
    </Stack>
  );
}
