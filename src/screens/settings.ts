// Settings panel: the channel dial (theme picker, each card rendered in its
// own theme's tokens via a scoped data-theme attribute) and the sound switch.

import type { Theme, ThemeKey } from '../themes';
import { isThemeKey } from '../themes';

interface SettingsDeps {
  onTheme: (key: ThemeKey) => void;
  onSound: (enabled: boolean) => void;
}

function mustGet(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`SplitBeat markup is missing #${id}`);
  return element;
}

export class SettingsPanel {
  private readonly heading = mustGet('settingsHeading');
  private readonly cards: HTMLButtonElement[];
  private readonly soundSwitch = mustGet('soundSwitch') as HTMLButtonElement;
  private readonly soundState = mustGet('soundState');
  private soundEnabled = true;

  constructor(private readonly deps: SettingsDeps) {
    this.cards = Array.from(document.querySelectorAll<HTMLButtonElement>('.channel-card'));
    this.cards.forEach((card) => {
      card.addEventListener('click', () => {
        const key = card.dataset.themeKey ?? '';
        if (isThemeKey(key)) this.deps.onTheme(key);
      });
    });
    this.soundSwitch.addEventListener('click', () => {
      this.deps.onSound(!this.soundEnabled);
    });
  }

  applyTheme(theme: Theme): void {
    this.heading.textContent = theme.strings.settingsHeading;
    this.cards.forEach((card) => {
      const selected = card.dataset.themeKey === theme.key;
      card.classList.toggle('is-selected', selected);
      card.setAttribute('aria-checked', String(selected));
    });
  }

  setSound(enabled: boolean): void {
    this.soundEnabled = enabled;
    this.soundSwitch.setAttribute('aria-checked', String(enabled));
    this.soundSwitch.classList.toggle('is-on', enabled);
    this.soundState.textContent = enabled ? 'On' : 'Off';
  }
}
