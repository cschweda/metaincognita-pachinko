// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { releaseFocusAfterPointer } from '../../src/ui/releaseFocus';

let button: HTMLButtonElement;
const click = (detail: number) => {
  button.focus();
  button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
  vi.runAllTimers();
};

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '<div><button>Buy</button></div>';
  button = document.querySelector('button')!;
  releaseFocusAfterPointer(document.body.firstElementChild as HTMLElement);
});

describe('releaseFocusAfterPointer', () => {
  it('drops focus after a mouse click, so Space fires a ball instead of buying again', () => {
    click(1);
    expect(document.activeElement).toBe(document.body);
  });

  it('keeps focus after keyboard activation', () => {
    click(0);
    expect(document.activeElement).toBe(button);
  });
});
