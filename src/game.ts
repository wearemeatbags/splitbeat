// SplitBeat state machine and single-clock loop. The gameplay behavior in
// this file is a faithful port of legacy/splitbeat_prototype.html and is
// frozen by docs/technical/mechanics-contract.md.

import { AudioEngine } from './audio';
import { buildNotes, type Note } from './chart';
import {
  BEAT_MS,
  COUNTDOWN_MS,
  DIFFICULTIES,
  LANES,
  SONG_DURATION_MS,
  STARTING_FOCUS,
  clamp,
  sectionIndexForElapsed,
  type Difficulty,
  type DifficultyKey,
} from './config';
import { Hud } from './hud';
import { ArchivePanel } from './screens/archive';
import { CountdownOverlay } from './screens/countdown';
import { MenuScreen } from './screens/menu';
import { PauseScreen } from './screens/pause';
import { ResultsScreen } from './screens/results';
import { SettingsPanel } from './screens/settings';
import * as storage from './storage';
import { THEMES, type JudgmentKey, type Theme, type ThemeKey } from './themes';
import { Track3D } from './track3d';
import { QUESTIONS, TriviaController } from './trivia';
import { currentBuildId } from './versions';

type GameStatus = 'menu' | 'countdown' | 'playing' | 'paused' | 'gameOver';

export interface GameSnapshot {
  status: GameStatus;
  theme: ThemeKey;
  buildId: string;
  difficulty: DifficultyKey;
  elapsed: number;
  score: number;
  combo: number;
  bestCombo: number;
  hits: number;
  misses: number;
  triviaCorrect: number;
  triviaWrong: number;
  focus: number;
  noteCount: number;
  questionCount: number;
}

function mustGet(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`SplitBeat markup is missing #${id}`);
  return element;
}

export class Game {
  private status: GameStatus = 'menu';
  private theme: Theme;
  private selectedDifficulty: DifficultyKey;
  private config: Difficulty;

  private gameStartTime = 0;
  private lastElapsed = 0;
  private pausedElapsed = 0;
  private lastCountdownNumber: number | null = null;
  private lastBeatIndex = -1;
  private missCursor = 0;
  private activeNotes: Note[] = [];
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  private readonly pressedLanes = [false, false, false, false];
  private readonly laneFlashUntil = [0, 0, 0, 0];
  private readonly laneMissFlash = [false, false, false, false];

  private readonly stats = {
    score: 0,
    combo: 0,
    bestCombo: 0,
    hits: 0,
    misses: 0,
    triviaCorrect: 0,
    triviaWrong: 0,
    triviaTimeouts: 0,
    dualBonuses: 0,
    focus: STARTING_FOCUS,
  };

  private readonly audio = new AudioEngine();
  private readonly track: Track3D;
  private readonly hud: Hud;
  private readonly trivia: TriviaController;
  private readonly menu: MenuScreen;
  private readonly settings: SettingsPanel;
  private readonly archive: ArchivePanel;
  private readonly pause: PauseScreen;
  private readonly results: ResultsScreen;
  private readonly countdown: CountdownOverlay;
  private readonly dualToast = mustGet('dualToast');
  private readonly liveRegion = mustGet('liveRegion');
  private readonly keyCaps: HTMLElement[];
  private themeTransitionTimer = 0;

