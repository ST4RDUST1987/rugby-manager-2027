import { Badge, Button, Card, Group, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import systemes from '../data/systemes.json';
import { useGame } from '../save/GameContext';
import { useT } from '../i18n';

type Systeme = { nom: string; desc: string; pour: string[]; contre: string[] };
const SYSTEMES = systemes as Systeme[];
const RECOMMANDE = '1-3-3-1';

// Dessine la répartition des avants : un groupe par chiffre du système (ex. 1-3-3-1).
function Schema({ nom }: { nom: string }) {
  const t = useT();
  const groupes = nom.split('-').map(Number);
  const n = groupes.length;
  return (
    <svg viewBox="0 0 320 220" role="img" aria-label={t('Répartition des avants en {nom}', { nom })} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6 }}>
      <rect width="320" height="220" fill="#235c39" />
      <g stroke="#ffffff80" fill="none"><rect x="6" y="6" width="308" height="208" /><path d="M6 60H314M6 160H314" strokeDasharray="6 5" /></g>
      {groupes.map((k, i) => {
        const cx = (320 * (i + 0.5)) / n;
        const dots: [number, number][] =
          k === 1 ? [[0, 0]] : k === 2 ? [[-6, 0], [6, 0]] : k === 3 ? [[-6, -7], [7, -7], [-6, 6]] : [[-6, -7], [6, -7], [-6, 6], [6, 6]];
        return (
          <g key={i}>
            <ellipse cx={cx} cy={100} rx={k === 1 ? 12 : k === 2 ? 20 : 24} ry={k >= 3 ? 22 : k === 2 ? 13 : 13} fill="none" stroke="#ffd94a" />
            {dots.map(([dx, dy], j) => <circle key={j} cx={cx + dx} cy={100 + dy} r={5.5} fill="#fff" />)}
            <text x={cx} y={140} textAnchor="middle" fill="#fff" fontSize={14} fontWeight={700}>{k}</text>
          </g>
        );
      })}
      <circle cx={160} cy={185} r={5.5} fill="#12202f" />
      <path d="M160 180V150" stroke="#ffd94a" strokeWidth={3} />
      <text x={12} y={24} fill="#fff" fontSize={11}>{t("Sens de l'attaque : vers le haut")}</text>
    </svg>
  );
}

export default function Tactique() {
  const t = useT();
  const { game, setGame } = useGame();
  const club = (game.data.clubName as string | undefined) ?? 'Stade Toulousain';
  const choisi = ((game.data.tactique as { systeme?: string } | undefined)?.systeme) ?? RECOMMANDE;
  const choisir = (nom: string) => setGame({ ...game, data: { ...game.data, tactique: { ...(game.data.tactique as object | undefined), systeme: nom } } });

  return (
    <Stack gap="md">
      <div>
        <Title order={1} size="h2">{t('Tactique')}</Title>
        <Text c="dimmed" size="sm">{t('{club} · consignes de base pour tous les matchs', { club })}</Text>
      </div>
      <Group gap="xs">
        <Badge size="lg" variant="filled" color="rugby" c="#04241a">{t('Système de jeu')}</Badge>
        {['Mobilité des blocs', 'Animation offensive', 'Défense'].map((x) => <Badge key={x} size="lg" variant="outline" color="gray" title={t('Bientôt disponible')}>{t(x)} · {t('bientôt')}</Badge>)}
      </Group>
      <SimpleGrid cols={{ base: 1, sm: 2, xl: 3 }}>
        {SYSTEMES.map((s) => {
          const on = s.nom === choisi;
          return (
            <Card key={s.nom} withBorder padding="lg" style={{ outline: on ? '3px solid #4cc796' : 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <Schema nom={s.nom} />
              <Group gap="xs"><Title order={3} size="h4">{s.nom}</Title>{s.nom === RECOMMANDE && <Badge variant="light" color="rugby">{t('conseillé')}</Badge>}</Group>
              <Text size="sm" c="dimmed">{t(s.desc)}</Text>
              <Group align="flex-start" grow wrap="nowrap" gap="md">
                <div><Text fw={700} size="sm" c="#6fd694">{t('Avantages')}</Text><ul style={{ margin: 0, paddingLeft: 16, color: '#6fd694', fontSize: 13 }}>{s.pour.map((x) => <li key={x}>{t(x)}</li>)}</ul></div>
                <div><Text fw={700} size="sm" c="#ffab6e">{t('Inconvénients')}</Text><ul style={{ margin: 0, paddingLeft: 16, color: '#ffab6e', fontSize: 13 }}>{s.contre.map((x) => <li key={x}>{t(x)}</li>)}</ul></div>
              </Group>
              <Button mt="auto" variant={on ? 'filled' : 'default'} color="rugby" c={on ? '#04241a' : undefined} onClick={() => choisir(s.nom)}>{on ? t('✓ Sélectionné') : t('Choisir')}</Button>
            </Card>
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}
