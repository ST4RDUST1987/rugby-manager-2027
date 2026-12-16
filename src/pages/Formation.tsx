import { Badge, Button, Card, Group, Loader, Modal, Select, Stack, Table, Text, Title } from '@mantine/core';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Kpi } from '../components/Kpi';
import { usePlayers } from '../data/usePlayers';
import { academie, AGE_ESPOIR, estimation, incertitude, LIBELLES_CENTRE, niveauClub, noteCentre, potentielEffectif, type Jeune, type Promu } from '../engine/formation';
import { budgetOf, coutCentre, initFin, plafond, type Fin } from '../engine/finances';
import { genStaff, masseStaff, type Member } from '../engine/staff';
import { EFFECTIF_MAX, EFFECTIF_MIN, type Transfert } from '../engine/transferts';
import { euro, generalColor, meur, note } from '../format';
import { useT } from '../i18n';
import type { Player } from '../data/types';
import { tPoste } from '../i18n/labels';
import { useGame } from '../save/GameContext';
import { useSeason } from '../season/useSeason';

const RECRUTEUR = 'Responsable du recrutement';

export default function Formation() {
  const t = useT();
  const navigate = useNavigate();
  const players = usePlayers();
  const { club, league, leagues } = useSeason();
  const { game, setGame } = useGame();
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [aPreter, setAPreter] = useState<Player | null>(null);
  const [hote, setHote] = useState<string | null>(null);

  const k = ((game.data.historique as unknown[] | undefined) ?? []).length;
  const promus = (game.data.promus as Promu[] | undefined) ?? [];
  const nc = noteCentre(club);
  const mine = useMemo(() => (players ?? []).filter((p) => p.club === club), [players, club]);
  const jeunes = useMemo(() => (players ? academie(club, k, players, new Set(promus.map((q) => q.joueur.id))) : []), [players, club, k, promus]);
  const transferts = (game.data.transferts as Transfert[] | undefined) ?? [];
  const hotes = useMemo(() => (players ? leagues.flatMap((l) => l.clubs).filter((c) => c !== club).map((c) => ({ club: c, niveau: niveauClub(players, c) })).sort((a, b) => b.niveau - a.niveau) : []), [players, leagues, club]);
  if (!players) return <Loader color="rugby" />;

  const st = game.data.staff as { club: string; membres: Member[] } | undefined;
  const membres = st && st.club === club ? st.membres : genStaff(club);
  const skill = membres.find((m) => m.role === RECRUTEUR)?.skill ?? 0;
  const err = incertitude(nc, skill);
  const fourchette = (id: number, pot: number) => { const [a, b] = estimation(id, pot, err); return `${note(a)} – ${note(b)}`; };
  const potMoyen = jeunes.length ? jeunes.reduce((s, j) => s + estimation(j.joueur.id, j.potentiel, err).reduce((a, b) => a + b, 0) / 2, 0) / jeunes.length : null;

  const payroll = mine.reduce((s, p) => s + p.salaire, 0);
  const saved = game.data.finances as Fin | undefined;
  const fin = saved && saved.club === club ? saved : initFin(club, payroll, masseStaff(membres));
  const cap = plafond(league?.id, budgetOf(club, fin.facteur), k);

  const promouvoir = (j: Jeune) => {
    const p = j.joueur;
    if (mine.length >= EFFECTIF_MAX) { setMessage({ ok: false, texte: t('Effectif complet ({n} joueurs maximum).', { n: EFFECTIF_MAX }) }); return; }
    if (cap && payroll + p.salaire > cap.montant) { setMessage({ ok: false, texte: t('Plafond salarial dépassé : il reste {marge} sous le plafond, le contrat de {nom} coûte {salaire}.', { marge: meur(Math.max(0, cap.montant - payroll)), nom: p.nom, salaire: euro(p.salaire) }) }); return; }
    setGame({ ...game, data: { ...game.data, promus: [...promus, { joueur: p, k } as Promu] } });
    setMessage({ ok: true, texte: t('{nom} rejoint l\'équipe première ({salaire} par an, contrat jusqu\'en {fin}).', { nom: p.nom, salaire: euro(p.salaire), fin: p.fin ?? '' }) });
  };

  const tempsDeJeu = (p: Player, niveau: number): 'titulaire' | 'remplacant' => (p.general >= niveau - 0.5 ? 'titulaire' : 'remplacant');
  const libelleTemps = (x: 'titulaire' | 'remplacant') => (x === 'titulaire' ? t('Titulaire') : t('Remplaçant'));
  const preter = () => {
    const h = hotes.find((x) => x.club === hote);
    if (!aPreter || !h) return;
    if (mine.length <= EFFECTIF_MIN) { setMessage({ ok: false, texte: t('Effectif trop réduit : {n} joueurs minimum.', { n: EFFECTIF_MIN }) }); setAPreter(null); return; }
    if (aPreter.general < h.niveau - 2.5) { setMessage({ ok: false, texte: t('{club} refuse le prêt : le niveau de {nom} est insuffisant.', { club: h.club, nom: aPreter.nom }) }); return; }
    const pret = tempsDeJeu(aPreter, h.niveau);
    setGame({ ...game, data: { ...game.data, transferts: [...transferts, { id: aPreter.id, nom: aPreter.nom, de: club, vers: h.club, k, frais: 0, salaire: aPreter.salaire, fin: aPreter.fin ?? null, pret } as Transfert] } });
    setMessage({ ok: true, texte: t('{nom} est prêté à {club} pour la saison ({temps}).', { nom: aPreter.nom, club: h.club, temps: libelleTemps(pret) }) });
    setAPreter(null);
  };
  const prets = transferts.filter((x) => x.pret && x.k === k && x.vers !== club);
  const espoirs = mine.filter((p) => (p.age ?? 99) < AGE_ESPOIR).sort((a, b) => potentielEffectif(b) - potentielEffectif(a) || b.general - a.general);

  return (
    <Stack gap="md">
      <div>
        <Title order={1} size="h2">{t('Centre de formation')}</Title>
        <Text c="dimmed" size="sm">{club} · {t('{n} places de promotion par saison', { n: 3 + nc })} · {t('Entretien du centre : {montant} par an', { montant: euro(coutCentre(club)) })}</Text>
      </div>
      <Group grow align="stretch">
        <Kpi label={t('Niveau du centre')} value={`${nc} / 5`} sub={t(LIBELLES_CENTRE[nc - 1] ?? LIBELLES_CENTRE[2])} />
        <Kpi label={t("Jeunes à l'académie")} value={String(jeunes.length)} sub={t('17 à 20 ans, libérés à 21 ans')} />
        <Kpi label={t('Potentiel moyen estimé')} value={potMoyen === null ? '–' : note(potMoyen)} sub={t('Estimation du staff, ± {e}', { e: note(err) })} />
      </Group>
      {message && <Badge size="lg" color={message.ok ? 'rugby' : 'red'} variant="light" style={{ height: 'auto', padding: 8, whiteSpace: 'normal' }}>{message.texte}</Badge>}

      <Card withBorder padding="sm">
        <Title order={2} size="h4" p="xs">{t('Académie')}</Title>
        <div style={{ overflowX: 'auto' }}>
          <Table verticalSpacing={8} style={{ whiteSpace: 'nowrap' }}>
            <Table.Thead><Table.Tr><Table.Th>{t('Joueur')}</Table.Th><Table.Th>{t('Poste')}</Table.Th><Table.Th ta="right">{t('Âge')}</Table.Th><Table.Th ta="right">{t('Niveau')}</Table.Th><Table.Th ta="right">{t('Potentiel estimé')}</Table.Th><Table.Th ta="right">{t('Salaire annuel')}</Table.Th><Table.Th /></Table.Tr></Table.Thead>
            <Table.Tbody>
              {jeunes.map((j) => (
                <Table.Tr key={j.joueur.id}>
                  <Table.Td fw={600}>{j.joueur.nom}</Table.Td>
                  <Table.Td>{tPoste(j.joueur.poste)}</Table.Td>
                  <Table.Td ta="right">{j.joueur.age}{j.joueur.age === 20 && <Badge ml="xs" size="sm" color="orange" variant="light">{t('Dernière saison')}</Badge>}</Table.Td>
                  <Table.Td ta="right"><Badge variant="light" color={generalColor(j.joueur.general)} radius="sm" w={52}>{note(j.joueur.general)}</Badge></Table.Td>
                  <Table.Td ta="right">{fourchette(j.joueur.id, j.potentiel)}</Table.Td>
                  <Table.Td ta="right">{euro(j.joueur.salaire)}</Table.Td>
                  <Table.Td ta="right"><Button size="compact-sm" onClick={() => promouvoir(j)}>{t('Promouvoir')}</Button></Table.Td>
                </Table.Tr>
              ))}
              {!jeunes.length && <Table.Tr><Table.Td colSpan={7}><Text c="dimmed" ta="center">{t("Aucun jeune à l'académie.")}</Text></Table.Td></Table.Tr>}
            </Table.Tbody>
          </Table>
        </div>
        <Text size="xs" c="dimmed" p="xs">{t("Les jeunes non promus sont libérés à 21 ans. Le potentiel est une estimation : plus le centre est bon et plus votre responsable du recrutement est compétent, plus la fourchette est étroite.")}</Text>
      </Card>

      <Card withBorder padding="sm">
        <Title order={2} size="h4" p="xs">{t("Espoirs de l'effectif")}</Title>
        <div style={{ overflowX: 'auto' }}>
          <Table verticalSpacing={8} highlightOnHover style={{ whiteSpace: 'nowrap' }}>
            <Table.Thead><Table.Tr><Table.Th>{t('Joueur')}</Table.Th><Table.Th>{t('Poste')}</Table.Th><Table.Th ta="right">{t('Âge')}</Table.Th><Table.Th ta="right">{t('Niveau')}</Table.Th><Table.Th ta="right">{t('Potentiel estimé')}</Table.Th><Table.Th /></Table.Tr></Table.Thead>
            <Table.Tbody>
              {espoirs.map((p) => (
                <Table.Tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/joueur/${p.id}`)}>
                  <Table.Td fw={600}>{p.nom}</Table.Td>
                  <Table.Td>{tPoste(p.poste)}</Table.Td>
                  <Table.Td ta="right">{p.age ?? '–'}</Table.Td>
                  <Table.Td ta="right"><Badge variant="light" color={generalColor(p.general)} radius="sm" w={52}>{note(p.general)}</Badge></Table.Td>
                  <Table.Td ta="right">{fourchette(p.id, potentielEffectif(p))}</Table.Td>
                  <Table.Td ta="right"><Button size="compact-sm" variant="default" onClick={(e) => { e.stopPropagation(); setMessage(null); setHote(null); setAPreter(p); }}>{t('Prêter')}</Button></Table.Td>
                </Table.Tr>
              ))}
              {!espoirs.length && <Table.Tr><Table.Td colSpan={6}><Text c="dimmed" ta="center">{t("Aucun joueur de moins de 25 ans dans l'effectif.")}</Text></Table.Td></Table.Tr>}
            </Table.Tbody>
          </Table>
        </div>
      </Card>

      <Card withBorder padding="sm">
        <Title order={2} size="h4" p="xs">{t('Joueurs prêtés')}</Title>
        <Table verticalSpacing={8} style={{ whiteSpace: 'nowrap' }}>
          <Table.Thead><Table.Tr><Table.Th>{t('Joueur')}</Table.Th><Table.Th>{t("Club d'accueil")}</Table.Th><Table.Th>{t('Temps de jeu')}</Table.Th></Table.Tr></Table.Thead>
          <Table.Tbody>
            {prets.map((x) => <Table.Tr key={x.id}><Table.Td fw={600}>{x.nom}</Table.Td><Table.Td>{x.vers}</Table.Td><Table.Td>{libelleTemps(x.pret!)}</Table.Td></Table.Tr>)}
            {!prets.length && <Table.Tr><Table.Td colSpan={3}><Text c="dimmed" ta="center">{t('Aucun joueur prêté en ce moment.')}</Text></Table.Td></Table.Tr>}
          </Table.Tbody>
        </Table>
        <Text size="xs" c="dimmed" p="xs">{t("Un prêt dure une saison : le club d'accueil paie le salaire et le joueur revient à l'intersaison, avec une meilleure progression s'il a beaucoup joué.")}</Text>
      </Card>

      <Modal opened={!!aPreter} onClose={() => setAPreter(null)} title={aPreter ? t('Prêter {nom}', { nom: aPreter.nom }) : ''}>
        {aPreter && (
          <Stack>
            <Text size="sm">{t('Niveau du joueur : {niveau}', { niveau: note(aPreter.general) })}</Text>
            <Select label={t("Club d'accueil")} placeholder={t('Choisir un club')} searchable value={hote} onChange={setHote} data={hotes.map((h) => ({ value: h.club, label: `${h.club} · ${note(h.niveau)}` }))} />
            {hote && (() => { const h = hotes.find((x) => x.club === hote)!; return <Text size="sm">{t('Temps de jeu estimé : {temps}', { temps: libelleTemps(tempsDeJeu(aPreter, h.niveau)) })} ({t("niveau moyen du club : {niveau}", { niveau: note(h.niveau) })})</Text>; })()}
            {message && !message.ok && <Text size="sm" c="red">{message.texte}</Text>}
            <Button disabled={!hote} onClick={preter}>{t('Confirmer le prêt')}</Button>
          </Stack>
        )}
      </Modal>
    </Stack>
  );
}
