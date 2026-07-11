// Trivia flow: shuffle, recycle, deadlines, resolution, urgency. Timing and
// scoring consequences are frozen by the mechanics contract; the game layer
// applies score and focus through the callbacks.

import questionsData from './data/questions.json';
import { QUESTION_FEEDBACK_MS, URGENCY_MS, clamp, type Difficulty } from './config';
import type { Theme } from './themes';

export interface Question {
  category: string;
  prompt: string;
  answers: string[];
  correct: number;
}

export const QUESTIONS: readonly Question[] = questionsData as Question[];

export type TriviaOutcome = 'correct' | 'wrong' | 'timeout';

interface CurrentQuestion {
  question: Question;
  startedAt: number;
  deadline: number;
  resolved: boolean;
  resolveAt: number;
}

interface TriviaDeps {
  getTheme: () => Theme;
  getConfig: () => Difficulty;
  isPlaying: () => boolean;
  getElapsed: () => number;
  getCombo: () => number;
  onCorrect: (dual: boolean) => void;
  onWrong: () => void;
  onTimeout: () => void;
}

function mustGet(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`SplitBeat markup is missing #${id}`);
  return element;
}

export class TriviaController {
  private readonly deps: TriviaDeps;
  private readonly panel = mustGet('triviaPanel');
  private readonly kicker = mustGet('triviaKicker');
  private readonly questionIndex = mustGet('questionIndex');
  private readonly clock = mustGet('questionClock');
  private readonly timerFill = mustGet('questionTimerFill');
  private readonly copy = mustGet('questionCopy');
  private readonly feedbackLeft = mustGet('feedbackLeft');
  private readonly feedbackRight = mustGet('feedbackRight');
  private readonly feedback = mustGet('triviaFeedback');
  private readonly answerButtons: HTMLButtonElement[];

  private questionOrder: number[] = [];
  private questionCursor = 0;
  private questionsSeen = 0;
  private current: CurrentQuestion | null = null;

  constructor(deps: TriviaDeps) {
    this.deps = deps;
    this.answerButtons = Array.from(
      document.querySelectorAll<HTMLButtonElement>('.answer-button'),
    );
    this.answerButtons.forEach((button, index) => {
      button.addEventListener('click', () => this.handleAnswer(index));
    });
  }

  private answerText(button: HTMLButtonElement): HTMLElement {
    const text = button.querySelector<HTMLElement>('.answer-text');
    if (!text) throw new Error('Answer button is missing its text span.');
    return text;
  }

  private setFeedback(left: string, right: string, tone: '' | 'correct' | 'wrong'): void {
    this.feedback.className = `trivia-feedback${tone ? ` ${tone}` : ''}`;
    this.feedbackLeft.textContent = left;
    this.feedbackRight.textContent = right;
  }

  resetDisplay(): void {
    const strings = this.deps.getTheme().strings;
    this.current = null;
    this.panel.classList.remove('urgent', 'is-correct', 'is-wrong');
    this.kicker.textContent = strings.triviaKicker;
    this.questionIndex.textContent = strings.triviaStandby;
    this.clock.textContent = '--.-';
    this.timerFill.style.width = '100%';
    this.copy.textContent = 'Start a round to load the first question.';
    this.answerButtons.forEach((button) => {
      button.disabled = true;
      button.className = 'answer-button';
      this.answerText(button).textContent = strings.answerPlaceholder;
    });
    this.setFeedback(strings.feedbackIdle.left, strings.feedbackIdle.right, '');
  }

  applyTheme(): void {
    // Themes only change from the menu, when no round is running.
    this.resetDisplay();
  }

  startRun(): void {
    this.questionsSeen = 0;
    this.shuffleOrder();
  }

  private shuffleOrder(): void {
    this.questionOrder = QUESTIONS.map((_, index) => index);
    for (let index = this.questionOrder.length - 1; index > 0; index -= 1) {
      const target = Math.floor(Math.random() * (index + 1));
      [this.questionOrder[index], this.questionOrder[target]] = [
        this.questionOrder[target],
        this.questionOrder[index],
      ];
    }
    this.questionCursor = 0;
  }

