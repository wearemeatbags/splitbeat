// Pause overlay: themed title and copy, Resume / Restart round / Main menu.

import type { Theme } from '../themes';

interface PauseDeps {
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
}

function mustGet(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`SplitBeat markup is missing #${id}`);
  return element;
}

export class PauseScreen {
  private readonly root = mustGet('pauseScreen');
  private readonly title = mustGet('pauseTitle');
  private readonly copy = mustGet('pauseCopy');
  private readonly resumeButton = mustGet('resumeButton') as HTMLButtonElement;

  constructor(deps: PauseDeps) {
    this.resumeButton.addEventListener('click', deps.onResume);
    mustGet('pauseRestartButton').addEventListener('click', deps.onRestart);
    mustGet('pauseMenuButton').addEventListener('click', deps.onMenu);
  }

  applyTheme(theme: Theme): void {
    this.title.textContent = theme.strings.pauseTitle;
    this.copy.textContent = theme.strings.pauseCopy;
  }

  show(): void {
    this.root.hidden = false;
    this.resumeButton.focus();
  }

  hide(): void {
    this.root.hidden = true;
  }
}
