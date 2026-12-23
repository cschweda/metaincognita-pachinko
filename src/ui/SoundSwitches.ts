import { isSoundOn, onSoundChange, setSoundOn } from '../audio/casinoAudio';

// Icons are inlined like the hub exit's: this repo has no icon component.
const SWITCHES = [
  { id: 'game', label: 'Game sound', short: 'Game', icon: 'M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14' },
  { id: 'floor', label: 'Casino crowd', short: 'Crowd', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75' },
] as const;

/** Markup for the two switches: the machine in front of you, and the casino around you. */
export function soundSwitchesHtml(): string {
  const buttons = SWITCHES.map(({ id, label, icon }) => `
          <button type="button" role="switch" class="sound-switch" aria-label="${label}" data-test="sound-${id}">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="${icon}" />
              <path class="sound-switch-off" d="M2 2l20 20" />
            </svg>
            <span class="sound-switch-text"></span>
          </button>`).join('');
  return `<div class="sound-switches" role="group" aria-label="Sound">${buttons}
        </div>`;
}

/** Make the switches in `root` work and keep them showing the current choice. */
export function bindSoundSwitches(root: HTMLElement): void {
  const buttons = SWITCHES.map(({ id, label, short }) => {
    const button = root.querySelector(`[data-test="sound-${id}"]`) as HTMLButtonElement;
    button.addEventListener('click', () => setSoundOn(id, !isSoundOn(id)));
    return { id, label, short, button, text: button.querySelector('.sound-switch-text')! };
  });
  const show = (): void => {
    for (const { id, label, short, button, text } of buttons) {
      const state = isSoundOn(id) ? 'on' : 'off';
      button.setAttribute('aria-checked', String(isSoundOn(id)));
      button.title = `${label}: ${state}`;
      text.textContent = `${short} ${state}`;
    }
  };
  show();
  onSoundChange(show);
}