  begin(elapsed: number): void {
    if (this.questionCursor >= this.questionOrder.length) this.shuffleOrder();
    const questionIndex = this.questionOrder[this.questionCursor++];
    const question = QUESTIONS[questionIndex];
    const config = this.deps.getConfig();
    const strings = this.deps.getTheme().strings;
    this.questionsSeen += 1;
    this.current = {
      question,
      startedAt: elapsed,
      deadline: elapsed + config.questionMs,
      resolved: false,
      resolveAt: Infinity,
    };

    this.panel.classList.remove('urgent', 'is-correct', 'is-wrong');
    this.questionIndex.textContent = `Question ${String(this.questionsSeen).padStart(2, '0')} / ${question.category}`;
    this.copy.textContent = question.prompt;
    this.clock.textContent = (config.questionMs / 1000).toFixed(1);
    this.timerFill.style.width = '100%';
    this.answerButtons.forEach((button, index) => {
      button.className = 'answer-button';
      button.disabled = !this.deps.isPlaying();
      this.answerText(button).textContent = question.answers[index];
    });
    this.setFeedback(strings.feedbackIdle.left, strings.feedbackIdle.right, '');
  }

  setAnswersEnabled(enabled: boolean): void {
    if (!this.current || this.current.resolved) return;
    this.answerButtons.forEach((button) => {
      button.disabled = !enabled;
    });
  }

  clearUrgent(): void {
    this.panel.classList.remove('urgent');
  }

  private resolve(outcome: TriviaOutcome, selectedIndex: number, elapsed: number): void {
    if (!this.current || this.current.resolved || !this.deps.isPlaying()) return;
    this.current.resolved = true;
    this.current.resolveAt = elapsed + QUESTION_FEEDBACK_MS;
    const { question } = this.current;
    const config = this.deps.getConfig();
    const strings = this.deps.getTheme().strings;

    this.answerButtons.forEach((button, index) => {
      button.disabled = true;
      if (index === question.correct) button.classList.add('correct');
      else if (index === selectedIndex) button.classList.add('wrong');
      else button.classList.add('dimmed');
    });
    this.panel.classList.remove('urgent');

    if (outcome === 'correct') {
      const dual = this.deps.getCombo() > 10;
      this.panel.classList.add('is-correct');
      this.setFeedback(strings.feedback.correct, dual ? '+1250' : '+750', 'correct');
      this.deps.onCorrect(dual);
    } else {
      this.panel.classList.add('is-wrong');
      if (outcome === 'timeout') {
        this.setFeedback(strings.feedback.timeout, `-${config.timeoutPenalty} focus`, 'wrong');
        this.deps.onTimeout();
      } else {
        this.setFeedback(strings.feedback.wrong, `-${config.wrongPenalty} focus`, 'wrong');
        this.deps.onWrong();
      }
    }
  }

  update(elapsed: number): void {
    if (!this.current) {
      this.begin(elapsed);
      return;
    }

    if (this.current.resolved) {
      if (elapsed >= this.current.resolveAt) this.begin(elapsed);
      return;
    }

    const remaining = this.current.deadline - elapsed;
    if (remaining <= 0) {
      this.clock.textContent = '0.0';
      this.timerFill.style.width = '0%';
      this.resolve('timeout', -1, elapsed);
      return;
    }

    const config = this.deps.getConfig();
    const ratio = clamp(remaining / config.questionMs, 0, 1);
    this.clock.textContent = (remaining / 1000).toFixed(1);
    this.timerFill.style.width = `${ratio * 100}%`;
    this.panel.classList.toggle('urgent', remaining <= URGENCY_MS);
  }

  private handleAnswer(index: number): void {
    if (!this.deps.isPlaying() || !this.current || this.current.resolved) return;
    const elapsed = this.deps.getElapsed();
    if (elapsed >= this.current.deadline) {
      this.resolve('timeout', -1, elapsed);
      return;
    }
    this.resolve(index === this.current.question.correct ? 'correct' : 'wrong', index, elapsed);
  }
}
