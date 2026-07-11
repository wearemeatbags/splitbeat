// The authored chart, ported exactly from the prototype. The timeline is
// deterministic (no RNG): three phrase loops emitting events with a level
// 0-2; difficulty rank filters levels without changing timing.

import { BEAT_MS, DIFFICULTIES, type DifficultyKey } from './config';

export interface ChartEvent {
  id: number;
  time: number;
  lanes: number[];
  level: number;
}

export type NoteState = 'pending' | 'hit' | 'missed';

export interface Note {
  id: string;
  eventId: number;
  time: number;
  lane: number;
  chordSize: number;
  state: NoteState;
}

export function createAuthoredTimeline(): ChartEvent[] {
  const events: ChartEvent[] = [];
  let eventId = 0;

  const add = (beat: number, lanes: number[], level = 0): void => {
    events.push({
      id: eventId++,
      time: beat * BEAT_MS,
      lanes: [...lanes],
      level,
    });
  };

  const early = [[0], [1], [2], [3], [0], [2], [1], [3], [0, 3], [1, 2]];
  const earlyExtras = [[2], [0], [3], [1], [2], [3], [0], [1]];
  for (let beat = 5, i = 0; beat < 44; beat += 2, i += 1) {
    add(beat, early[i % early.length], 0);
    add(beat + 1, earlyExtras[i % earlyExtras.length], 1);
    if (i % 2 === 1) add(beat + 0.5, [(i + 2) % 4], 2);
  }

  const middle = [[0], [1], [2], [3], [0, 2], [1], [3], [0], [1, 3], [2]];
  const middleExtras = [[3], [1], [0], [2], [1], [3]];
  for (let beat = 44, i = 0; beat < 91; beat += 1.5, i += 1) {
    add(beat, middle[i % middle.length], 0);
    if (i % 2 === 0) add(beat + 0.75, middleExtras[i % middleExtras.length], 1);
    add(beat + 0.375, [(i * 3 + 1) % 4], 2);
    if (i % 5 === 3) add(beat + 1.125, [(i + 2) % 4], 2);
  }

  const finale = [[0], [1], [2], [3], [0, 3], [1], [2], [1, 2], [0], [3]];
  const finaleExtras = [[2], [0], [3], [1], [0, 2], [3], [1], [2]];
  for (let beat = 92, i = 0; beat < 140; beat += 1, i += 1) {
    add(beat, finale[i % finale.length], 0);
    if (i % 2 === 0) add(beat + 0.5, finaleExtras[i % finaleExtras.length], 1);
    if (i % 2 === 1) add(beat + 0.5, finaleExtras[i % finaleExtras.length], 2);
    if (i % 8 === 5) add(beat + 0.25, [(i + 1) % 4], 2);
  }

  return events.sort((a, b) => a.time - b.time || a.id - b.id);
}

export const AUTHORED_TIMELINE: readonly ChartEvent[] = createAuthoredTimeline();

export function buildNotes(difficultyName: DifficultyKey): Note[] {
  const rank = DIFFICULTIES[difficultyName].rank;
  return AUTHORED_TIMELINE.filter((event) => event.level <= rank)
    .flatMap((event) =>
      event.lanes.map(
        (lane): Note => ({
          id: `${event.id}-${lane}`,
          eventId: event.id,
          time: event.time,
          lane,
          chordSize: event.lanes.length,
          state: 'pending',
        }),
      ),
    )
    .sort((a, b) => a.time - b.time || a.lane - b.lane);
}
