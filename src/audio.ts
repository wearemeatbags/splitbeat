// WebAudio synth. One tiny oscillator primitive; each theme defines the
// character of every cue per spec sections 2e / 3e / 4e. All durations in
// this file are seconds unless the name says otherwise.

import { LANES } from './config';
import type { JudgmentKey, ThemeKey } from './themes';

type Waveform = OscillatorType;

export class AudioEngine {
  private context: AudioContext | null = null;
  private muted = false;
  private theme: ThemeKey = 'hot-press';

  setTheme(theme: ThemeKey): void {
    this.theme = theme;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!muted) void this.unlock();
  }

  isMuted(): boolean {
    return this.muted;
  }

  async unlock(): Promise<void> {
    if (this.muted) return;
    try {
      if (!this.context) {
        const Ctor =
          window.AudioContext ??
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.context = new Ctor();
      }
      if (this.context.state === 'suspended') await this.context.resume();
    } catch (error) {
      console.warn('SplitBeat audio is unavailable.', error);
    }
  }

  private tone(
    frequency: number,
    duration: number,
    type: Waveform = 'sine',
    volume = 0.03,
    delay = 0,
    endFrequency: number | null = null,
  ): void {
    const context = this.context;
    if (this.muted || !context || context.state !== 'running') return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    gain.gain.setValueAtTime(Math.max(0.0001, volume), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  /** Metronome tick; accented on the downbeat of each measure. */
  metronome(accent: boolean): void {
    switch (this.theme) {
      case 'hot-press':
        // Triangle 220 Hz, 40 ms decay: woodblock tick.
        this.tone(220, 0.04, 'triangle', accent ? 0.042 : 0.026);
        break;
      case 'night-signal':
        // Sine 880 Hz, 25 ms: dry pip.
        this.tone(880, 0.025, 'sine', accent ? 0.032 : 0.02);
        break;
      case 'primetime':
        // Square 1200 Hz, 20 ms: hi-hat tick.
        this.tone(1200, 0.02, 'square', accent ? 0.02 : 0.012);
        break;
    }
  }

  hit(lane: number, judgment: JudgmentKey): void {
    const toneHz = LANES[lane].tone;
    const perfect = judgment === 'perfect';
    switch (this.theme) {
      case 'hot-press':
        // Triangle thunk one octave down, 80 ms; Crisp adds a 1760 Hz sine
        // ping at 0.3 of the hit volume.
        this.tone(toneHz / 2, 0.08, 'triangle', perfect ? 0.03 : 0.022);
        if (perfect) this.tone(1760, 0.09, 'sine', 0.03 * 0.3);
        break;
      case 'night-signal':
        // Sine blip at lane tone, 60 ms, tight; Locked adds a +1 octave layer.
        this.tone(toneHz, 0.06, 'sine', perfect ? 0.028 : 0.02);
        if (perfect) this.tone(toneHz * 2, 0.06, 'sine', 0.016);
        break;
      case 'primetime':
        // Sawtooth pluck with a fast pitch drop (-15% over 90 ms).
        this.tone(toneHz, 0.09, 'sawtooth', perfect ? 0.024 : 0.017, 0, toneHz * 0.85);
        break;
    }
  }

  miss(): void {
    switch (this.theme) {
      case 'hot-press':
        // Sawtooth 92 Hz, 180 ms: press jam clunk.
        this.tone(92, 0.18, 'sawtooth', 0.024);
        break;
      case 'night-signal':
        // Square 70 Hz burr, 220 ms.
        this.tone(70, 0.22, 'square', 0.022);
        break;
      case 'primetime':
        // Square 110 Hz, 300 ms: the buzzer.
        this.tone(110, 0.3, 'square', 0.022);
        break;
    }
  }

  correct(dual: boolean): void {
    switch (this.theme) {
      case 'hot-press':
        // Sine 1320 Hz with a long 350 ms decay: desk bell ding. A dual hit
        // rings the bell twice.
        this.tone(1320, 0.35, 'sine', 0.028);
        if (dual) this.tone(1320, 0.35, 'sine', 0.024, 0.12);
        break;
      case 'night-signal':
        // Two ascending sine pips 660 then 990 Hz, 70 ms each; dual adds a
        // third pip an octave over the first.
        this.tone(660, 0.07, 'sine', 0.026);
        this.tone(990, 0.07, 'sine', 0.026, 0.07);
        if (dual) this.tone(1320, 0.07, 'sine', 0.024, 0.14);
        break;
      case 'primetime':
        // Rising sine+triangle arpeggio 523 / 659 / 784 Hz, 60 ms each; dual
        // tops it with the octave.
        [523, 659, 784].forEach((hz, index) => {
          this.tone(hz, 0.06, 'sine', 0.02, index * 0.06);
          this.tone(hz, 0.06, 'triangle', 0.018, index * 0.06);
        });
        if (dual) this.tone(1046, 0.09, 'triangle', 0.022, 0.18);
        break;
    }
  }

  wrong(): void {
    switch (this.theme) {
      case 'hot-press':
        // Two square thuds 130 Hz, 70 ms apart.
        this.tone(130, 0.08, 'square', 0.026);
        this.tone(130, 0.08, 'square', 0.026, 0.07);
        break;
      case 'night-signal':
        // Descending square 330 to 165 Hz slide, 200 ms.
        this.tone(330, 0.2, 'square', 0.022, 0, 165);
        break;
      case 'primetime':
        // Square 110 Hz buzzer, 300 ms, doubled at 55 Hz.
        this.tone(110, 0.3, 'square', 0.022);
        this.tone(55, 0.3, 'square', 0.02);
        break;
    }
  }

  countdown(): void {
    switch (this.theme) {
      case 'hot-press':
        this.tone(440, 0.07, 'triangle', 0.026);
        break;
      case 'night-signal':
        this.tone(660, 0.06, 'sine', 0.024);
        break;
      case 'primetime':
        // Sine 196 Hz timpani thump.
        this.tone(196, 0.16, 'sine', 0.04, 0, 130);
        break;
    }
  }

  /** The split word cue: PRESS / LOCK / LIVE. */
  split(): void {
    switch (this.theme) {
      case 'hot-press':
        // 220 + 440 stacked, 200 ms.
        this.tone(220, 0.2, 'triangle', 0.03);
        this.tone(440, 0.2, 'triangle', 0.026);
        break;
      case 'night-signal':
        // LOCK = 1320 Hz, 250 ms.
        this.tone(1320, 0.25, 'sine', 0.028);
        break;
      case 'primetime':
        // LIVE = 523 + 659 + 784 chord, 300 ms.
        this.tone(523, 0.3, 'sine', 0.022);
        this.tone(659, 0.3, 'sine', 0.02);
        this.tone(784, 0.3, 'sine', 0.02);
        break;
    }
  }

  result(complete: boolean): void {
    if (complete) this.split();
    else this.miss();
  }
}
