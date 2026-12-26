import { hubExitHtml } from './HubExit';
import { bindSoundSwitches, soundSwitchesHtml } from './SoundSwitches';

/**
 * Persistent chrome with no show()/hide(): the hub exit lives in it, and a
 * player has to be able to leave from every view. Beside the exit is the way
 * back to this app's own start screen, or its name when you are there.
 */
export class TopBar {
  private readonly back: HTMLButtonElement;
  private readonly brand: HTMLElement;

  constructor(container: HTMLElement, onStart: () => void) {
    container.innerHTML = `
      <div class="top-bar-inner">
        <div class="top-bar-brand">
          ${hubExitHtml()}
          <span class="top-bar-divider" aria-hidden="true"></span>
          <button type="button" class="back-btn" data-test="back-to-start" aria-label="Start: back to the start screen">
            <span aria-hidden="true">&larr;</span> Start
          </button>
          <span class="brand-game">PachinkoParlor</span>
        </div>
        ${soundSwitchesHtml()}
      </div>
    `;
    bindSoundSwitches(container);
    this.back = container.querySelector('.back-btn')!;
    this.brand = container.querySelector('.brand-game')!;
    this.back.addEventListener('click', onStart);
  }

  setAtStart(atStart: boolean): void {
    this.back.hidden = atStart;
    this.brand.hidden = !atStart;
  }
}
