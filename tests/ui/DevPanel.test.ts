// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { DevPanel } from '../../src/ui/DevPanel';
import { getTuning, resetTuning, setTuning } from '../../src/physics/PhysicsConfig';

let root: HTMLElement;
const gravity = () => root.querySelector('[data-key="gravityY"]') as HTMLInputElement;

beforeEach(() => {
  root = document.createElement('div');
  new DevPanel(root);
});
afterEach(() => resetTuning());

describe('DevPanel', () => {
  it('moving a slider changes the tuning', () => {
    gravity().value = '2';
    gravity().dispatchEvent(new Event('input', { bubbles: true }));
    expect(getTuning().gravityY).toBe(2);
  });

  it('follows gravity set by the speed buttons', () => {
    setTuning({ gravityY: 1 });
    expect(gravity().value).toBe('1');
    expect(root.querySelector('[data-value-for="gravityY"]')!.textContent).toBe('1');
  });

  it('every control has a label', () => {
    for (const input of root.querySelectorAll('input')) {
      expect(root.querySelector(`label[for="${input.id}"]`)).not.toBeNull();
    }
  });
});
