// The Meatbag Multiband channel table. Every theme-specific string, three.js
// hex, and synth character lives here; CSS tokens live in styles/themes.css
// under matching [data-theme="..."] blocks.

export type ThemeKey = 'hot-press' | 'night-signal' | 'primetime';

export type JudgmentKey = 'perfect' | 'great' | 'good' | 'miss';

export interface ThemeStrings {
  sections: [string, string, string];
  focusLabel: string;
  judgments: Record<JudgmentKey, string>;
  dualToast: string;
  status: {
    ready: string;
    /** Template. {difficulty} = lowercase label, {Difficulty} = capitalized. */
    arming: string;
    live: string;
    paused: string;
    complete: string;
    failed: string;
  };
  results: {
    kickerWin: string;
    kickerLose: string;
    flavorWin: string;
    flavorLose: string;
  };
  statLabels: [string, string, string, string, string, string];
  triviaKicker: string;
  triviaStandby: string;
  answerPlaceholder: string;
  feedbackIdle: { left: string; right: string };
  feedback: { correct: string; wrong: string; timeout: string };
  pauseTitle: string;
  pauseCopy: string;
  startButton: string;
  splitWord: string;
  settingsHeading: string;
  archiveHeading: string;
  howTo: [
    { title: string; body: string },
    { title: string; body: string },
    { title: string; body: string },
  ];
}

interface LightSpec {
  type: 'ambient' | 'directional' | 'point';
  color: number;
  intensity: number;
  position?: [number, number, number];
  distance?: number;
}

export type NoteSpec =
  | {
      kind: 'slug';
      size: [number, number, number];
      roughness: number;
      metalness: number;
      emissiveIntensity: number;
    }
  | {
      kind: 'blip';
      radius: number;
      scale: [number, number, number];
      roughness: number;
      emissiveIntensity: number;
    }
  | {
      kind: 'coin';
      radius: number;
      height: number;
      roughness: number;
      metalness: number;
      emissiveIntensity: number;
    };

export type PropsSpec =
  | {
      kind: 'press-room';
      sheetColor: number;
      rollerColor: number;
      dust: { color: number; count: number; size: number; riseSpeed: number };
    }
  | {
      kind: 'listening-post';
      mastColor: number;
      mastOpacity: number;
      bulbColor: number;
      staticField: { color: number; count: number; size: number; jitter: number };
    }
  | {
      kind: 'studio';
      bulbColor: number;
      bulbBaseOpacity: number;
      confetti: { count: number; size: number; fallSpeed: number };
    };

export interface SceneTheme {
  background: number;
  fog: { color: number; near: number; far: number };
  lights: LightSpec[];
  road: { color: number; roughness: number; metalness: number };
  radarWireframe?: { color: number; opacity: number };
  laneColors: [number, number, number, number];
  laneGlowOpacity: number;
  railEdge: { color: number; emissive: number; emissiveIntensity: number };
  railInner: { color: number; emissive: number; emissiveIntensity: number };
  gridMajor: { color: number; opacity: number };
  gridMinor: { color: number; opacity: number };
  note: NoteSpec;
  strike: {
    size: [number, number, number];
    color: number;
    emissive: number;
    emissiveIntensity: number;
    roughness: number;
    metalness: number;
  };
  pad: {
    height: number;
    color: number;
    baseIntensity: number;
    pressedIntensity: number;
    flashIntensity: number;
    missFlashColor: number;
    beatPulse: number;
  };
  props: PropsSpec;
  burst: {
    hitStyle: 'ink-splat' | 'radar-ping' | 'gold-sparks';
    ringColor?: number;
    missColor: number;
  };
  camera: 'press-bob' | 'hum' | 'crane';
  idleNote: { opacity: number; emissiveIntensity: number; gold?: number };
}

export interface Theme {
  key: ThemeKey;
  channel: string;
  displayName: string;
  mood: string;
  premise: string;
  strings: ThemeStrings;
  scene: SceneTheme;
}

