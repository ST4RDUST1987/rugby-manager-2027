import { Badge, Button, Card, Group, Loader, Select, Stack, Text, TextInput, Title } from '@mantine/core';
import { useMemo, useRef, useState } from 'react';
import { Kpi } from '../components/Kpi';
import { type Player } from '../data/types';
import { usePlayers } from '../data/usePlayers';
import { generalColor, note } from '../format';
import { useDispo } from '../season/useDispo';
import { autoLineup, fits, SLOT_POSTES, type Lineup } from '../engine/lineup';
import { useGame } from '../save/GameContext';
import { SimpleGrid } from '@mantine/core';
import { useT } from '../i18n';

const DEFAULT_CLUB = 'Stade Toulousain';
const SLOT_LABEL: Record<number, string> = {
  1: 'Pilier gauche', 2: 'Talonneur', 3: 'Pilier droit', 4: '2e ligne', 5: '2e ligne', 6: '3e ligne aile', 7: '3e ligne aile', 8: '3e ligne centre',
  9: 'Demi de mêlée', 10: 'Ouvreur', 11: 'Ailier', 12: 'Centre', 13: 'Centre', 14: 'Ailier', 15: 'Arrière',
  16: 'Talonneur', 17: 'Pilier', 18: 'Pilier', 19: '2e ligne', 20: '3e ligne', 21: 'Joker', 22: 'Centre / ouvreur', 23: 'Trois-quarts',
};
const GROUP: Record<string, string> = {
  Pilier: '#ef6a62', Talonneur: '#ef6a62', '2ème ligne': '#a98bea', '3ème ligne': '#5aa8ee',
  'Demi de mêlée': '#e0a100', Ouverture: '#e0a100', Centre: '#35b8aa', Ailier: '#e47aab', Arrière: '#e47aab',
};
const XY: Record<number, [number, number]> = {
  1: [28, 9], 2: [50, 9], 3: [72, 9], 4: [39, 21], 5: [61, 21], 6: [20, 32], 8: [50, 34], 7: [80, 32],
  9: [34, 47], 10: [58, 53], 12: [42, 66], 13: [67, 70], 11: [12, 85], 15: [48, 90], 14: [86, 85],
};
const slotColor = (n: number) => GROUP[SLOT_POSTES[n][0]];

