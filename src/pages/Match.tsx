import { Badge, Button, Card, Group, Loader, Select, Stack, Text, Title } from '@mantine/core';
import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { usePlayers } from '../data/usePlayers';
import { autoLineup, type Lineup } from '../engine/lineup';
import { simulate, type MatchResult } from '../engine/match';
import { LEAGUES } from '../engine/season';
import { useGame } from '../save/GameContext';
import { loc, tr, useT } from '../i18n';

// Anciennes sauvegardes : textes déjà formés (sans gabarit), reconnus par motif pour être traduits.
const LEGACY: [RegExp, string][] = [
  [/^Essai · (.+)$/, 'Essai · {a}'], [/^Transformation · (.+)$/, 'Transformation · {a}'], [/^Pénalité · (.+)$/, 'Pénalité · {a}'], [/^Carton jaune · (.+)$/, 'Carton jaune · {a}'],
  [/^(.+) aplatit\.$/, '{a} aplatit.'], [/^(.+) transforme\.$/, '{a} transforme.'], [/^(.+) réussit la pénalité\.$/, '{a} réussit la pénalité.'], [/^(.+) est sanctionné\.$/, '{a} est sanctionné.'],
];
const legacy = (s: string) => { for (const [re, k] of LEGACY) { const m = re.exec(s); if (m) return tr(k, { a: m[1] }); } return tr(s); };
const evText = (fr: string, k?: string, v?: Record<string, string>) => (k ? tr(k, v) : legacy(fr));

const DEFAULT_CLUB = 'Stade Toulousain';
const COLORS = { try: '#4cc796', conv: '#4cc796', pen: '#74c0fc', card: '#ffa94d' };
type Saved = { result: MatchResult };

export default function Match() {
  const t = useT();
  const players = usePlayers();
  const { game, setGame } = useGame();
  const club = (game.data.clubName as string | undefined) ?? DEFAULT_CLUB;
  const comp = game.data.composition as { club: string; lineup: Lineup; buteur?: string } | undefined;
  const saved = game.data.dernierMatch as Saved | undefined;
  const [opp, setOpp] = useState<string | null>((game.data.adversaire as string | undefined) ?? null);
  const replay = !!(useLocation().state as { replay?: boolean } | null)?.replay;
  const [minute, setMinute] = useState<number>(saved && !replay ? 80 : 0);
  const [playing, setPlaying] = useState(replay && !!saved);
  const [result, setResult] = useState<MatchResult | null>(saved?.result ?? null);

  const clubs = useMemo(() => (players ? [...new Set(players.map((p) => p.club))].filter((c) => LEAGUES.some((l) => l.clubs.includes(c))).sort((a, b) => a.localeCompare(b, loc())) : []), [players]);
  const adversaire = opp && opp !== club ? opp : clubs.find((c) => c !== club && c === 'UBB') ?? clubs.find((c) => c !== club) ?? null;

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setMinute((m) => { if (m >= 80) { setPlaying(false); return 80; } return m + 1; }), 150);
    return () => clearInterval(id);
  }, [playing]);

  if (!players) return <Loader color="rugby" />;

  const lancer = () => {
    if (!adversaire) return;
    const mine = players.filter((p) => p.club === club);
    const theirs = players.filter((p) => p.club === adversaire);
    const lineup = comp && comp.club === club && Object.keys(comp.lineup).length >= 15 ? comp.lineup : autoLineup(mine);
    const r = simulate({ club, lineup, players: mine, buteur: comp?.buteur }, { club: adversaire, lineup: autoLineup(theirs), players: theirs }, Date.now() % 2147483647);
    setResult(r); setMinute(0); setPlaying(true);
    setGame({ ...game, data: { ...game.data, adversaire, dernierMatch: { result: r } } });
  };

  const shown = result ? result.events.filter((e) => e.minute <= minute) : [];
  const cur = shown[shown.length - 1];
  const sh = cur?.home ?? 0, sa = cur?.away ?? 0;
  const done = result && minute >= 80;

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={1} size="h2">{t('Match')}</Title>
          <Text c="dimmed" size="sm">{t('Match de championnat ou amical simulé · moteur V1')}</Text>
        </div>
        <Group align="flex-end">
          <Select label={t('Adversaire')} data={clubs.filter((c) => c !== club)} value={adversaire} onChange={setOpp} searchable allowDeselect={false} w={260} />
          <Button color="rugby" c="#04241a" onClick={lancer}>{result ? t('Rejouer un match') : t('Lancer le match')}</Button>
        </Group>
      </Group>

      {!result && <Card withBorder padding="lg"><Text c="dimmed">{t("Choisissez un adversaire puis lancez le match. Votre équipe est celle de l'écran Composition (ou la meilleure équipe possible si elle est vide).")}</Text></Card>}

      {result && (
        <>
          <Card withBorder padding="lg">
            <Group justify="space-around" wrap="wrap">
              <Text fz={20} fw={700}>{result.home}</Text>
              <Group gap="md" align="center">
                <Text fz={44} fw={700}>{sh} <Text span c="dimmed">-</Text> {sa}</Text>
                <Badge size="lg" color={done ? 'gray' : 'red'} variant="light">{done ? t('TERMINÉ') : t('EN DIRECT · {m}\'', { m: minute })}</Badge>
              </Group>
              <Text fz={20} fw={700}>{result.away}</Text>
            </Group>
          </Card>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
            <Card withBorder padding="lg" style={{ flex: '2 1 420px', minWidth: 0 }}>
              <Group justify="space-between" mb="xs"><Title order={2} size="h4">{t('Temps forts')}</Title>{!done && <Button size="xs" variant="default" onClick={() => { setPlaying(false); setMinute(80); }}>{t('Passer à la fin')}</Button>}</Group>
              {shown.length === 0 && <Text c="dimmed" size="sm">{t("Rien à signaler pour l'instant.")}</Text>}
              {[...shown].reverse().map((e, i) => (
                <Group key={i} wrap="nowrap" gap="md" py={10} align="flex-start" style={{ borderTop: '1px solid #27382f' }}>
                  <Text w={40} fw={700} c="dimmed">{e.minute}'</Text>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: COLORS[e.type], marginTop: 7, flex: '0 0 8px' }} />
                  <div><Text fw={600} size="sm">{evText(e.titre, e.tk, e.v)}</Text><Text size="sm" c="dimmed">{evText(e.detail, e.dk, e.v)}{e.type !== 'card' ? ` (${e.home}-${e.away})` : ''}</Text></div>
                </Group>
              ))}
            </Card>
            <Card withBorder padding="lg" style={{ flex: '1 1 300px', minWidth: 0 }}>
              <Title order={2} size="h4" mb="sm">{t('Statistiques')}</Title>
              <Stack gap="md">
                {result.stats.map((s) => (
                  <div key={s.label}>
                    <Group justify="space-between" mb={4}><Text fw={700} size="sm">{s.home}%</Text><Text size="sm" c="dimmed">{t(s.label)}</Text><Text fw={700} size="sm">{s.away}%</Text></Group>
                    <div style={{ display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ width: `${s.home}%`, background: '#c92a2a' }} /><div style={{ width: `${s.away}%`, background: '#3b5bdb' }} />
                    </div>
                  </div>
                ))}
              </Stack>
              {!done && <Text size="xs" c="dimmed" mt="md">{t("Les statistiques finales s'affichent en fin de match.")}</Text>}
            </Card>
          </div>
        </>
      )}
    </Stack>
  );
}
