// Entry point: styles, the game, and the read-only QA hook.

import './styles/base.css';
import './styles/themes.css';
import { Game } from './game';

const game = new Game();

// A read-only snapshot makes quick QA possible from browser tools.
declare global {
  interface Window {
    SplitBeat?: Readonly<{ getSnapshot: () => unknown }>;
  }
}

window.SplitBeat = Object.freeze({
  getSnapshot: () => game.getSnapshot(),
});
