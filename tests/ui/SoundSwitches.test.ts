// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { setSoundOn } from '../../src/audio/casinoAudio';
import { TopBar } from '../../src/ui/TopBar';

function mountSwitches() {
  const el = document.createElement('header');
  const bar = new TopBar(el, () => {});
  const at = (id: string) => el.querySelector(`[data-test="sound-${id}"]`) as HTMLButtonElement;
  const states = () => ['game', 'floor'].map(id => at(id).getAttribute('aria-checked'));
  return { bar, el, at, states };
}

beforeEach(() => {
  setSoundOn('game', true);
  setSoundOn('floor', true);
});

describe('the two sound switches', () => {
  it('are named switches in the top bar, both on', () => {
    const { el, states } = mountSwitches();
    const names = [...el.querySelectorAll('[role="switch"]')].map(b => b.getAttribute('aria-label'));
    expect(names).toEqual(['Game sound', 'Casino crowd']);
    expect(states()).toEqual(['true', 'true']);
  });

  it('move separately and say so', () => {
    const { at, states } = mountSwitches();
    at('floor').click();
    expect(states()).toEqual(['true', 'false']);
    expect(at('floor').textContent).toContain('Crowd off');
    at('game').click();
    expect(states()).toEqual(['false', 'false']);
    at('floor').click();
    expect(states()).toEqual(['false', 'true']);
  });

  it('stay on the setup screen, where the tabs are hidden', () => {
    const { bar, el } = mountSwitches();
    bar.hideTabs();
    expect(el.querySelector('.top-bar-tabs .sound-switches')).toBeNull();
    expect(el.querySelectorAll('[role="switch"]')).toHaveLength(2);
  });
});
