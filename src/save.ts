export interface LevelRecord { tries: number; wins: number; best: number; drewAgain: number }
export interface SaveData { levels: Record<string, LevelRecord>; sound: boolean; taught: boolean }

const KEY = 'draw-to-protect-prototype-1';
const empty = (): SaveData => ({ levels: {}, sound: true, taught: false });

/** Browser storage for the prototype. YouTube requires its own save feature, so only this file changes for that release. */
export function load(): SaveData {
  try { return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return empty(); }
}

export function save(data: SaveData): void {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private mode: progress lasts until the page closes */ }
}

export function record(data: SaveData, key: string): LevelRecord {
  return (data.levels[key] ??= { tries: 0, wins: 0, best: 0, drewAgain: 0 });
}
