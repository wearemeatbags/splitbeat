// Main menu: nav rail (Play / How to / Archive / Settings), play panel with
// difficulty picker and start button, how-to cards, and the footer line.
// Settings and Archive panel internals live in their own modules.

import { DIFFICULTIES, DIFFICULTY_KEYS, isDifficultyKey, type DifficultyKey } from '../config';
import type { Theme } from '../themes';

export type MenuPanel = 'play' | 'how' | 'archive' | 'settings';

interface MenuDeps {
  onStart: () => void;
  onDifficulty: (key: DifficultyKey) => void;
  onPanelShown: (panel: MenuPanel) => void;
}

function mustGet(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`SplitBeat markup is missing #${id}`);
  return element;
}

export class MenuScreen {
  private readonly root = mustGet('menuScreen');
  private readonly premise = mustGet('premiseCopy');
  private readonly startButton = mustGet('startButton') as HTMLButtonElement;
  private readonly difficultyDetails = mustGet('difficultyDetails');
  private readonly railButtons: HTMLButtonElement[];
  private readonly panels: Record<MenuPanel, HTMLElement>;
  private readonly difficultyButtons: HTMLButtonElement[];
  private readonly howTitles: HTMLElement[];
  private readonly howBodies: HTMLElement[];
  private activePanel: MenuPanel = 'play';

  constructor(private readonly deps: MenuDeps) {
    this.railButtons = Array.from(
      this.root.querySelectorAll<HTMLButtonElement>('.menu-rail button'),
    );
    this.panels = {
      play: mustGet('panelPlay'),
      how: mustGet('panelHow'),
      archive: mustGet('panelArchive'),
      settings: mustGet('panelSettings'),
    };
    this.difficultyButtons = Array.from(
      this.root.querySelectorAll<HTMLButtonElement>('[data-difficulty]'),
    );
    this.howTitles = [mustGet('howTitle1'), mustGet('howTitle2'), mustGet('howTitle3')];
    this.howBodies = [mustGet('howBody1'), mustGet('howBody2'), mustGet('howBody3')];

    mustGet('buildId').textContent = __BUILD_ID__;

    this.railButtons.forEach((button, index) => {
      button.addEventListener('click', () => {
        this.setPanel(button.dataset.panel as MenuPanel);
      });
      button.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const delta = event.key === 'ArrowDown' ? 1 : -1;
          const next = (index + delta + this.railButtons.length) % this.railButtons.length;
          this.railButtons[next].focus();
        } else if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          this.setPanel(button.dataset.panel as MenuPanel);
        }
      });
    });

    this.difficultyButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const key = button.dataset.difficulty ?? '';
        if (isDifficultyKey(key)) this.deps.onDifficulty(key);
      });
    });

    this.startButton.addEventListener('click', () => this.deps.onStart());
  }

  setPanel(panel: MenuPanel): void {
    this.activePanel = panel;
    (Object.keys(this.panels) as MenuPanel[]).forEach((key) => {
      this.panels[key].hidden = key !== panel;
    });
    this.railButtons.forEach((button) => {
      const selected = button.dataset.panel === panel;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    this.deps.onPanelShown(panel);
  }

  isPlayPanelActive(): boolean {
    return this.activePanel === 'play' && !this.root.hidden;
  }

  setDifficulty(key: DifficultyKey): void {
    this.difficultyButtons.forEach((button) => {
      const selected = button.dataset.difficulty === key;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    this.difficultyDetails.textContent = DIFFICULTIES[key].description;
  }

  applyTheme(theme: Theme): void {
    this.premise.textContent = theme.premise;
    this.startButton.textContent = theme.strings.startButton;
    theme.strings.howTo.forEach((card, index) => {
      this.howTitles[index].textContent = card.title;
      this.howBodies[index].textContent = card.body;
    });
  }

  show(): void {
    this.root.hidden = false;
    this.setPanel('play');
    window.setTimeout(() => this.startButton.focus(), 0);
  }

  hide(): void {
    this.root.hidden = true;
  }

  isVisible(): boolean {
    return !this.root.hidden;
  }
}

export { DIFFICULTY_KEYS };
