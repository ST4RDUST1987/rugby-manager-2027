import { Button, Card, Modal, Stack, Text } from '@mantine/core';
import { budgetBase } from '../engine/finances';
import type { Message } from '../engine/inbox';
import { defaultVision, type Limogeage as L } from '../engine/vision';
import { meur } from '../format';
import { useT } from '../i18n';
import { useGame } from '../save/GameContext';

// Fenêtre affichée après un limogeage : le joueur choisit un nouveau club parmi les propositions.
export function Limogeage() {
  const t = useT();
  const { game, setGame } = useGame();
  const lim = game.data.limogeage as L | undefined;
  if (!lim) return null;
  const choisir = (club: string) => {
    const msgs = (game.data.messages as Message[] | undefined) ?? [];
    const carriere = [...((game.data.carriere as unknown[] | undefined) ?? []), { club: lim.club, an: lim.an, fin: 'limogé' }];
    const accueil: Message = { id: `nouveau-club-${lim.an}-${club}`, cat: 'club', de: 'Président', d: new Date().toISOString(), lu: false, titre: 'Bienvenue à {club}', corps: 'Le conseil de {club} vous confie la direction sportive du club. Il attend de vous un redressement rapide.', v: { club } };
    setGame({ ...game, data: { ...game.data, clubName: club, vision: { ...defaultVision(club), president: 50, supporters: 50, vestiaire: 50 }, ultimatum: undefined, limogeage: undefined, carriere, messages: [accueil, ...msgs] } });
  };
  return (
    <Modal opened onClose={() => undefined} withCloseButton={false} closeOnClickOutside={false} closeOnEscape={false} centered size="lg" title={t('Vous êtes limogé !')}>
      <Stack>
        <Text size="sm">{lim.raison === 'ultimatum' ? t('Vous n\'avez pas atteint les résultats exigés par l\'ultimatum du président : {club} met fin à votre contrat.', { club: lim.club }) : t('Après une saison décevante, {club} met fin à votre contrat.', { club: lim.club })}</Text>
        <Text size="sm" c="dimmed">{t('Trois clubs vous proposent un poste. Choisissez votre prochaine aventure.')}</Text>
        {lim.offres.map((c) => (
          <Card key={c} withBorder padding="sm">
            <Stack gap={6}>
              <Text fw={600}>{c}</Text>
              <Text size="xs" c="dimmed">{t('Budget annuel : {m}', { m: meur(budgetBase(c)) })}</Text>
              <Button size="xs" onClick={() => choisir(c)}>{t('Rejoindre ce club')}</Button>
            </Stack>
          </Card>
        ))}
      </Stack>
    </Modal>
  );
}
