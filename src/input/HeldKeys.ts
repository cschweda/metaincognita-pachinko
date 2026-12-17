const CONTROLS = 'button, input, select, textarea, a[href], [contenteditable]';

/**
 * Tracks which game keys are held down.
 *
 * Replaces Phaser's addKey(), which calls preventDefault() on its keys for the
 * whole page: Space could no longer toggle a checkbox or press a button, and
 * arrows could not move a slider. Keys aimed at a focused control are left
 * alone here.
 */
export class HeldKeys {
  private held = new Set<string>();

  /** `isEnabled` should be false while the game is not on screen. */
  constructor(private readonly codes: readonly string[], private readonly isEnabled: () => boolean) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.releaseAll);
  }

  isHeld(code: string): boolean {
    return this.held.has(code) && this.isEnabled();
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.releaseAll);
    this.releaseAll();
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.codes.includes(e.code) || !this.isEnabled()) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target instanceof Element && e.target.closest(CONTROLS)) return;
    e.preventDefault(); // stop the stats column scrolling
    this.held.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.held.delete(e.code);
  };

  private releaseAll = (): void => {
    this.held.clear();
  };
}
