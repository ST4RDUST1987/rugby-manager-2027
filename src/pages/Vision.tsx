import { Alert, Anchor, Badge, Card, Group, Progress, Stack, Text, Title } from '@mantine/core';
import { Link } from 'react-router-dom';
import { defaultVision, JAUGES, jaugeColor, objectifSaison, palier, PALIERS, posteMenace, type Jauge, type Vision as V } from '../engine/vision';
import { useT } from '../i18n';
import { useGame } from '../save/GameContext';
import { useObjectifs } from '../season/useObjectifs';
import { useSeason } from '../season/useSeason';

const TITRES: Record<Jauge, string> = { president: 'Confiance du président', supporters: 'Humeur des supporters', vestiaire: 'Ambiance du vestiaire' };
const TEXTES: Record<Jauge, string[]> = {
  president: [
    'Le président envisage de vous remplacer. Il faut réagir vite.',
    "Le président doute de vous et attend des résultats rapidement.",
    'Le président reste patient, sans enthousiasme particulier.',
    'Le président est satisfait du travail accompli.',
    'Le président vous soutient pleinement et vous fait entièrement confiance.',
  ],
  supporters: [
    'Les tribunes sont en colère et le stade se vide.',
    'Les supporters sont déçus et le font savoir.',
    "Les supporters attendent de voir : l'ambiance est mitigée.",
    "Les supporters sont contents et le stade répond présent.",
    'Les supporters sont en fusion : le stade est un chaudron.',
  ],
  vestiaire: [
    'Le vestiaire est divisé et les joueurs ne vous écoutent plus.',
    'Des tensions apparaissent dans le groupe.',
    "L'ambiance est correcte, sans plus.",
    'Le groupe est soudé et travaille dans la bonne humeur.',
    'Le vestiaire est en osmose : tous tirent dans le même sens.',
  ],
};
const FACTEURS: Record<Jauge, string> = {
  president: 'Résultats par rapport à l\'objectif du conseil, bilan de fin de saison, finances saines.',
  supporters: 'Victoires et défaites, spectacle proposé, résultats à domicile, décisions sur les joueurs emblématiques.',
  vestiaire: 'Résultats, décisions prises dans la boîte de réception, temps de jeu, transferts et prolongations.',
};

export default function Vision() {
  const t = useT();
  const { club, league } = useSeason();
  const { game } = useGame();
  const saved = game.data.vision as V | undefined;
  const vision = saved && saved.club === club ? saved : defaultVision(club);
  const obj = league ? objectifSaison(club, league) : null;
  const objs = useObjectifs();

  return (
    <Stack gap="md">
      <div>
        <Title order={1} size="h2">{t('Vision du Club')}</Title>
        <Text c="dimmed" size="sm">{club} · {t('Confiance du président et jauges.')}</Text>
      </div>

      {posteMenace(vision) && <Alert color="red" variant="filled" title={t('Votre poste est menacé')}>{t('La confiance du président est au plus bas : sans redressement rapide, vous risquez d\'être limogé.')}</Alert>}

      {objs?.ultimatum?.statut === 'actif' && <Alert color="orange" variant="filled" title={t('Ultimatum du président')}>{t('Prenez au moins {p} points au classement avant la journée {j} (objectif : {cible} points, vous en avez {pts}). Sinon, vous serez limogé.', { p: objs.ultimatum.ptsCible - objs.ultimatum.ptsDepart, j: objs.ultimatum.jusqua, cible: objs.ultimatum.ptsCible, pts: objs.pts })}</Alert>}

      {JAUGES.map((j) => {
        const v = vision[j], p = palier(v);
        return (
          <Card key={j} withBorder padding="lg">
            <Group justify="space-between" mb="xs">
              <Title order={2} size="h4">{t(TITRES[j])}</Title>
              <Badge color={jaugeColor(v)} variant="light">{t(PALIERS[p])} · {v} / 100</Badge>
            </Group>
            <Progress value={v} color={jaugeColor(v)} size="lg" aria-label={t(TITRES[j])} />
            <Text size="sm" mt="xs">{t(TEXTES[j][p])}</Text>
            <Text size="xs" c="dimmed" mt={4}>{t('Ce qui la fait bouger')} : {t(FACTEURS[j])}</Text>
          </Card>
        );
      })}

      <Card withBorder padding="lg">
        <Title order={2} size="h4" mb="xs">{t('Objectif du conseil')}</Title>
        {obj ? <Text>{t(obj.libelle, obj.vars)}</Text> : <Text c="dimmed">—</Text>}
        <Text size="sm" c="dimmed" mt="xs">{t("Les jauges évoluent avec vos résultats, vos décisions dans la boîte de réception et les objectifs de fin de saison.")}</Text>
        <Text size="sm" mt="xs"><Anchor component={Link} to="/club" c="rugby">{t('Voir les infos du club')}</Anchor></Text>
      </Card>
      {objs && (
        <Card withBorder padding="lg">
          <Title order={2} size="h4" mb="xs">{t('Objectifs secondaires')}</Title>
          <Stack gap="xs">
            {objs.secondaires.map((o) => (
              <Group key={o.id} justify="space-between" wrap="nowrap" align="flex-start">
                <div><Text size="sm" fw={600}>{t(o.libelle, o.vars)}</Text><Text size="xs" c="dimmed">{t(o.progres, o.pv)}</Text></div>
                <Badge color={o.etat === 'atteint' ? 'rugby' : o.etat === 'manque' ? 'red' : 'gray'} variant="light">{t(o.etat === 'atteint' ? 'Atteint' : o.etat === 'manque' ? 'Manqué' : 'En cours')}</Badge>
              </Group>
            ))}
          </Stack>
        </Card>
      )}
    </Stack>
  );
}
