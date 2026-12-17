// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { StatsColumn } from '../../src/ui/StatsColumn';
import { BallEconomy } from '../../src/economy/BallEconomy';
import { GameState } from '../../src/types/state';
import { bridge } from '../../src/utils/bridge';

let root: HTMLElement;
const text = (id: string) => root.querySelector(`#${id}`)!.textContent;
const pushStats = (eco: BallEconomy) => bridge.emit({ type: 'stats:updated', data: eco.getStats() });

beforeEach(() => {
  vi.useFakeTimers();
  root = document.createElement('div');
  document.body.replaceChildren(root);
  new StatsColumn(root);
});
afterEach(() => vi.useRealTimers());

describe('StatsColumn bankroll', () => {
  it('shows the opening loss from the exchange gap, with the sign before the ¥', () => {
    expect(text('stat-net-yen')).toBe('−¥375');
  });

  it('shows cashed-out yen in the balance', () => {
    const eco = new BallEconomy();
    eco.cashOut();
    pushStats(eco);
    expect(text('stat-balance')).toBe('¥9,625');
    expect(text('stat-net-yen')).toBe('−¥375');
  });

  it('does not claim a cost per hour while the player is gaining balls', () => {
    const eco = new BallEconomy();
    bridge.emit({ type: 'stats:updated', data: { ...eco.getStats(), burnRate: 60, netBurnRate: -10 } });
    expect(text('stat-cost-hour')).toBe('+¥1,500/hr');
    bridge.emit({ type: 'stats:updated', data: { ...eco.getStats(), burnRate: 60, netBurnRate: 10 } });
    expect(text('stat-cost-hour')).toBe('−¥2,400/hr');
  });
});

describe('StatsColumn empty tray', () => {
  it('runs one flash however often it is told, and then stops', () => {
    bridge.emit({ type: 'economy:empty' });
    const flashing = vi.getTimerCount();
    expect(flashing).toBeGreaterThan(0);
    for (let i = 0; i < 50; i++) bridge.emit({ type: 'economy:empty' });
    expect(vi.getTimerCount()).toBe(flashing);
    vi.advanceTimersByTime(5000);
    expect(root.querySelector('#balls-card')!.classList.contains('flash-red')).toBe(false);
  });
});

describe('StatsColumn modes and lottery', () => {
  it('keeps the fever panel open during fever spins', () => {
    bridge.emit({
      type: 'mode:changed',
      data: { from: GameState.KAKUHEN, to: GameState.SPINNING, mode: GameState.KAKUHEN },
    });
    expect(text('mode-indicator')).toBe('FEVER');
    expect((root.querySelector('#kakuhen-info') as HTMLElement).style.display).toBe('block');
  });

  it('compares the jackpot rate with the odds actually played', () => {
    const eco = new BallEconomy();
    eco.recordSpin(false, false, 10);
    pushStats(eco);
    expect(text('stat-expected-rate')).toBe('3.13%');
  });

  it('hides the RNG preview when transparency is switched off', () => {
    const toggle = root.querySelector('#toggle-rng') as HTMLInputElement;
    const preview = root.querySelector('#rng-preview') as HTMLElement;
    const spin = { isJackpot: false, reachType: 'none' as const, reelValues: [1, 2, 3] as [number, number, number], oddsMultiplier: 1 };
    toggle.click();
    bridge.emit({ type: 'spin:started', data: spin });
    expect(preview.style.display).toBe('block');
    toggle.click();
    expect(preview.style.display).toBe('none');
  });
});

describe('StatsColumn launcher controls', () => {
  it('the power slider aims the launcher', () => {
    const powers: number[] = [];
    const listener = (d: { power: number }) => { powers.push(d.power); };
    bridge.on('launcher:power', listener);
    const slider = root.querySelector('#launcher-power') as HTMLInputElement;
    slider.value = '55';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    bridge.off('launcher:power', listener);
    expect(powers).toEqual([0.55]);
  });

  it.each([
    ['pointer', new Event('pointerdown'), new Event('pointerup')],
    ['lost pointer', new Event('pointerdown'), new Event('pointercancel')],
    ['keyboard', new KeyboardEvent('keydown', { code: 'Space' }), new KeyboardEvent('keyup', { code: 'Space' })],
  ])('the fire button fires only while held: %s', (_name, down, up) => {
    const holds: boolean[] = [];
    const listener = (d: { held: boolean }) => { holds.push(d.held); };
    bridge.on('launcher:hold', listener);
    const button = root.querySelector('#btn-fire')!;
    button.dispatchEvent(down);
    button.dispatchEvent(up);
    bridge.off('launcher:hold', listener);
    expect(holds).toEqual([true, false]);
  });
});
