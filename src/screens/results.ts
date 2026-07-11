// Results / game over overlay: kicker, 7-digit score in fixed cells, grade
// letter, flavor copy with the accuracy percentages the mechanics contract
// requires, six stat tiles, and the action row.

import type { Theme } from '../themes';

export interface ResultData {
  complete: boolean;
  score: number;
  grade: string;
  bestCombo: number;
  hits: number;
  misses: number;
  triviaCorrect: number;
  triviaWrong: number;
  dualBonuses: number;
  rhythmAccuracy: number;
  triviaAccuracy: number;
}

interface ResultsDeps {
  onPlayAgain: () => void;
  onChangeDifficulty: () => void;
  onMenu: () => void;
}

function mustGet(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`SplitBeat markup is missing #${id}`);
  return element;
}

export class ResultsScreen {
  private readonly root = mustGet('resultsScreen');
  private readonly kicker = mustGet('resultKicker');
  private readonly scoreDigits: HTMLElement[];
  private readonly grade = mustGet('resultGrade');
  private readonly flavor = mustGet('resultFlavor');
  private readonly statLabels: HTMLElement[];
  private readonly statValues: HTMLElement[];
  private readonly playAgainButton = mustGet('playAgainButton') as HTMLButtonElement;

  constructor(deps: ResultsDeps) {
    this.scoreDigits = Array.from(mustGet('resultScoreDigits').children) as HTMLElement[];
    this.statLabels = [1, 2, 3, 4, 5, 6].map((n) => mustGet(`statLabel${n}`));
    this.statValues = [1, 2, 3, 4, 5, 6].map((n) => mustGet(`statValue${n}`));
    this.playAgainButton.addEventListener('click', deps.onPlayAgain);
    mustGet('changeDifficultyButton').addEventListener('click', deps.onChangeDifficulty);
    mustGet('resultsMenuButton').addEventListener('click', deps.onMenu);
  }

  applyTheme(theme: Theme): void {
    theme.strings.statLabels.forEach((label, index) => {
      this.statLabels[index].textContent = label;
    });
  }

  show(data: ResultData, theme: Theme): void {
    const strings = theme.strings.results;
    this.kicker.textContent = data.complete ? strings.kickerWin : strings.kickerLose;
    this.kicker.classList.toggle('is-win', data.complete);
    this.kicker.classList.toggle('is-lose', !data.complete);

    const scoreText = String(Math.floor(data.score)).padStart(7, '0');
    this.scoreDigits.forEach((cell, index) => {
      cell.textContent = scoreText[index] ?? '0';
    });

    this.grade.textContent = data.grade;
    this.grade.dataset.grade = data.grade;
    // Restart the themed enter animation.
    this.grade.classList.remove('animate');
    void this.grade.offsetWidth;
    this.grade.classList.add('animate');

    const flavorLine = data.complete ? strings.flavorWin : strings.flavorLose;
    this.flavor.textContent = `${flavorLine} Rhythm accuracy ${data.rhythmAccuracy}%. Trivia accuracy ${data.triviaAccuracy}%.`;

    const values = [
      data.bestCombo,
      data.hits,
      data.misses,
      data.triviaCorrect,
      data.triviaWrong,
      data.dualBonuses,
    ];
    values.forEach((value, index) => {
      this.statValues[index].textContent = String(value);
    });

    this.applyTheme(theme);
    this.root.hidden = false;
    this.playAgainButton.focus();
  }

  hide(): void {
    this.root.hidden = true;
  }

  isVisible(): boolean {
    return !this.root.hidden;
  }
}
