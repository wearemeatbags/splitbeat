// Frozen gameplay constants. Every value here is fixed by
// docs/technical/mechanics-contract.md and must survive any redesign.

export const BPM = 112;
export const BEAT_MS = 60000 / BPM;
export const SONG_DURATION_MS = 78000;
export const COUNTDOWN_MS = 3000;
export const QUESTION_FEEDBACK_MS = 700;
export const SPAWN_Z = -25;
export const HIT_Z = 4.1;
export const TRACK_DISTANCE = HIT_Z - SPAWN_Z;
export const STARTING_FOCUS = 82;
export const URGENCY_MS = 2400;

export const SECTION_2_START_MS = 23500;
export const SECTION_3_START_MS = 49000;

export interface Lane {
  key: string;
  label: string;
  tone: number;
}

// Lane colors are theme presentation; keys and tones are mechanics.
export const LANES: readonly Lane[] = [
  { key: 'a', label: 'A', tone: 261.63 },
  { key: 's', label: 'S', tone: 329.63 },
  { key: 'd', label: 'D', tone: 392.0 },
  { key: 'f', label: 'F', tone: 523.25 },
];

export const LANE_X = [-2.85, -0.95, 0.95, 2.85] as const;

export type DifficultyKey = 'easy' | 'normal' | 'hard';

export interface Difficulty {
  rank: number;
  label: string;
  travelMs: number;
  hitWindowMs: number;
  questionMs: number;
  missPenalty: number;
  wrongPenalty: number;
  timeoutPenalty: number;
  triviaGain: number;
  description: string;
}

export const DIFFICULTIES: Record<DifficultyKey, Difficulty> = {
  easy: {
    rank: 0,
    label: 'Easy',
    travelMs: 2500,
    hitWindowMs: 235,
    questionMs: 8800,
    missPenalty: 1.55,
    wrongPenalty: 8,
    timeoutPenalty: 9,
    triviaGain: 7,
    description: 'Lighter chart, 235 ms hit window, and 8.8-second trivia.',
  },
  normal: {
    rank: 1,
    label: 'Normal',
    travelMs: 2200,
    hitWindowMs: 190,
    questionMs: 7500,
    missPenalty: 2.15,
    wrongPenalty: 10,
    timeoutPenalty: 11,
    triviaGain: 6,
    description: 'Balanced chart, 190 ms hit window, and 7.5-second trivia.',
  },
  hard: {
    rank: 2,
    label: 'Hard',
    travelMs: 1900,
    hitWindowMs: 155,
    questionMs: 6200,
    missPenalty: 2.65,
    wrongPenalty: 12,
    timeoutPenalty: 13,
    triviaGain: 5,
    description: 'Dense chart, 155 ms hit window, and 6.2-second trivia.',
  },
};

export const DIFFICULTY_KEYS: readonly DifficultyKey[] = ['easy', 'normal', 'hard'];

export function isDifficultyKey(value: string): value is DifficultyKey {
  return value === 'easy' || value === 'normal' || value === 'hard';
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function formatTime(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

export function sectionIndexForElapsed(elapsed: number): 0 | 1 | 2 {
  if (elapsed < SECTION_2_START_MS) return 0;
  if (elapsed < SECTION_3_START_MS) return 1;
  return 2;
}
