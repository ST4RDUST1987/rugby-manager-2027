import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { emptyGame, exportToFile, getLastBackup, loadSlot, markBackup, saveSlot, type GameState } from './storage';

interface GameContextValue {
  game: GameState;
  setGame: (g: GameState) => void;
  lastBackup: string | null;
  downloadBackup: () => void;
}

const Ctx = createContext<GameContextValue | null>(null);
const AUTOSAVE_SLOT = 0; // l'emplacement 0 est la sauvegarde automatique

export function GameProvider({ children }: { children: ReactNode }) {
  const [game, setGame] = useState<GameState>(() => loadSlot(AUTOSAVE_SLOT) ?? emptyGame());
  const [lastBackup, setLastBackup] = useState<string | null>(getLastBackup());

  // Sauvegarde automatique à chaque changement de l'état du jeu.
  useEffect(() => { saveSlot(AUTOSAVE_SLOT, game); }, [game]);

  const downloadBackup = useCallback(() => {
    exportToFile(game);
    setLastBackup(markBackup());
  }, [game]);

  const value = useMemo(() => ({ game, setGame, lastBackup, downloadBackup }), [game, lastBackup, downloadBackup]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGame(): GameContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useGame doit être utilisé dans GameProvider');
  return v;
}
