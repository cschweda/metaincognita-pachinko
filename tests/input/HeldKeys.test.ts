// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { HeldKeys } from '../../src/input/HeldKeys';

let enabled = true;
let keys: HeldKeys;

function press(type: 'keydown' | 'keyup', code: string, target: EventTarget = document.body): KeyboardEvent {
  const event = new KeyboardEvent(type, { code, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

beforeEach(() => {
  enabled = true;
  document.body.innerHTML = '<button></button><input type="checkbox"><input type="range"><a href="#">x</a>';
  keys = new HeldKeys(['Space', 'ArrowLeft', 'ArrowRight'], () => enabled);
});
afterEach(() => keys.destroy());

describe('HeldKeys', () => {
  it('tracks a game key while it is held', () => {
    expect(press('keydown', 'Space').defaultPrevented).toBe(true);
    expect(keys.isHeld('Space')).toBe(true);
    press('keyup', 'Space');
    expect(keys.isHeld('Space')).toBe(false);
  });

  it.each(['button', 'input[type=checkbox]', 'input[type=range]', 'a'])(
    'leaves Space and arrows to a focused %s (regression: controls were dead to the keyboard)',
    (selector) => {
      const control = document.querySelector(selector)!;
      for (const code of ['Space', 'ArrowRight']) {
        expect(press('keydown', code, control).defaultPrevented).toBe(false);
        expect(keys.isHeld(code)).toBe(false);
      }
    },
  );

  it('ignores keys while the game is not on screen', () => {
    enabled = false;
    expect(press('keydown', 'Space').defaultPrevented).toBe(false);
    expect(keys.isHeld('Space')).toBe(false);
  });

  it('a key already held stops counting when the game leaves the screen', () => {
    press('keydown', 'Space');
    enabled = false;
    expect(keys.isHeld('Space')).toBe(false);
  });

  it('releases everything when the window loses focus', () => {
    press('keydown', 'Space');
    window.dispatchEvent(new Event('blur'));
    expect(keys.isHeld('Space')).toBe(false);
  });
});
