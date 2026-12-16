import { Badge, Card, Group, Loader, SegmentedControl, Stack, Switch, Table, Text, Title } from '@mantine/core';
import { usePlayers, usePrevious } from '../data/usePlayers';
import { coachForTheme, genStaff, THEME_ROLE, type Member } from '../engine/staff';
import { CENTRE_NIVEAUX, centreOf, DEFAULT_PROGRAMME, gainParCapacite, INTENSITES, THEMES, themeAuto, type Programme } from '../engine/training';
import { delta } from '../format';
import { loc, useT } from '../i18n';
import { useGame } from '../save/GameContext';
import { DEFAULT_CLUB } from '../season/useSeason';

export default function Entrainement() {
  const t = useT();
  const players = usePlayers();
  const prev = usePrevious();
  const { game, setGame } = useGame();
  const club = (game.data.clubName as string | undefined) ?? DEFAULT_CLUB;
  const prog = (game.data.programme as Programme | undefined) ?? DEFAULT_PROGRAMME;
  const set = (p: Partial<Programme>) => setGame({ ...game, data: { ...game.data, programme: { ...prog, ...p } } });
  if (!players) return <Loader color="rugby" />;

  const squad = players.filter((p) => p.club === club);
  const auto = themeAuto(squad);
  const theme = prog.auto ? auto : prog.theme;
  const centre = centreOf(club);
  const st = game.data.staff as { club: string; membres: Member[] } | undefined;
  const staff = st && st.club === club ? st.membres : genStaff(club);
  const coach = coachForTheme(staff, theme);
  const coachM = staff.find((m) => m.role === THEME_ROLE[theme]);
  const gain = gainParCapacite({ intensite: prog.intensite, centre, coach });
  const mult = INTENSITES.find((i) => i.value === prog.intensite)!.mult;

  // Plus belles progressions de la saison dernière dans le club.
  const gains: { nom: string; cap: string; d: number }[] = [];
  if (prev) for (const p of squad) {
    const o = prev.get(p.id);
    if (!o) continue;
    for (const [c, v] of Object.entries(p.caps)) { const b = o.caps[c]; if (v !== null && b != null && v - b >= 2) gains.push({ nom: p.nom, cap: c, d: v - b }); }
  }
  gains.sort((a, b) => b.d - a.d);

  return (
    <Stack gap="md">
      <div>
        <Title order={1} size="h2">{t('Entraînement')}</Title>
        <Text c="dimmed" size="sm">{club} · {t('programme de la saison, appliqué à la progression des joueurs en fin de saison')}</Text>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <Card withBorder padding="lg" style={{ flex: '1 1 420px', minWidth: 0 }}>
          <Title order={2} size="h4" mb="sm">{t('Programme de la saison')}</Title>
          <Switch label={t("Déléguer le choix du thème à l'adjoint")} checked={prog.auto} onChange={(e) => set({ auto: e.currentTarget.checked })} mb="md" />
          <Text fw={600} size="sm" mb={6}>{t('Thème')}</Text>
          <SegmentedControl fullWidth orientation="vertical" value={theme} disabled={prog.auto} onChange={(v) => set({ theme: v })} data={Object.keys(THEMES).map((k) => ({ value: k, label: t(k) }))} mb="xs" />
          {prog.auto && <Text size="xs" c="dimmed" mb="sm">{t("L'adjoint cible le point faible de l'équipe : {theme}.", { theme: t(auto) })}</Text>}
          <Text fw={600} size="sm" mt="sm" mb={6}>{t('Intensité')}</Text>
          <SegmentedControl fullWidth value={prog.intensite} onChange={(v) => set({ intensite: v as Programme['intensite'] })} data={INTENSITES.map((i) => ({ value: i.value, label: t(i.label) }))} />
          <Text size="sm" c="dimmed" mt="sm">{t('Capacités ciblées : {liste}.', { liste: THEMES[theme].map((c) => t(c)).join(', ') })}</Text>
          <Text size="sm" mt={4}>{t('{role} : {detail}.', { role: t(THEME_ROLE[theme]), detail: coachM ? t('{nom} ({skill}/20), effet ×{m}', { nom: coachM.nom, skill: coachM.skill, m: coach.toLocaleString(loc(), { maximumFractionDigits: 2 }) }) : t('poste vacant, effet ×0,6 (à pourvoir dans Staff)') })}</Text>
          <Text size="sm" mt={4}>{t('Gain estimé sur la saison :')} <b>+{gain.toLocaleString(loc(), { maximumFractionDigits: 1 })}</b> {t('par capacité ciblée (joueurs de 30 ans et moins, 60 % au-delà).')}</Text>
          {mult > 1 && <Text size="sm" c="orange.4" mt={4}>{t("Intensité forte : les plus de 30 ans perdent un peu de physique. Les blessures à l'entraînement arriveront avec le suivi de santé.")}</Text>}
        </Card>

        <Card withBorder padding="lg" style={{ flex: '1 1 420px', minWidth: 0 }}>
          <Title order={2} size="h4" mb="xs">{t("Centre d'entraînement")}</Title>
          <Text size="sm" mb="sm">{t('Niveau actuel :')} <Badge variant="light" color="rugby">{centre} / 5</Badge> <Text span c="dimmed" size="sm">{t('(fichier des clubs)')}</Text></Text>
          <Table verticalSpacing={5}>
            <Table.Thead><Table.Tr><Table.Th>{t('Niveau')}</Table.Th><Table.Th>{t('Effet')}</Table.Th><Table.Th>{t('Description')}</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>
              {CENTRE_NIVEAUX.map((n) => (
                <Table.Tr key={n.note} style={n.note === centre ? { background: 'rgba(76,199,150,.12)' } : undefined}>
                  <Table.Td>{n.note}</Table.Td><Table.Td>×{n.mult.toLocaleString(loc())}</Table.Td><Table.Td>{t(n.desc)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Card>
      </div>

      <Card withBorder padding="lg">
        <Title order={2} size="h4" mb="xs">{t('Progressions marquantes de la saison dernière')}</Title>
        {!prev && <Text size="sm" c="dimmed">{t('Disponible après la première fin de saison.')}</Text>}
        {prev && gains.length === 0 && <Text size="sm" c="dimmed">{t('Aucune progression de 2 points ou plus.')}</Text>}
        {gains.slice(0, 8).map((g, i) => (
          <Group key={i} justify="space-between" py={6} style={{ borderTop: '1px solid #27382f' }}>
            <Text size="sm">{g.nom}</Text><Text size="sm" fw={700} c="rugby.4">{t(g.cap)} {delta(g.d)}</Text>
          </Group>
        ))}
      </Card>
    </Stack>
  );
}