export default function Composition() {
  const t = useT();
  const dispo = useDispo();
  const players = usePlayers();
  const { game, setGame } = useGame();
  const club = (game.data.clubName as string | undefined) ?? DEFAULT_CLUB;
  const store = (game.data.composition as { club: string; lineup: Lineup; capitaine?: string; buteur?: string } | undefined);
  const [sel, setSel] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const drag = useRef<number | null>(null);

  const squad = useMemo(() => (players ? players.filter((p) => p.club === club) : []), [players, club]);
  const byId = useMemo(() => new Map(squad.map((p) => [p.id, p])), [squad]);
  // Les joueurs partis à la retraite disparaissent de la composition.
  const lineup: Lineup = store && store.club === club ? Object.fromEntries(Object.entries(store.lineup).filter(([, id]) => byId.has(id))) : {};

  if (!players) return <Loader color="rugby" />;

  const save = (l: Lineup, extra: { capitaine?: string; buteur?: string } = {}) =>
    setGame({ ...game, data: { ...game.data, composition: { club, lineup: l, capitaine: store?.capitaine, buteur: store?.buteur, ...extra } } });

  const slotOf = (pid: number) => Object.keys(lineup).map(Number).find((k) => lineup[k] === pid);
  const place = (pid: number, target: number | null) => {
    const l = { ...lineup };
    const from = slotOf(pid);
    if (target === null) { if (from) delete l[from]; }
    else {
      const other = l[target];
      if (from) delete l[from];
      l[target] = pid;
      if (other && other !== pid && from) l[from] = other;
    }
    drag.current = null; setSel(null); save(l);
  };

  const auto = () => { setSel(null); save(autoLineup(squad.filter((p) => !dispo.abs(p)))); };

  const inTeam = Object.values(lineup).map((id) => byId.get(id)).filter((p): p is Player => !!p);
  const nOff = Object.keys(lineup).filter((n) => { const p = byId.get(lineup[+n]); return p && !fits(p, +n); }).length;
  const hasJiff = squad.some((p) => p.jiff !== null);
  const nJiff = inTeam.filter((p) => p.jiff).length;
  const startersAvg = inTeam.length ? inTeam.reduce((s, p) => s + p.general, 0) / inTeam.length : 0;
  const options = inTeam.map((p) => ({ value: p.nom, label: p.nom }));
  const capitaine = store?.capitaine ?? [...inTeam].sort((a, b) => (b.caps['Leadership'] ?? 0) - (a.caps['Leadership'] ?? 0))[0]?.nom ?? null;
  const buteur = store?.buteur ?? [...inTeam].sort((a, b) => (b.caps['Transformation'] ?? 0) - (a.caps['Transformation'] ?? 0))[0]?.nom ?? null;

  const q = search.trim().toLowerCase();
  const roster = [...squad].filter((p) => !q || p.nom.toLowerCase().includes(q)).sort((a, b) => b.general - a.general);

  const Slot = ({ n, field }: { n: number; field: boolean }) => {
    const p = lineup[n] ? byId.get(lineup[n]) : undefined;
    const col = slotColor(n);
    const off = p && !fits(p, n);
    const absent = p ? dispo.abs(p) : null;
    const pos: React.CSSProperties = field
      ? { position: 'absolute', width: '19%', left: `${XY[n][0]}%`, top: `${XY[n][1]}%`, transform: 'translate(-50%,-50%)' }
      : { flex: 1 };
    const label = p ? p.nom.split(' ').slice(-1)[0] + (field && p.nom === capitaine ? ' (C)' : '') + (field && p.nom === buteur ? ' (B)' : '') : t('Libre');
    return (
      <button
        type="button"
        draggable={!!p}
        onDragStart={() => { drag.current = p?.id ?? null; }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); if (drag.current) place(drag.current, n); }}
        onClick={() => { if (sel && sel !== p?.id) place(sel, n); else setSel(p?.id ?? null); }}
        aria-label={t('Place {n}, {nom}', { n, nom: p ? p.nom : t('libre') })}
        style={{
          ...pos, boxSizing: 'border-box', cursor: p ? 'grab' : 'pointer', font: 'inherit', border: `2px ${p ? 'solid' : 'dashed'} ${col}`,
          borderRadius: 6, background: '#fff', color: '#12202f', display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', textAlign: 'center', padding: '4px 2px', minHeight: 62, fontSize: 12, lineHeight: 1.2, minWidth: 0,
          outline: p && sel === p.id ? '3px solid #e0a100' : 'none',
        }}
      >
        <span style={{ background: col, color: '#0b1410', fontWeight: 700, fontSize: 12, borderRadius: 10, padding: '0 8px', marginBottom: 2 }}>{n}</span>
        <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{label}</span>
        <small style={{ fontSize: 11, color: off || absent ? '#a8480b' : '#3d4a57', fontWeight: 600 }}>{!p ? t(SLOT_LABEL[n]) : absent ? t('Indisponible') : off ? t('Hors poste') : t('Niveau {n}', { n: note(p.general) })}</small>
      </button>
    );
  };

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={1} size="h2">{t('Composition')}</Title>
          <Text c="dimmed" size="sm">{t('{club} · feuille de match de 23 joueurs', { club })}</Text>
        </div>
        <Group>
          <Button variant="default" onClick={auto}>{t('Composer automatiquement')}</Button>
          <Button variant="default" onClick={() => { setSel(null); save({}); }}>{t('Vider')}</Button>
        </Group>
      </Group>

      <SimpleGrid cols={{ base: 2, md: 4 }}>
        <Kpi label={t('Feuille de match')} value={`${inTeam.length} / 23`} />
        <Kpi label={t('Niveau moyen')} value={inTeam.length ? note(startersAvg) : '–'} />
        <Kpi label={t('JIFF')} value={hasJiff ? String(nJiff) : '–'} sub={hasJiff ? t('Objectif de la feuille : 16 sur 23') : t('Règle propre à la France')} />
        <Kpi label={t('Hors poste')} value={String(nOff)} />
      </SimpleGrid>

      <Group align="flex-end">
        <Select label={t('Capitaine')} data={options} value={capitaine} onChange={(v) => v && save(lineup, { capitaine: v })} w={240} allowDeselect={false} />
        <Select label={t('Buteur')} data={options} value={buteur} onChange={(v) => v && save(lineup, { buteur: v })} w={240} allowDeselect={false} />
      </Group>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <Card withBorder padding="md" style={{ flex: '1.35 1 520px', minWidth: 0 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ position: 'relative', flex: 1, minWidth: 0, height: 640, border: '2px solid #ffffffb0', background: 'repeating-linear-gradient(#235c39 0 80px,#1f5233 80px 160px)' }}>
              <div style={{ position: 'absolute', left: 0, right: 0, top: '15%', borderTop: '2px dashed #ffffffb0' }} />
              <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', borderTop: '2px solid #ffffffb0' }} />
              <div style={{ position: 'absolute', left: 0, right: 0, top: '78%', borderTop: '2px dashed #ffffffb0' }} />
              {Array.from({ length: 15 }, (_, i) => <Slot key={i + 1} n={i + 1} field />)}
            </div>
            <div aria-label={t('Remplaçants')} style={{ width: 96, display: 'flex', flexDirection: 'column', gap: 6, height: 640 }}>
              {Array.from({ length: 8 }, (_, i) => <Slot key={i + 16} n={i + 16} field={false} />)}
            </div>
          </div>
          <Text size="sm" c="dimmed" mt="sm">{t('Glissez un joueur sur une place (ou cliquez le joueur puis la place). Pour le retirer, déposez-le dans la liste de droite. Le n° 21 peut être un avant ou un demi.')}</Text>
        </Card>

        <Card withBorder padding="md" style={{ flex: '1 1 320px', minWidth: 0 }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (drag.current) place(drag.current, null); }}>
          <Group justify="space-between" mb="xs"><Title order={2} size="h4">{t('Effectif')}</Title><Text size="sm" c="dimmed">{t('{n} joueurs', { n: squad.length })}</Text></Group>
          <TextInput placeholder={t('Rechercher un joueur')} value={search} onChange={(e) => setSearch(e.currentTarget.value)} mb="xs" aria-label={t('Rechercher un joueur')} />
          <div style={{ maxHeight: 580, overflowY: 'auto' }}>
            {roster.map((p) => {
              const n = slotOf(p.id);
              return (
                <button key={p.id} type="button" draggable onDragStart={() => { drag.current = p.id; }} onClick={() => setSel(sel === p.id ? null : p.id)}
                  style={{ display: 'flex', width: '100%', gap: 10, alignItems: 'center', textAlign: 'left', font: 'inherit', color: '#e3ede7', cursor: 'grab', padding: '8px 4px', background: sel === p.id ? '#1d3a2f' : 'transparent', border: 0, borderTop: '1px solid #27382f', opacity: n ? 0.55 : 1 }}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontWeight: 600, fontSize: 14 }}>
                      <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: GROUP[p.poste], marginRight: 6 }} />{p.nom}
                    </span>
                    <span style={{ display: 'block', fontSize: 12, color: '#92a69b' }}>{t(p.poste)}{p.jiff !== null ? ` · ${p.jiff ? t('JIFF') : t('Non-JIFF')}` : ''}{n ? ` · ${t('n° {n}', { n })}` : ''}</span>
                  </span>
                  <Badge variant="light" color={generalColor(p.general)} radius="sm" w={52}>{note(p.general)}</Badge>
                </button>
              );
            })}
          </div>
        </Card>
      </div>
    </Stack>
  );
}
