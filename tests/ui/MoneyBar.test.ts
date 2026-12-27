// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MoneyBar } from '../../src/ui/MoneyBar';
import { bridge } from '../../src/utils/bridge';
import type { MoneyState } from '../../src/types/economy';

let root: HTMLElement;
let bar: MoneyBar;
const money = (data: Partial<MoneyState>) => bridge.emit({
  type: 'money:updated', data: { money: 9625, brought: 10_000, ballsLaunched: 1, ballsInPlay: 0, broke: false, ...data },
});
const text = () => root.querySelector('section')!.textContent!.replace(/\s+/g, ' ');
const home = () => root.querySelector<HTMLButtonElement>('[data-test="go-home"]')!;
const action = (name: string) => root.querySelector<HTMLButtonElement>(`[data-action="${name}"]`);

beforeEach(() => {
  root = document.createElement('div');
  bar = new MoneyBar(root);
});

describe('MoneyBar', () => {
  it('starts with what the first tray leaves you, and no way home before the first ball', () => {
    bar.setGoal(11_000);
    expect(text()).toContain('¥9,625');
    expect(text()).toContain('Down ¥375');
    expect(home().disabled).toBe(true);
    money({});
    expect(home().disabled).toBe(false);
  });

  it('shows progress with a mark at what you brought', () => {
    bar.setGoal(12_500);
    money({ money: 10_000 });
    const track = root.querySelector('[role="progressbar"]')!;
    expect(track.getAttribute('aria-valuenow')).toBe('80');
    expect(track.querySelector('u')!.style.left).toBe('80%');
    expect(text()).toContain('Even');
  });

  it('offers going home first at the goal, and leaves you be if you stay', () => {
    bar.setGoal(11_000);
    money({ money: 11_010 });
    expect(text()).toContain('You made it');
    expect([...root.querySelectorAll('[data-action]')].map(b => b.textContent)).toEqual(['Go home', 'Keep playing']);
    action('stay')!.click();
    expect(root.querySelector('.money-middle')!.textContent).not.toContain('You made it');
    money({ money: 11_050 });
    expect(action('stay')).toBeNull();
  });

  it('going home stops the launcher, and you can change your mind', () => {
    const leaving = vi.fn();
    bridge.on('session:leaving', leaving);
    bar.setGoal(11_000);
    money({ ballsInPlay: 3 });
    home().click();
    expect(text()).toContain('last balls');
    home().click();
    expect(leaving.mock.calls.map(([d]) => (d as { leaving: boolean }).leaving)).toEqual([true, false]);
    bridge.off('session:leaving', leaving);
  });

  it('says so plainly when the money is gone, and offers no more in a goal session', () => {
    bar.setGoal(11_000);
    money({ money: 600, broke: true });
    expect(text()).toContain('That was the last of it');
    expect(action('home')).not.toBeNull();
    expect(action('add')).toBeNull();
  });

  it('practice can always add money', () => {
    const add = vi.fn();
    bridge.on('economy:addMoney', add);
    bar.setGoal(null);
    money({ money: 0, broke: true });
    action('add')!.click();
    expect(add).toHaveBeenCalledOnce();
    bridge.off('economy:addMoney', add);
  });
});
