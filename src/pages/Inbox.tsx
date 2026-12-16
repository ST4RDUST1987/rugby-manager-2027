import { Badge, Button, Card, Group, ScrollArea, SegmentedControl, Stack, Text, Title } from '@mantine/core';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Etat } from '../engine/absences';
import { usePlayers } from '../data/usePlayers';
import { budgetOf, initFin, plafond, type Fin } from '../engine/finances';
import { MAX_MESSAGES, rendre, type CatMessage, type Choix, type Message } from '../engine/inbox';
import type { Transfert } from '../engine/transferts';
import { genStaff, masseStaff, type Member } from '../engine/staff';
import { appliquerDelta, defaultVision, type Vision } from '../engine/vision';
import { useSeason } from '../season/useSeason';
import { texteEvt } from '../engine/marche';
import { loc, useT } from '../i18n';
import { useGame } from '../save/GameContext';
import { gameColors } from '../theme';

const COULEUR: Record<CatMessage, string> = { match: 'rugby', marche: 'blue', contrats: 'orange', club: 'grape', finances: 'red' };
const NOM: Record<CatMessage, string> = { match: 'Match', marche: 'Marché', contrats: 'Contrats', club: 'Club', finances: 'Finances' };

export default function Inbox() {
  const t = useT();
  const { game, setGame } = useGame();
  const players = usePlayers();
  const { club, league } = useSeason();
  const [erreur, setErreur] = useState<string | null>(null);
  const messages = ((game.data.messages as Message[] | undefined) ?? []).slice(0, MAX_MESSAGES);
  const [filtre, setFiltre] = useState('tous');
  const [sel, setSel] = useState<string | null>(null);
  const save = (ms: Message[]) => setGame({ ...game, data: { ...game.data, messages: ms } });
  const decider = (m: Message, c: Choix) => {
    const e = c.effet; if (!players) return;
    const mine = players.filter((p) => p.club === club);
    const payroll = mine.reduce((x, p) => x + p.salaire, 0);
    const st = game.data.staff as { club: string; membres: Member[] } | undefined;
    const saved = game.data.finances as Fin | undefined;
    let fin = saved && saved.club === club ? saved : initFin(club, payroll, masseStaff(st && st.club === club ? st.membres : genStaff(club)));
    const k = ((game.data.historique as unknown[] | undefined) ?? []).length;
    if (e.tresorerie && fin.tresorerie + e.tresorerie < 0) { setErreur(t('Trésorerie insuffisante pour cette décision.')); return; }
    const data = { ...game.data } as Record<string, unknown>;
    if (e.prolonger) {
      const p = mine.find((x) => x.id === e.prolonger!.id);
      const cap = plafond(league?.id, budgetOf(club, fin.facteur), k);
      if (!p) { setErreur(t('Ce joueur n\'est plus dans votre effectif.')); return; }
      if (cap && payroll - p.salaire + e.prolonger.salaire > cap.montant) { setErreur(t('Cette prolongation dépasserait le plafond salarial.')); return; }
      data.transferts = [...((game.data.transferts as Transfert[] | undefined) ?? []), { id: p.id, nom: p.nom, de: club, vers: club, k, frais: 0, salaire: e.prolonger.salaire, fin: e.prolonger.fin }];
    }
    if (e.tresorerie) { fin = { ...fin, tresorerie: fin.tresorerie + e.tresorerie }; data.finances = fin; }
    if (e.soin) {
      const etat = game.data.etat as Etat | undefined;
      if (etat) {
        const sn = e.soin;
        data.etat = { ...etat, absences: etat.absences.flatMap((a) => {
          if (a.id !== sn.id || a.debut !== sn.debut) return [a];
          if (sn.val === 'refus') return []; // le joueur reste disponible malgré tout
          return [{ ...a, duree: sn.val === 'chirurgie' ? Math.max(1, Math.round(a.duree * 0.6)) : a.duree + 1 }];
        }) };
      }
    }
    if (e.jauges) { const v = game.data.vision as Vision | undefined; data.vision = appliquerDelta(v && v.club === club ? v : defaultVision(club), e.jauges); }
    data.messages = messages.map((x) => (x.id === m.id ? { ...x, reponse: c.id, lu: true } : x));
    setErreur(null); setGame({ ...game, data });
  };
  const nonLus = messages.filter((m) => !m.lu).length;
  const liste = messages.filter((m) => (filtre === 'tous' ? true : filtre === 'nonlus' ? !m.lu : m.cat === filtre));
  const courant = messages.find((m) => m.id === sel) ?? null;
  const ouvrir = (m: Message) => { setErreur(null); setSel(m.id); if (!m.lu) save(messages.map((x) => (x.id === m.id ? { ...x, lu: true } : x))); };
  const date = (iso: string) => new Date(iso).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={1} size="h2">{t('Boîte de réception')}</Title>
          <Text c="dimmed" size="sm">{nonLus === 0 ? t('Aucun message non lu') : nonLus === 1 ? t('1 message non lu') : t('{n} messages non lus', { n: nonLus })}</Text>
        </div>
        <Group>
          <Button variant="default" size="xs" disabled={!nonLus} onClick={() => save(messages.map((m) => ({ ...m, lu: true })))}>{t('Tout marquer comme lu')}</Button>
        </Group>
      </Group>
      <SegmentedControl value={filtre} onChange={setFiltre} data={[{ value: 'tous', label: t('Tous') }, { value: 'nonlus', label: t('Non lus') }, ...(Object.keys(NOM) as CatMessage[]).map((c) => ({ value: c, label: t(NOM[c]) }))]} style={{ alignSelf: 'flex-start', maxWidth: '100%', overflowX: 'auto' }} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <Card withBorder padding={0} style={{ flex: '1 1 340px', minWidth: 0 }}>
          <ScrollArea h={520}>
            {liste.length === 0 && <Text c="dimmed" ta="center" p="lg">{t('Aucun message.')}</Text>}
            {liste.map((m) => (
              <div key={m.id} role="button" tabIndex={0} onClick={() => ouvrir(m)} onKeyDown={(e) => e.key === 'Enter' && ouvrir(m)}
                style={{ padding: '10px 14px', borderBottom: `1px solid ${gameColors.line}`, cursor: 'pointer', background: m.id === sel ? '#1c2b25' : 'transparent' }}>
                <Group gap={8} wrap="nowrap">
                  {!m.lu && <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#4cc796', flex: '0 0 8px' }} />}
                  <Text size="sm" fw={m.lu ? 400 : 700} lineClamp={1}>{rendre(m.titre, m.v)}</Text>{m.choix && !m.reponse && <Badge size="xs" color="orange" variant="light">{t('Décision')}</Badge>}
                </Group>
                <Text size="xs" c="dimmed" ml={m.lu ? 0 : 16}>{date(m.d)} · {t(m.de)}</Text>
              </div>
            ))}
          </ScrollArea>
        </Card>
        <Card withBorder padding="lg" style={{ flex: '2 1 420px', minWidth: 0 }}>
          {!courant ? <Text c="dimmed">{t('Sélectionnez un message pour le lire.')}</Text> : (
            <Stack gap="sm">
              <Group justify="space-between" align="flex-start" wrap="nowrap">
                <Title order={2} size="h3">{rendre(courant.titre, courant.v)}</Title>
                <Badge color={COULEUR[courant.cat]} variant="light">{t(NOM[courant.cat])}</Badge>
              </Group>
              <Text size="sm" c="dimmed">{date(courant.d)} · {t(courant.de)}</Text>
              {rendre(courant.corps, courant.v).split('\n').map((l, i) => <Text key={i} size="sm">{l}</Text>)}
              {courant.lignes && <Stack gap={4}>{courant.lignes.map((l, i) => <Text key={i} size="sm">• {rendre(l.k, l.v)}</Text>)}</Stack>}
              {courant.choix && (courant.reponse ? (() => { const c = courant.choix.find((x) => x.id === courant.reponse); return c ? <Card withBorder padding="sm"><Text size="sm" fw={600}>{t('Votre décision')} : {rendre(c.label, c.v)}</Text><Text size="sm" c="dimmed">{rendre(c.effet.reponse, c.effet.rv)}</Text></Card> : null; })() : (
                <Stack gap={6} mt="xs"><Text size="sm" fw={600}>{t('Votre décision')}</Text>
                  {courant.choix.map((c) => <Button key={c.id} variant="light" justify="flex-start" onClick={() => decider(courant, c)}>{rendre(c.label, c.v)}</Button>)}
                  {erreur && <Text size="sm" c="red">{erreur}</Text>}</Stack>))}
              {courant.evts && <Stack gap={4}>{courant.evts.map((e, i) => <Text key={i} size="sm" fw={e.user ? 700 : 400}>• {texteEvt(e)}</Text>)}</Stack>}
              <Group mt="xs">
                {courant.lien && <Button component={Link} to={courant.lien.to} color="rugby" c="#04241a">{t(courant.lien.label)}</Button>}
                <Button variant="default" onClick={() => { setGame({ ...game, data: { ...game.data, messages: messages.filter((m) => m.id !== courant.id), supprimes: [...((game.data.supprimes as string[] | undefined) ?? []), courant.id] } }); setSel(null); }}>{t('Supprimer')}</Button>
              </Group>
            </Stack>
          )}
        </Card>
      </div>
    </Stack>
  );
}