  constructor() {
    const themeKey = storage.loadTheme();
    this.theme = THEMES[themeKey];
    this.selectedDifficulty = storage.loadDifficulty();
    this.config = DIFFICULTIES[this.selectedDifficulty];

    this.keyCaps = Array.from(document.querySelectorAll<HTMLElement>('.key-cap'));

    this.track = new Track3D(mustGet('webglMount'), () => {
      mustGet('trackError').hidden = false;
    });

    this.hud = new Hud(this.theme);
    this.trivia = new TriviaController({
      getTheme: () => this.theme,
      getConfig: () => this.config,
      isPlaying: () => this.status === 'playing',
      getElapsed: () => performance.now() - this.gameStartTime,
      getCombo: () => this.stats.combo,
      onCorrect: (dual) => this.handleTriviaCorrect(dual),
      onWrong: () => this.handleTriviaWrong(),
      onTimeout: () => this.handleTriviaTimeout(),
    });

    this.menu = new MenuScreen({
      onStart: () => this.startRound(),
      onDifficulty: (key) => this.setDifficulty(key),
      onPanelShown: (panel) => {
        if (panel === 'archive') this.archive.ensureLoaded();
      },
    });
    this.settings = new SettingsPanel({
      onTheme: (key) => this.applyTheme(key),
      onSound: (enabled) => this.setSoundEnabled(enabled),
    });
    this.archive = new ArchivePanel();
    this.pause = new PauseScreen({
      onResume: () => this.resumeGame(),
      onRestart: () => this.startRound(),
      onMenu: () => this.showMainMenu(),
    });
    this.results = new ResultsScreen({
      onPlayAgain: () => this.startRound(),
      onChangeDifficulty: () => this.showMainMenu(),
      onMenu: () => this.showMainMenu(),
    });
    this.countdown = new CountdownOverlay();

    this.hud.pauseButton.addEventListener('click', () => this.pauseGame());
    this.hud.soundButton.addEventListener('click', () => {
      this.setSoundEnabled(this.audio.isMuted());
    });

    window.addEventListener('keydown', (event) => this.handleKeyDown(event));
    window.addEventListener('keyup', (event) => this.handleKeyUp(event));
    window.addEventListener('blur', () => this.clearPressedLanes());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.status === 'playing') this.pauseGame();
    });

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    motionQuery.addEventListener('change', (event) => {
      this.reducedMotion = event.matches;
    });

    const soundEnabled = storage.loadSoundEnabled();
    this.audio.setMuted(!soundEnabled);
    this.settings.setSound(soundEnabled);
    this.hud.setSoundEnabled(soundEnabled);

    this.track.init(this.theme);
    this.applyTheme(themeKey, true);
    this.setDifficulty(this.selectedDifficulty);
    this.showMainMenu();

    requestAnimationFrame((now) => this.gameLoop(now));
  }

  // ---------------------------------------------------------------- Theme

  applyTheme(key: ThemeKey, initial = false): void {
    this.theme = THEMES[key];
    document.documentElement.dataset.theme = key;
    storage.saveTheme(key);
    this.audio.setTheme(key);
    if (!initial && this.track.ready) this.track.rebuild(this.theme);

    this.hud.applyTheme(this.theme);
    this.trivia.applyTheme();
    this.menu.applyTheme(this.theme);
    this.settings.applyTheme(this.theme);
    this.archive.applyTheme(this.theme);
    this.pause.applyTheme(this.theme);
    this.results.applyTheme(this.theme);
    this.dualToast.textContent = this.theme.strings.dualToast;

    if (!initial && !this.reducedMotion) {
      const root = document.documentElement;
      root.classList.add('theme-transition');
      window.clearTimeout(this.themeTransitionTimer);
      this.themeTransitionTimer = window.setTimeout(() => {
        root.classList.remove('theme-transition');
      }, 320);
    }
  }

  private setSoundEnabled(enabled: boolean): void {
    this.audio.setMuted(!enabled);
    storage.saveSoundEnabled(enabled);
    this.settings.setSound(enabled);
    this.hud.setSoundEnabled(enabled);
  }

  // ------------------------------------------------------------ Mechanics

  private resetStats(): void {
    this.stats.score = 0;
    this.stats.combo = 0;
    this.stats.bestCombo = 0;
    this.stats.hits = 0;
    this.stats.misses = 0;
    this.stats.triviaCorrect = 0;
    this.stats.triviaWrong = 0;
    this.stats.triviaTimeouts = 0;
    this.stats.dualBonuses = 0;
    this.stats.focus = STARTING_FOCUS;
  }

  private currentMultiplier(): number {
    return Math.min(4, 1 + Math.floor(this.stats.combo / 10));
  }

  private updateHud(elapsed = this.lastElapsed): void {
    this.hud.update(
      {
        score: this.stats.score,
        combo: this.stats.combo,
        multiplier: this.currentMultiplier(),
        focus: this.stats.focus,
      },
      elapsed,
    );
  }

  private changeFocus(amount: number): void {
    this.stats.focus = clamp(this.stats.focus + amount, 0, 100);
    this.updateHud();
    if (this.stats.focus <= 0 && this.status === 'playing') this.finishGame('focus');
  }

  private clearPressedLanes(): void {
    this.pressedLanes.fill(false);
    this.keyCaps.forEach((cap) => cap.classList.remove('is-down'));
  }

  private clearTransientEffects(): void {
    this.laneFlashUntil.fill(0);
    this.laneMissFlash.fill(false);
    this.hud.hideJudgment();
    this.dualToast.classList.remove('show');
    this.track.clearTransientEffects();
  }

  setDifficulty(key: DifficultyKey): void {
    if (this.status === 'playing' || this.status === 'countdown') return;
    this.selectedDifficulty = key;
    this.config = DIFFICULTIES[key];
    storage.saveDifficulty(key);
    this.menu.setDifficulty(key);
    this.hud.setNoteCount(buildNotes(key).length);
  }

  private showMainMenu(): void {
    this.clearPressedLanes();
    this.track.clearNotes();
    this.clearTransientEffects();
    this.activeNotes = [];
    this.status = 'menu';
    this.lastElapsed = 0;
    this.pausedElapsed = 0;
    this.resetStats();
    this.trivia.resetDisplay();
    this.updateHud(0);
    this.hud.setPauseEnabled(false);
    this.hud.setStatus('ready');
    this.countdown.hide();
    this.pause.hide();
    this.results.hide();
    this.menu.show();
  }

  private startRound(): void {
    if (this.status === 'countdown' || this.status === 'playing') return;

    this.clearPressedLanes();
    this.track.clearNotes();
    this.clearTransientEffects();
    this.resetStats();
    this.config = DIFFICULTIES[this.selectedDifficulty];
    this.activeNotes = buildNotes(this.selectedDifficulty);
    this.track.attachNotes(this.activeNotes);
    this.missCursor = 0;
    this.lastElapsed = 0;
    this.pausedElapsed = 0;
    this.lastBeatIndex = -1;
    this.lastCountdownNumber = null;
    this.trivia.startRun();
    this.status = 'countdown';
    this.gameStartTime = performance.now() + COUNTDOWN_MS;
    this.trivia.begin(0);
    this.trivia.setAnswersEnabled(false);
    this.menu.hide();
    this.pause.hide();
    this.results.hide();
    this.hud.setPauseEnabled(false);
    this.hud.setStatus('arming', this.config.label);
    this.hud.setNoteCount(this.activeNotes.length);
    this.updateHud(0);
    void this.audio.unlock();
  }

  private updateCountdown(now: number): void {
    const remaining = Math.max(0, this.gameStartTime - now);
    const number = Math.max(1, Math.ceil(remaining / 1000));
    if (number !== this.lastCountdownNumber && remaining > 0) {
      this.lastCountdownNumber = number;
      this.countdown.showNumber(number);
      this.audio.countdown();
    }

    if (remaining <= 0) {
      this.status = 'playing';
      this.lastElapsed = Math.max(0, now - this.gameStartTime);
      this.countdown.showSplitWord(this.theme.strings.splitWord, this.reducedMotion);
      this.hud.setPauseEnabled(true);
      this.hud.setStatus('live', this.config.label);
      this.trivia.setAnswersEnabled(true);
      this.audio.split();
    }
  }

  private judgeLane(lane: number, elapsed: number): void {
    let candidate: Note | null = null;
    let bestError = Infinity;

    for (let index = Math.max(0, this.missCursor - 2); index < this.activeNotes.length; index += 1) {
      const note = this.activeNotes[index];
      if (note.time > elapsed + this.config.hitWindowMs) break;
      if (note.state !== 'pending' || note.lane !== lane) continue;
      const error = Math.abs(note.time - elapsed);
      if (error <= this.config.hitWindowMs && error < bestError) {
        candidate = note;
        bestError = error;
      }
    }

    if (!candidate) return;
    candidate.state = 'hit';
    this.track.hideNote(candidate.id);
    this.stats.hits += 1;
    this.stats.combo += 1;
    this.stats.bestCombo = Math.max(this.stats.bestCombo, this.stats.combo);

    const perfectThreshold = this.config.hitWindowMs * 0.34;
    const greatThreshold = this.config.hitWindowMs * 0.68;
    let judgment: JudgmentKey;
    let baseScore: number;
    let focusGain: number;
    if (bestError <= perfectThreshold) {
      judgment = 'perfect';
      baseScore = 300;
      focusGain = 0.34;
    } else if (bestError <= greatThreshold) {
      judgment = 'great';
      baseScore = 190;
      focusGain = 0.22;
    } else {
      judgment = 'good';
      baseScore = 100;
      focusGain = 0.1;
    }

    this.stats.score += baseScore * this.currentMultiplier();
    this.stats.focus = clamp(this.stats.focus + focusGain, 0, 100);
    this.hud.showJudgment(judgment);
    this.track.clearLaneMiss(lane);
    this.laneMissFlash[lane] = false;
    this.laneFlashUntil[lane] = performance.now() + 150;
    this.track.addBurst(lane, false);
    this.audio.hit(lane, judgment);
    this.updateHud(elapsed);
  }

  private registerMiss(note: Note): void {
    note.state = 'missed';
    this.track.hideNote(note.id);
    this.stats.misses += 1;
    this.stats.combo = 0;
    this.track.markLaneMiss(note.lane);
    this.laneMissFlash[note.lane] = true;
    this.laneFlashUntil[note.lane] = performance.now() + 270;
    this.hud.showJudgment('miss');
    this.track.addBurst(note.lane, true);
    this.audio.miss();
    this.changeFocus(-this.config.missPenalty);
  }

  private processMisses(elapsed: number): void {
    while (this.missCursor < this.activeNotes.length) {
      const note = this.activeNotes[this.missCursor];
      if (elapsed - note.time <= this.config.hitWindowMs) break;
      this.missCursor += 1;
      if (note.state === 'pending') this.registerMiss(note);
      if (this.status !== 'playing') break;
    }
  }

  private updateMetronome(elapsed: number): void {
    const beatIndex = Math.floor(elapsed / BEAT_MS);
    if (beatIndex === this.lastBeatIndex) return;
    this.lastBeatIndex = beatIndex;
    this.audio.metronome(beatIndex % 4 === 0);
  }

  private updatePlaying(now: number): void {
    const elapsed = Math.max(0, now - this.gameStartTime);
    this.lastElapsed = elapsed;
    this.processMisses(elapsed);
    if (this.status !== 'playing') return;
    this.trivia.update(elapsed);
    if (this.status !== 'playing') return;
    this.updateMetronome(elapsed);
    this.updateHud(elapsed);

    if (elapsed >= SONG_DURATION_MS) this.finishGame('complete');
  }

  private pauseGame(): void {
    if (this.status !== 'playing') return;
    this.status = 'paused';
    this.pausedElapsed = this.lastElapsed;
    this.clearPressedLanes();
    this.trivia.setAnswersEnabled(false);
    this.hud.setPauseEnabled(false);
    this.hud.setStatus('paused');
    this.pause.show();
  }

  private resumeGame(): void {
    if (this.status !== 'paused') return;
    this.gameStartTime = performance.now() - this.pausedElapsed;
    this.lastElapsed = this.pausedElapsed;
    this.lastBeatIndex = Math.floor(this.pausedElapsed / BEAT_MS);
    this.status = 'playing';
    this.trivia.setAnswersEnabled(true);
    this.hud.setPauseEnabled(true);
    this.hud.setStatus('live', this.config.label);
    this.pause.hide();
    void this.audio.unlock();
  }

  private calculateGrade(): string {
    const rhythmTotal = this.stats.hits + this.stats.misses;
    const triviaTotal = this.stats.triviaCorrect + this.stats.triviaWrong;
    const rhythmAccuracy = rhythmTotal ? this.stats.hits / rhythmTotal : 0;
    const triviaAccuracy = triviaTotal ? this.stats.triviaCorrect / triviaTotal : 0;
    if (rhythmAccuracy >= 0.93 && triviaAccuracy >= 0.82 && this.stats.focus >= 45) return 'S';
    if (rhythmAccuracy >= 0.82 && triviaAccuracy >= 0.65) return 'A';
    if (rhythmAccuracy >= 0.67 && triviaAccuracy >= 0.48) return 'B';
    if (rhythmAccuracy >= 0.48 || triviaAccuracy >= 0.4) return 'C';
    return 'D';
  }

  private finishGame(reason: 'complete' | 'focus'): void {
    if (this.status !== 'playing') return;
    this.status = 'gameOver';
    this.clearPressedLanes();
    this.trivia.setAnswersEnabled(false);
    this.trivia.clearUrgent();
    this.countdown.hide();
    this.hud.setPauseEnabled(false);

    const rhythmTotal = this.stats.hits + this.stats.misses;
    const triviaTotal = this.stats.triviaCorrect + this.stats.triviaWrong;
    const rhythmAccuracy = rhythmTotal ? Math.round((this.stats.hits / rhythmTotal) * 100) : 0;
    const triviaAccuracy = triviaTotal
      ? Math.round((this.stats.triviaCorrect / triviaTotal) * 100)
      : 0;
    const complete = reason === 'complete';

    this.hud.setStatus(complete ? 'complete' : 'failed');
    this.updateHud(this.lastElapsed);
    this.results.show(
      {
        complete,
        score: this.stats.score,
        grade: this.calculateGrade(),
        bestCombo: this.stats.bestCombo,
        hits: this.stats.hits,
        misses: this.stats.misses,
        triviaCorrect: this.stats.triviaCorrect,
        triviaWrong: this.stats.triviaWrong,
        dualBonuses: this.stats.dualBonuses,
        rhythmAccuracy,
        triviaAccuracy,
      },
      this.theme,
    );
    this.audio.result(complete);
  }

  // --------------------------------------------------------------- Trivia

  private handleTriviaCorrect(dual: boolean): void {
    this.stats.triviaCorrect += 1;
    let award = 750;
    let focusGain = this.config.triviaGain;
    if (dual) {
      award += 500;
      focusGain += 2;
      this.stats.dualBonuses += 1;
      this.showDualToast();
    }
    this.stats.score += award;
    this.liveRegion.textContent = dual
      ? `${this.theme.strings.feedback.correct} ${this.theme.strings.dualToast}`
      : this.theme.strings.feedback.correct;
    this.changeFocus(focusGain);
    this.audio.correct(dual);
    this.updateHud();
  }

  private handleTriviaWrong(): void {
    this.stats.triviaWrong += 1;
    this.liveRegion.textContent = this.theme.strings.feedback.wrong;
    this.changeFocus(-this.config.wrongPenalty);
    this.audio.wrong();
    this.updateHud();
  }

  private handleTriviaTimeout(): void {
    this.stats.triviaWrong += 1;
    this.stats.triviaTimeouts += 1;
    this.liveRegion.textContent = this.theme.strings.feedback.timeout;
    this.changeFocus(-this.config.timeoutPenalty);
    this.audio.wrong();
    this.updateHud();
  }

  private showDualToast(): void {
    this.dualToast.classList.remove('show');
    void this.dualToast.offsetWidth;
    this.dualToast.classList.add('show');
    this.track.dualPulse();
  }

  // --------------------------------------------------------------- Inputs

  private handleKeyDown(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    const lane = LANES.findIndex((entry) => entry.key === key);

    if (lane >= 0) {
      event.preventDefault();
      if (event.repeat) return;
      this.pressedLanes[lane] = true;
      this.keyCaps[lane]?.classList.add('is-down');
      if (this.status === 'playing') this.judgeLane(lane, performance.now() - this.gameStartTime);
      return;
    }

    if (key === 'escape' || key === 'p') {
      event.preventDefault();
      if (this.status === 'playing') this.pauseGame();
      else if (this.status === 'paused') this.resumeGame();
      return;
    }

    if ((key === 'enter' || key === ' ') && this.status === 'menu' && this.menu.isPlayPanelActive()) {
      // Let focused controls (nav rail, difficulty picker, switches) keep
      // their native Enter/Space activation; anything else starts the round.
      const target = event.target as HTMLElement | null;
      const startButton = document.getElementById('startButton');
      if (target && target !== document.body && target !== startButton) return;
      event.preventDefault();
      this.startRound();
    }
  }

  private handleKeyUp(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    const lane = LANES.findIndex((entry) => entry.key === key);
    if (lane < 0) return;
    this.pressedLanes[lane] = false;
    this.keyCaps[lane]?.classList.remove('is-down');
  }

  // ----------------------------------------------------------------- Loop

  private gameLoop(now: number): void {
    if (this.status === 'countdown') this.updateCountdown(now);
    if (this.status === 'playing') this.updatePlaying(now);
    this.renderTrack(now);
    requestAnimationFrame((next) => this.gameLoop(next));
  }

  private renderTrack(now: number): void {
    let visualElapsed: number;
    if (this.status === 'countdown') visualElapsed = now - this.gameStartTime;
    else if (this.status === 'playing' || this.status === 'paused') visualElapsed = this.lastElapsed;
    else visualElapsed = now % SONG_DURATION_MS;

    const inRound =
      this.status === 'countdown' || this.status === 'playing' || this.status === 'paused';

    this.track.render(
      {
        now,
        visualElapsed,
        inRound,
        travelMs: this.config.travelMs,
        hitWindowMs: this.config.hitWindowMs,
        pressedLanes: this.pressedLanes,
        laneFlashUntil: this.laneFlashUntil,
        laneMissFlash: this.laneMissFlash,
        reducedMotion: this.reducedMotion,
        sectionIndex: sectionIndexForElapsed(clamp(visualElapsed, 0, SONG_DURATION_MS)),
        resultsVisible: this.results.isVisible(),
      },
      this.activeNotes,
    );
  }

  // ------------------------------------------------------------------ QA

  getSnapshot(): GameSnapshot {
    return {
      status: this.status,
      theme: this.theme.key,
      buildId: currentBuildId(),
      difficulty: this.selectedDifficulty,
      elapsed: this.lastElapsed,
      score: this.stats.score,
      combo: this.stats.combo,
      bestCombo: this.stats.bestCombo,
      hits: this.stats.hits,
      misses: this.stats.misses,
      triviaCorrect: this.stats.triviaCorrect,
      triviaWrong: this.stats.triviaWrong,
      focus: this.stats.focus,
      noteCount: this.activeNotes.length,
      questionCount: QUESTIONS.length,
    };
  }
}
