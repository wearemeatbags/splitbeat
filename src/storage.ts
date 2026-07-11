// localStorage persistence for the three user preferences. Every read
// validates the stored value so a stale or hand-edited entry can never
// break startup.

import { isDifficultyKey, type DifficultyKey } from './config';
import { DEFAULT_THEME, isThemeKey, type ThemeKey } from './themes';

const THEME_KEY = 'splitbeat.theme';
const SOUND_KEY = 'splitbeat.sound';
const DIFFICULTY_KEY = 'splitbeat.difficulty';

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private browsing or full storage: preferences just do not persist.
  }
}

export function loadTheme(): ThemeKey {
  const stored = read(THEME_KEY);
  return stored !== null && isThemeKey(stored) ? stored : DEFAULT_THEME;
}

export function saveTheme(theme: ThemeKey): void {
  write(THEME_KEY, theme);
}

export function loadSoundEnabled(): boolean {
  return read(SOUND_KEY) !== 'off';
}

export function saveSoundEnabled(enabled: boolean): void {
  write(SOUND_KEY, enabled ? 'on' : 'off');
}

export function loadDifficulty(): DifficultyKey {
  const stored = read(DIFFICULTY_KEY);
  return stored !== null && isDifficultyKey(stored) ? stored : 'normal';
}

export function saveDifficulty(difficulty: DifficultyKey): void {
  write(DIFFICULTY_KEY, difficulty);
}