export const THEMES: Record<ThemeKey, Theme> = {
  'hot-press': {
    key: 'hot-press',
    channel: 'CH 01',
    displayName: 'Hot Press',
    mood: 'Warm, mechanical, mid-century deadline energy.',
    premise:
      'Deadline at the Meridian Herald. Your left hand runs the letterpress. The editor keeps shouting fact checks across the floor.',
    strings: {
      sections: ['Typesetting', 'Press run', 'Deadline'],
      focusLabel: 'Editor patience',
      judgments: { perfect: 'Crisp', great: 'Clean', good: 'Smudged', miss: 'Jam' },
      dualToast: 'Scoop bonus +500',
      status: {
        ready: 'Press idle',
        arming: 'Setting {difficulty} type',
        live: '{Difficulty} press running',
        paused: 'Press stopped',
        complete: 'Edition out',
        failed: 'Edition spiked',
      },
      results: {
        kickerWin: 'Edition shipped',
        kickerLose: 'Presses stopped',
        flavorWin: 'The morning edition hits the streets.',
        flavorLose: 'The editor spiked the whole run.',
      },
      statLabels: ['Best streak', 'Clean stamps', 'Jams', 'Facts right', 'Corrections', 'Scoops'],
      triviaKicker: 'Fact desk / Mouse only',
      triviaStandby: 'Desk quiet',
      answerPlaceholder: 'Waiting on copy',
      feedbackIdle: { left: 'Click to answer', right: 'Editor watching' },
      feedback: { correct: 'Checks out', wrong: 'Correction!', timeout: 'Missed it' },
      pauseTitle: 'Press stop',
      pauseCopy: 'Type is locked. Timers frozen.',
      startButton: 'Start the run',
      splitWord: 'PRESS',
      settingsHeading: 'Composing room',
      archiveHeading: 'Back issues',
      howTo: [
        {
          title: 'Run the press',
          body: 'Each ink color owns one key. Stamp A S D F when the slug hits the brass rule.',
        },
        {
          title: 'Answer the desk',
          body: 'Click a numbered answer before the clock runs out. Wrong facts cost patience.',
        },
        {
          title: 'Land the scoop',
          body: 'A right answer on a 10 streak prints a Scoop bonus. Deadline pressure is the job.',
        },
      ],
    },
    scene: {
      background: 0xf2e7d3,
      fog: { color: 0xefe2ca, near: 14, far: 42 },
      lights: [
        { type: 'ambient', color: 0xfff3dd, intensity: 1.25 },
        { type: 'directional', color: 0xffe8c0, intensity: 2.3, position: [4, 9, 6] },
        { type: 'directional', color: 0xcfd8ff, intensity: 0.55, position: [-5, 4, -2] },
        { type: 'point', color: 0xffd28a, intensity: 8, distance: 26, position: [0, 3, -20] },
      ],
      road: { color: 0xe9dcc2, roughness: 0.95, metalness: 0.0 },
      laneColors: [0xc8342a, 0x2456a8, 0xd9a41c, 0x2e6b45],
      laneGlowOpacity: 0.1,
      railEdge: { color: 0x221c16, emissive: 0x221c16, emissiveIntensity: 0 },
      railInner: { color: 0x221c16, emissive: 0x221c16, emissiveIntensity: 0 },
      gridMajor: { color: 0x8a7a5f, opacity: 0.35 },
      gridMinor: { color: 0x8a7a5f, opacity: 0.18 },
      note: {
        kind: 'slug',
        size: [1.3, 0.34, 0.6],
        roughness: 0.65,
        metalness: 0.15,
        emissiveIntensity: 0,
      },
      strike: {
        size: [7.72, 0.08, 0.14],
        color: 0x8f7a3d,
        emissive: 0x3d3110,
        emissiveIntensity: 0.4,
        roughness: 0.3,
        metalness: 0.85,
      },
      pad: {
        height: 0.1,
        color: 0x2a241d,
        baseIntensity: 0.25,
        pressedIntensity: 0.6,
        flashIntensity: 0.9,
        missFlashColor: 0xc8342a,
        beatPulse: 0,
      },
      props: {
        kind: 'press-room',
        sheetColor: 0xfaf3e4,
        rollerColor: 0x3a322a,
        dust: { color: 0xfff2d0, count: 220, size: 0.05, riseSpeed: 0.05 },
      },
      burst: { hitStyle: 'ink-splat', ringColor: 0xfaf3e4, missColor: 0x1a1613 },
      camera: 'press-bob',
      idleNote: { opacity: 0.25, emissiveIntensity: 0 },
    },
  },

  'night-signal': {
    key: 'night-signal',
    channel: 'CH 02',
    displayName: 'Night Signal',
    mood: 'Tense, austere, procedural.',
    premise:
      '03:12 at Listening Post K-9. Your left hand holds the carrier lock. HQ keeps sending challenge questions to prove you are still awake.',
    strings: {
      sections: ['Carrier lock', 'Interference', 'Final burst'],
      focusLabel: 'Signal lock',
      judgments: { perfect: 'Locked', great: 'Clear', good: 'Faint', miss: 'Lost' },
      dualToast: 'Dual lock +500',
      status: {
        ready: 'Receiver idle',
        arming: 'Tuning {difficulty} band',
        live: '{Difficulty} carrier live',
        paused: 'Carrier held',
        complete: 'Transmission logged',
        failed: 'Signal lost',
      },
      results: {
        kickerWin: 'Transmission decoded',
        kickerLose: 'Signal lost',
        flavorWin: 'You held the carrier to the last burst.',
        flavorLose: 'The signal drowned in the noise.',
      },
      statLabels: [
        'Best chain',
        'Pulses locked',
        'Pulses lost',
        'Checks passed',
        'Checks failed',
        'Dual locks',
      ],
      triviaKicker: 'HQ channel / Mouse only',
      triviaStandby: 'Channel quiet',
      answerPlaceholder: 'No traffic',
      feedbackIdle: { left: 'Click to respond', right: 'HQ listening' },
      feedback: { correct: 'Verified', wrong: 'Rejected', timeout: 'Window closed' },
      pauseTitle: 'Standby',
      pauseCopy: 'Carrier held. All clocks frozen.',
      startButton: 'Open channel',
      splitWord: 'LOCK',
      settingsHeading: 'Receiver',
      archiveHeading: 'Transmission log',
      howTo: [
        {
          title: 'Hold the carrier',
          body: 'Each phosphor color owns one key. Press A S D F when the blip crosses the scanline.',
        },
        {
          title: 'Answer HQ',
          body: 'Click a numbered reply before the window closes. Rejected replies cost lock.',
        },
        {
          title: 'Stay awake',
          body: 'A verified reply on a 10 chain earns a Dual lock. Silence is failure.',
        },
      ],
    },
    scene: {
      background: 0x010502,
      fog: { color: 0x010502, near: 10, far: 38 },
      lights: [
        { type: 'ambient', color: 0x1c3324, intensity: 1.2 },
        { type: 'directional', color: 0x66ff99, intensity: 1.6, position: [-2, 7, 5] },
        { type: 'point', color: 0x33ff66, intensity: 14, distance: 18, position: [0, 2.1, 4.6] },
        { type: 'point', color: 0xffb84d, intensity: 8, distance: 24, position: [0, 3.2, -20] },
      ],
      road: { color: 0x03120a, roughness: 0.9, metalness: 0.1 },
      radarWireframe: { color: 0x0f4d26, opacity: 0.35 },
      laneColors: [0x3dff6e, 0xffb84d, 0x41e8d2, 0x6ea8ff],
      laneGlowOpacity: 0.045,
      railEdge: { color: 0x1f9e48, emissive: 0x1f9e48, emissiveIntensity: 0.5 },
      railInner: { color: 0x0f2c1a, emissive: 0x0f2c1a, emissiveIntensity: 0 },
      gridMajor: { color: 0x1f9e48, opacity: 0.4 },
      gridMinor: { color: 0x0f4d26, opacity: 0.2 },
      note: {
        kind: 'blip',
        radius: 0.42,
        scale: [1.4, 0.55, 1.0],
        roughness: 0.3,
        emissiveIntensity: 1.6,
      },
      strike: {
        size: [7.72, 0.05, 0.1],
        color: 0xeafff2,
        emissive: 0x3dff6e,
        emissiveIntensity: 2.2,
        roughness: 0.3,
        metalness: 0.3,
      },
      pad: {
        height: 0.1,
        color: 0x06110a,
        baseIntensity: 0.55,
        pressedIntensity: 1.2,
        flashIntensity: 2.0,
        missFlashColor: 0xff4d3d,
        beatPulse: 0,
      },
      props: {
        kind: 'listening-post',
        mastColor: 0x0f4d26,
        mastOpacity: 0.5,
        bulbColor: 0x3dff6e,
        staticField: { color: 0x3dff6e, count: 300, size: 0.03, jitter: 0.02 },
      },
      burst: { hitStyle: 'radar-ping', missColor: 0xff4d3d },
      camera: 'hum',
      idleNote: { opacity: 1, emissiveIntensity: 0.4 },
    },
  },

  primetime: {
    key: 'primetime',
    channel: 'CH 03',
    displayName: 'Primetime',
    mood: 'Loud, saturated, 90s Saturday-night game show.',
    premise:
      'You are live on Split Second, the only game show where the contestant is also the band. Drum for the house with your left hand while the host fires questions. The crowd decides if you stay.',
    strings: {
      sections: ['Round one', 'Double down', 'Grand finale'],
      focusLabel: 'Crowd hype',
      judgments: { perfect: 'Gold!', great: 'Great!', good: 'Okay', miss: 'Dead air' },
      dualToast: 'Double act +500',
      status: {
        ready: 'Studio dark',
        arming: 'Cue {difficulty} lights',
        live: '{Difficulty} on air',
        paused: 'Cut to break',
        complete: "That's a wrap",
        failed: 'Off the air',
      },
      results: {
        kickerWin: 'Studio champion',
        kickerLose: 'Cancelled',
        flavorWin: 'The crowd is on its feet.',
        flavorLose: 'The network cut to commercial.',
      },
      statLabels: [
        'Hot streak',
        'Beats hit',
        'Beats dropped',
        'Right answers',
        'Wrong answers',
        'Double acts',
      ],
      triviaKicker: "Host's podium / Mouse only",
      triviaStandby: 'Host waiting',
      answerPlaceholder: 'Cards face down',
      feedbackIdle: { left: 'Click to answer', right: 'Crowd watching' },
      feedback: { correct: 'Correct!', wrong: 'Wrong!', timeout: 'Time!' },
      pauseTitle: 'Commercial break',
      pauseCopy: 'Lights hold. Clocks hold. Crowd waits.',
      startButton: 'Go live',
      splitWord: 'LIVE',
      settingsHeading: 'Control booth',
      archiveHeading: 'Past episodes',
      howTo: [
        {
          title: 'Drum the intro',
          body: 'Each stage color owns one key. Hit A S D F when the coin crosses the marquee line.',
        },
        {
          title: 'Beat the buzzer',
          body: 'Click a numbered answer before time is up. Wrong answers kill the hype.',
        },
        {
          title: 'Work the crowd',
          body: 'A right answer on a 10 streak is a Double act. Do both. On camera.',
        },
      ],
    },
    scene: {
      background: 0x14042b,
      fog: { color: 0x1b0636, near: 12, far: 44 },
      lights: [
        { type: 'ambient', color: 0x5f3fa8, intensity: 1.1 },
        { type: 'directional', color: 0xfff1c4, intensity: 2.0, position: [0, 10, 8] },
        { type: 'point', color: 0xff3fa4, intensity: 16, distance: 26, position: [-6, 4, -8] },
        { type: 'point', color: 0x2fd4ff, intensity: 16, distance: 26, position: [6, 4, -8] },
        { type: 'point', color: 0xffc73d, intensity: 12, distance: 24, position: [0, 3, -22] },
      ],
      road: { color: 0x1d0a38, roughness: 0.15, metalness: 0.6 },
      laneColors: [0xff4fa0, 0xffc73d, 0x35d6ff, 0x9dff3d],
      laneGlowOpacity: 0.05,
      railEdge: { color: 0xffc73d, emissive: 0xffc73d, emissiveIntensity: 0.7 },
      railInner: { color: 0x3a2266, emissive: 0x3a2266, emissiveIntensity: 0 },
      gridMajor: { color: 0xffc73d, opacity: 0.4 },
      gridMinor: { color: 0x3a2266, opacity: 0.25 },
      note: {
        kind: 'coin',
        radius: 0.5,
        height: 0.14,
        roughness: 0.25,
        metalness: 0.7,
        emissiveIntensity: 1.2,
      },
      strike: {
        size: [7.72, 0.07, 0.12],
        color: 0xfff6e0,
        emissive: 0xffc73d,
        emissiveIntensity: 2.0,
        roughness: 0.3,
        metalness: 0.5,
      },
      pad: {
        height: 0.12,
        color: 0x241047,
        baseIntensity: 0.9,
        pressedIntensity: 1.6,
        flashIntensity: 2.4,
        missFlashColor: 0xff3355,
        beatPulse: 0.25,
      },
      props: {
        kind: 'studio',
        bulbColor: 0xffc73d,
        bulbBaseOpacity: 0.25,
        confetti: { count: 260, size: 0.06, fallSpeed: 0.4 },
      },
      burst: { hitStyle: 'gold-sparks', ringColor: 0xffc73d, missColor: 0xff3355 },
      camera: 'crane',
      idleNote: { opacity: 1, emissiveIntensity: 0.8, gold: 0xffc73d },
    },
  },
};

export const THEME_KEYS: readonly ThemeKey[] = ['hot-press', 'night-signal', 'primetime'];

export const DEFAULT_THEME: ThemeKey = 'hot-press';

export function isThemeKey(value: string): value is ThemeKey {
  return value === 'hot-press' || value === 'night-signal' || value === 'primetime';
}

/**
 * Fills the {difficulty}/{Difficulty} slots in a status template.
 * {difficulty} lowercases the label ("easy"); {Difficulty} keeps it
 * capitalized ("Easy").
 */
export function fillDifficulty(template: string, label: string): string {
  return template
    .replaceAll('{difficulty}', label.toLowerCase())
    .replaceAll('{Difficulty}', label);
}

/** Shared meta copy shown once in Settings, above the channel dial. */
export const RECEIVER_META = 'One receiver. Three channels. Same signal underneath.';
