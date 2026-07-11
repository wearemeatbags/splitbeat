// Countdown overlay: full-stage numerals 3 2 1, then the theme's split word
// flashing 120 ms across both zones with a one-frame accent tint at 12%
// opacity (tint skipped under reduced motion).

const SPLIT_WORD_MS = 120;
const SPLIT_FADE_MS = 200;

function mustGet(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`SplitBeat markup is missing #${id}`);
  return element;
}

export class CountdownOverlay {
  private readonly root = mustGet('countdownOverlay');
  private readonly value = mustGet('countdownValue');
  private readonly tint = mustGet('splitTint');
  private hideTimer = 0;

  showNumber(number: number): void {
    window.clearTimeout(this.hideTimer);
    this.root.hidden = false;
    this.value.classList.remove('is-split', 'is-fading');
    this.value.textContent = String(number);
    // Restart the per-second enter/fade animation.
    this.value.classList.remove('tick');
    void this.value.offsetWidth;
    this.value.classList.add('tick');
  }

  showSplitWord(word: string, reducedMotion: boolean): void {
    this.root.hidden = false;
    this.value.classList.remove('tick');
    this.value.classList.add('is-split');
    this.value.textContent = word;

    if (!reducedMotion) {
      this.tint.hidden = false;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          this.tint.hidden = true;
        });
      });
    }

    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => {
      this.value.classList.add('is-fading');
      this.hideTimer = window.setTimeout(() => this.hide(), SPLIT_FADE_MS);
    }, SPLIT_WORD_MS);
  }

  hide(): void {
    window.clearTimeout(this.hideTimer);
    this.root.hidden = true;
    this.value.classList.remove('tick', 'is-split', 'is-fading');
    this.tint.hidden = true;
  }
}
