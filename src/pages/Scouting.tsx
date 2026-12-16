import { Anchor, Badge, Button, Card, Group, Loader, NumberInput, Progress, Select, Stack, Table, Text, Title } from '@mantine/core';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Kpi } from '../components/Kpi';
import { POSTES } from '../data/types';
import { usePlayers } from '../data/usePlayers';
import { roundIndex } from '../engine/absences';
import { fenetre, finSaison, genererRapport, indemnite, marge, MAX_MISSIONS, MAX_RAPPORTS, normaliser, SCOUT_ROLES, ZONES, zoneLabel, type Mission, type Rapport, type ScoutingState } from '../engine/scouting';
import { genStaff, type Member } from '../engine/staff';
import { SANS_CLUB } from '../engine/transferts';
import { euro, generalColor, note } from '../format';
import { loc, useT } from '../i18n';
import { tPoste } from '../i18n/labels';
import { useGame } from '../save/GameContext';
import { useSeason } from '../season/useSeason';

export default function Scouting() {
  const t = useT();
  const players = usePlayers();
  const { club, saison } = useSeason();
  const { game, setGame } = useGame();
  const [poste, setPoste] = useState<string | null>(null);
  const [zone, setZone] = useState<string>('top14');
  const [ageMax, setAgeMax] = useState<number | string>(35);
  const [niveauMin, setNiveauMin] = useState<number | string>(10);
  const [duree, setDuree] = useState<string>('3');
  const [recruteur, setRecruteur] = useState<string | null>(null);

  const st = normaliser(game.data.scouting as ScoutingState | undefined);
  const R = roundIndex(saison);
  const k = ((game.data.historique as unknown[] | undefined) ?? []).length;
  const fe = finSaison(k);
  const sv = game.data.staff as { club: string; membres: Member[] } | undefined;
  const staff = sv && sv.club === club ? sv.membres : genStaff(club);
  const scouts = staff.filter((m) => SCOUT_ROLES.includes(m.role)).slice(0, MAX_MISSIONS);
  const occupes = new Set(st.missions.map((m) => m.recruteur));
  const libres = scouts.filter((m) => !occupes.has(m.role));
  const save = (s: ScoutingState) => setGame({ ...game, data: { ...game.data, scouting: s } });
  const termine = (m: Mission) => R >= m.debut + m.duree;
  const aClore = st.missions.some(termine);

  // Clôture des missions terminées : le rapport est tiré au sort une seule fois puis enregistré.
  useEffect(() => {
    if (!players || !aClore) return;
    const ok = st.missions.filter(termine);
    const rapports = [...ok.map((m) => genererRapport(m, players, m.zone === 'libres' ? [] : (saison.clubs as Record<string, string[]>)[m.zone] ?? [], club, fe, new Date().toISOString().slice(0, 10))).reverse(), ...st.rapports].slice(0, MAX_RAPPORTS);
    save({ ...st, missions: st.missions.filter((m) => !termine(m)), rapports });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [players, aClore, R]);

  const byId = useMemo(() => new Map((players ?? []).map((p) => [p.id, p])), [players]);
  if (!players) return <Loader color="rugby" />;

  const slot = recruteur && libres.some((m) => m.role === recruteur) ? recruteur : libres[0]?.role ?? null;
  const lancer = () => {
    const m = scouts.find((x) => x.role === slot);
    if (!m) return;
    const mission: Mission = { id: `${R}-${Math.floor(Math.random() * 1e6).toString(36)}`, debut: R, duree: Number(duree), poste, zone, ageMax: Number(ageMax) || 35, niveauMin: Number(niveauMin) || 0, recruteur: m.role, nom: m.nom, skill: m.skill };
    save({ ...st, missions: [...st.missions, mission] });
  };
  const suivre = (j: Rapport['joueurs'][number]) => save({ ...st, suivis: st.suivis.some((s) => s.id === j.id) ? st.suivis.filter((s) => s.id !== j.id) : [...st.suivis, { id: j.id, niveau: j.niveau, potentiel: j.potentiel }] });
  const retirer = (id: number) => save({ ...st, suivis: st.suivis.filter((s) => s.id !== id) });
  const dureeLabel = (d: number) => t('{n} journées', { n: d });
  const suivi = new Set(st.suivis.map((s) => s.id));
  const precision = (d: number) => `± ${note(marge(scouts.find((m) => m.role === slot)?.skill ?? 10, d))}`;

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={1} size="h2">{t('Scouting')}</Title>
          <Text c="dimmed" size="sm">{club} · {scouts.length ? scouts.map((m) => `${t(m.role)} : ${m.nom} (${m.skill} / 20)`).join(' · ') : t('Aucun recruteur')}</Text>
        </div>
        <Button component={Link} to="/recrutement" variant="light">{t('Aller au recrutement')}</Button>
      </Group>

      <Group grow align="stretch">
        <Kpi label={t('Joueurs suivis')} value={String(st.suivis.length)} sub={t('Liste de suivi')} />
        <Kpi label={t('Missions en cours')} value={`${st.missions.length} / ${scouts.length}`} sub={t('Une mission par recruteur (3 au maximum)')} />
        <Kpi label={t('Rapports')} value={String(st.rapports.length)} sub={t('{n} derniers conservés', { n: MAX_RAPPORTS })} />
      </Group>

      {!scouts.length ? (
        <Card withBorder padding="lg">
          <Text mb="xs">{t("Aucun recruteur n'est pourvu dans votre staff : impossible de lancer une mission.")}</Text>
          <Anchor component={Link} to="/staff">{t('Recruter un responsable du recrutement ou des recruteurs')}</Anchor>
        </Card>
      ) : (
        <Card withBorder padding="md">
          <Title order={2} size="h4" mb="xs">{t('Nouvelle mission')}</Title>
          <Group align="flex-end">
            <Select label={t('Poste')} placeholder={t('Tous les postes')} clearable value={poste} onChange={setPoste} data={POSTES.map((p) => ({ value: p, label: tPoste(p) }))} />
            <Select label={t('Championnat ou zone')} allowDeselect={false} value={zone} onChange={(v) => setZone(v ?? 'top14')} data={ZONES.map((z) => ({ value: z.id, label: t(z.label) }))} />
            <NumberInput label={t('Âge maximum')} min={18} max={40} w={110} value={ageMax} onChange={setAgeMax} />
            <NumberInput label={t('Niveau minimum')} min={1} max={18} step={0.5} decimalScale={1} w={130} value={niveauMin} onChange={setNiveauMin} />
            <Select label={t('Durée')} allowDeselect={false} value={duree} onChange={(v) => setDuree(v ?? '3')} data={[2, 3, 4, 5].map((d) => ({ value: String(d), label: `${dureeLabel(d)} (${precision(d)})` }))} />
            <Select label={t('Recruteur')} allowDeselect={false} value={slot} onChange={setRecruteur} disabled={!libres.length} data={libres.map((m) => ({ value: m.role, label: `${m.nom} (${m.skill})` }))} />
            <Button onClick={lancer} disabled={!libres.length}>{t('Lancer la mission')}</Button>
          </Group>
          <Text size="xs" c="dimmed" mt="xs">{libres.length ? t("Plus la mission est longue et le recruteur compétent, plus les estimations de niveau et de potentiel sont précises (marge d'erreur indiquée).") : t('Tous vos recruteurs sont en mission.')}</Text>
        </Card>
      )}

      {st.missions.length > 0 && (
        <Card withBorder padding="sm">
          <Title order={2} size="h4" mb="xs">{t('Missions en cours')}</Title>
          <div style={{ overflowX: 'auto' }}>
            <Table verticalSpacing={8} style={{ whiteSpace: 'nowrap' }}>
              <Table.Thead><Table.Tr><Table.Th>{t('Recruteur')}</Table.Th><Table.Th>{t('Poste')}</Table.Th><Table.Th>{t('Zone')}</Table.Th><Table.Th>{t('Critères')}</Table.Th><Table.Th>{t('Avancement')}</Table.Th></Table.Tr></Table.Thead>
              <Table.Tbody>
                {st.missions.map((m) => {
                  const pct = Math.max(0, Math.min(100, Math.round(((R - m.debut) / m.duree) * 100)));
                  return (
                    <Table.Tr key={m.id}>
                      <Table.Td>{m.nom}</Table.Td><Table.Td>{m.poste ? tPoste(m.poste) : t('Tous les postes')}</Table.Td><Table.Td>{t(zoneLabel(m.zone))}</Table.Td>
                      <Table.Td>{t('{age} ans max · niveau {niveau} min', { age: m.ageMax, niveau: note(m.niveauMin) })}</Table.Td>
                      <Table.Td w={220}><Group gap="xs" wrap="nowrap"><Progress value={pct} flex={1} /><Text size="xs">{Math.min(m.duree, Math.max(0, R - m.debut))} / {m.duree}</Text></Group></Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </div>
        </Card>
      )}

      <Card withBorder padding="sm">
        <Title order={2} size="h4" mb="xs">{t('Liste de suivi')}</Title>
        <div style={{ overflowX: 'auto' }}>
          <Table verticalSpacing={8} style={{ whiteSpace: 'nowrap' }}>
            <Table.Thead><Table.Tr><Table.Th>{t('Joueur')}</Table.Th><Table.Th>{t('Poste')}</Table.Th><Table.Th>{t('Âge')}</Table.Th><Table.Th>{t('Club')}</Table.Th><Table.Th>{t('Niveau estimé')}</Table.Th><Table.Th>{t('Fin de contrat')}</Table.Th><Table.Th ta="right">{t('Salaire annuel')}</Table.Th><Table.Th ta="right">{t('Indemnité estimée')}</Table.Th><Table.Th /></Table.Tr></Table.Thead>
            <Table.Tbody>
              {st.suivis.map((s) => {
                const p = byId.get(s.id);
                if (!p) return null;
                return (
                  <Table.Tr key={s.id}>
                    <Table.Td><Anchor component={Link} to={`/joueur/${p.id}`}>{p.nom}</Anchor></Table.Td><Table.Td>{tPoste(p.poste)}</Table.Td><Table.Td>{p.age ?? '–'}</Table.Td>
                    <Table.Td>{p.club === SANS_CLUB ? t('Sans club') : p.club}</Table.Td>
                    <Table.Td><Text span fw={700} c={generalColor((s.niveau[0] + s.niveau[1]) / 2)}>{fenetre(s.niveau)}</Text></Table.Td>
                    <Table.Td>{p.fin ?? '–'}</Table.Td><Table.Td ta="right">{euro(p.salaire)}</Table.Td><Table.Td ta="right">{p.club === SANS_CLUB ? t('Libre') : euro(indemnite(p))}</Table.Td>
                    <Table.Td><Button size="compact-sm" variant="default" onClick={() => retirer(p.id)}>{t('Retirer')}</Button></Table.Td>
                  </Table.Tr>
                );
              })}
              {!st.suivis.length && <Table.Tr><Table.Td colSpan={9}><Text c="dimmed" ta="center">{t("Aucun joueur suivi : ajoutez-en depuis un rapport.")}</Text></Table.Td></Table.Tr>}
            </Table.Tbody>
          </Table>
        </div>
      </Card>

      <Title order={2} size="h4">{t('Historique des rapports')}</Title>
      {!st.rapports.length && <Text c="dimmed" size="sm">{t("Aucun rapport pour le moment : lancez une mission, elle se terminera au fil des journées.")}</Text>}
      {st.rapports.map((r) => (
        <Card key={r.mission.id} withBorder padding="sm">
          <Group justify="space-between" mb="xs">
            <Text fw={600}>{r.mission.poste ? tPoste(r.mission.poste) : t('Tous les postes')} · {t(zoneLabel(r.mission.zone))} · {t('{age} ans max · niveau {niveau} min', { age: r.mission.ageMax, niveau: note(r.mission.niveauMin) })}</Text>
            <Text size="sm" c="dimmed">{r.mission.nom} ({r.mission.skill} / 20) · {dureeLabel(r.mission.duree)} · {t('marge ± {m}', { m: note(marge(r.mission.skill, r.mission.duree)) })} · {new Date(r.date + 'T12:00:00').toLocaleDateString(loc())}</Text>
          </Group>
          <div style={{ overflowX: 'auto' }}>
            <Table verticalSpacing={6} style={{ whiteSpace: 'nowrap' }}>
              <Table.Thead><Table.Tr><Table.Th>{t('Joueur')}</Table.Th><Table.Th>{t('Poste')}</Table.Th><Table.Th>{t('Âge')}</Table.Th><Table.Th>{t('Club')}</Table.Th><Table.Th>{t('Niveau estimé')}</Table.Th><Table.Th>{t('Potentiel estimé')}</Table.Th><Table.Th>{t('Avis du recruteur')}</Table.Th><Table.Th /></Table.Tr></Table.Thead>
              <Table.Tbody>
                {r.joueurs.map((j) => (
                  <Table.Tr key={j.id}>
                    <Table.Td><Anchor component={Link} to={`/joueur/${j.id}`}>{j.nom}</Anchor></Table.Td><Table.Td>{tPoste(j.poste)}</Table.Td><Table.Td>{j.age ?? '–'}</Table.Td>
                    <Table.Td>{(byId.get(j.id)?.club ?? j.club) === SANS_CLUB ? t('Sans club') : byId.get(j.id)?.club ?? j.club}</Table.Td>
                    <Table.Td>{fenetre(j.niveau)}</Table.Td><Table.Td>{fenetre(j.potentiel)}</Table.Td><Table.Td><Badge variant="light" color={j.avis === 'Trop cher' || j.avis === 'Peu convaincant' ? 'red' : j.avis === 'Fin de carrière proche' ? 'orange' : 'rugby'}>{t(j.avis)}</Badge></Table.Td>
                    <Table.Td><Button size="compact-sm" variant={suivi.has(j.id) ? 'default' : 'light'} onClick={() => suivre(j)}>{suivi.has(j.id) ? t('Retirer du suivi') : t('Suivre')}</Button></Table.Td>
                  </Table.Tr>
                ))}
                {!r.joueurs.length && <Table.Tr><Table.Td colSpan={8}><Text c="dimmed" ta="center">{t('Aucun joueur ne correspond aux critères.')}</Text></Table.Td></Table.Tr>}
              </Table.Tbody>
            </Table>
          </div>
        </Card>
      ))}
    </Stack>
  );
}
