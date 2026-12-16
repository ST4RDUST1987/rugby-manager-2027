// Sauvegarde dans le navigateur (localStorage) + fichier de secours.
// Pour l'instant l'état du jeu est minimal : il sera enrichi écran par écran.
export interface GameState {
  version: 1;
  savedAt: string;
  // Les données de la partie (joueurs, saison, tactique...) viendront ici.
  data: Record<string, unknown>;
}

const SLOTS = 5;
const keyOf = (slot: number) => `rm27-slot-${slot}`;
const BACKUP_KEY = 'rm27-last-backup';

export const emptyGame = (): GameState => ({ version: 1, savedAt: new Date().toISOString(), data: {} });

export function loadSlot(slot: number): GameState | null {
  try {
    const raw = localStorage.getItem(keyOf(slot));
    return raw ? (JSON.parse(raw) as GameState) : null;
  } catch {
    return null;
  }
}

export function saveSlot(slot: number, state: GameState): boolean {
  try {
    localStorage.setItem(keyOf(slot), JSON.stringify({ ...state, savedAt: new Date().toISOString() }));
    return true;
  } catch {
    return false; // stockage plein ou indisponible
  }
}

export const slotCount = SLOTS;

export function getLastBackup(): string | null {
  try { return localStorage.getItem(BACKUP_KEY); } catch { return null; }
}

export function markBackup(): string {
  const now = new Date().toISOString();
  try { localStorage.setItem(BACKUP_KEY, now); } catch { /* ignoré */ }
  return now;
}

export function exportToFile(state: GameState): void {
  const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rugby-manager-secours-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importFromFile(file: File): Promise<GameState> {
  const parsed = JSON.parse(await file.text()) as GameState;
  if (parsed.version !== 1) throw new Error('Fichier de sauvegarde non reconnu.');
  return parsed;
}
