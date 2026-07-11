// HUD bar, Focus Spine, judgment word, and status line. Pure presentation:
// all values are pushed in from the game loop.

import { SONG_DURATION_MS, clamp, formatTime, sectionIndexForElapsed } from './config';
import type { JudgmentKey, Theme } from './themes';
import { fillDifficulty } from './themes';

export type StatusKind = 'ready' | 'arming' | 'live' | 'paused' | 'complete' | 'failed';

export interface HudSnapshot {
  score: number;
  combo: number;
  multiplier: number;
  focus: number;
}

function mustGet(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`SplitBeat markup is missing #${id}`);
  return element;
}

function focusState(focus: number): 'normal' | 'caution' | 'danger' {
  if (focus >= 60) return 'normal';
  if (focus >= 25) return 'caution';
  return 'danger';
}

export class Hud {
  private readonly spine = mustGet('focusSpine');
  private readonly spineFill = mustGet('focusSpineFill');
  private readonly statusLine = mustGet('statusLine');
  private readonly sectionChip = mustGet('sectionChip');
  private readonly scoreDigits: HTMLElement[];
  private readonly comboValue = mustGet('comboValue');
  private readonly multiplierChip = mustGet('multiplierChip');
  private readonly focusLabel = mustGet('focusLabel');
  private readonly focusValue = mustGet('focusValue');
  private readonly timeValue = mustGet('timeValue');
  private readonly songProgressFill = mustGet('songProgressFill');
  private readonly judgment = mustGet('judgment');
  private readonly noteCount = mustGet('noteCount');
  readonly pauseButton = mustGet('pauseButton') as HTMLButtonElement;
  readonly soundButton = mustGet('soundButton') as HTMLButtonElement;

  private theme: Theme;
  private statusKind: StatusKind = 'ready';
  private difficultyLabel = 'Normal';

  constructor(theme: Theme) {
    this.theme = theme;
    this.scoreDigits = Array.from(mustGet('scoreDigits').children) as HTMLElement[];
  }

  applyTheme(theme: Theme): void {
    this.theme = theme;
    this.focusLabel.textContent = theme.strings.focusLabel;
    this.spine.setAttribute('aria-label', theme.strings.focusLabel);
    this.renderStatus();
  }

  setStatus(kind: StatusKind, difficultyLabel?: string): void {
    this.statusKind = kind;
    if (difficultyLabel) this.difficultyLabel = difficultyLabel;
    this.renderStatus();
  }

  private renderStatus(): void {
    const status = this.theme.strings.status;
    const template = status[this.statusKind];
    this.statusLine.textContent = fillDifficulty(template, this.difficultyLabel);
  }

  update(snapshot: HudSnapshot, elapsed: number): void {
    const safeElapsed = clamp(elapsed, 0, SONG_DURATION_MS);

    const scoreText = String(Math.floor(snapshot.score)).padStart(7, '0');
    this.scoreDigits.forEach((cell, index) => {
      const digit = scoreText[index] ?? '0';
      if (cell.textContent !== digit) cell.textContent = digit;
    });

    const comboText = String(snapshot.combo);
    if (this.comboValue.textContent !== comboText) this.comboValue.textContent = comboText;
    const multText = `x${snapshot.multiplier}`;
    if (this.multiplierChip.textContent !== multText) {
      this.multiplierChip.textContent = multText;
      this.multiplierChip.dataset.mult = String(snapshot.multiplier);
    }

    const state = focusState(snapshot.focus);
    const focusText = `${Math.round(snapshot.focus)}%`;
    if (this.focusValue.textContent !== focusText) this.focusValue.textContent = focusText;
    this.focusValue.dataset.state = state;
    this.spine.dataset.state = state;
    this.spineFill.style.width = `${snapshot.focus}%`;
    this.spine.setAttribute('aria-valuenow', String(Math.round(snapshot.focus)));

    const timeText = formatTime(SONG_DURATION_MS - safeElapsed);
    if (this.timeValue.textContent !== timeText) this.timeValue.textContent = timeText;
    this.songProgressFill.style.width = `${(safeElapsed / SONG_DURATION_MS) * 100}%`;

    const section = this.theme.strings.sections[sectionIndexForElapsed(safeElapsed)];
    if (this.sectionChip.textContent !== section) this.sectionChip.textContent = section;
  }

  showJudgment(key: JudgmentKey): void {
    this.judgment.textContent = this.theme.strings.judgments[key];
    this.judgment.className = `judgment j-${key}`;
    // Restart the enter animation.
    void this.judgment.offsetWidth;
    this.judgment.classList.add('show');
  }

  hideJudgment(): void {
    this.judgment.classList.remove('show');
  }

  setNoteCount(count: number): void {
    this.noteCount.textContent = `${count} notes`;
  }

  setPauseEnabled(enabled: boolean): void {
    this.pauseButton.disabled = !enabled;
  }

  setSoundEnabled(enabled: boolean): void {
    this.soundButton.setAttribute('aria-pressed', String(!enabled));
    this.soundButton.classList.toggle('is-muted', !enabled);
    this.soundButton.setAttribute('aria-label', enabled ? 'Sound on' : 'Sound off');
  }
}
