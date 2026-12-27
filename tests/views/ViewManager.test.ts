// @vitest-environment jsdom
//
// The gating test. Before the hub exit landed, ViewManager hid the whole top bar
// on the setup screen — so an exit mounted in that bar would have been invisible
// on the app's own index, which is exactly the view a lost player is most likely
// to be looking at. Both bars are now persistent.
import { describe, it, expect, beforeEach, vi } from 'vitest';

// ViewManager reaches GameView, which imports Phaser — and Phaser feature-detects
// a real WebGL/2D canvas the instant it is imported, which jsdom does not have.
// The chrome under test has nothing to do with the engine, and no game is ever
// started here (GameView only calls new Phaser.Game() from startGame()), so we
// stand in a double instead of booting 1MB of renderer.
//
// The whole import-time surface is: Phaser.AUTO and Phaser.Scale.* in config.ts,
// and `extends Phaser.Scene` in the two scenes — which read the GLOBAL Phaser
// that the real engine's bundle installs as a side effect, so the double has to
// install it too.
vi.mock('phaser', () => {
  class Scene {}
  class Game {}
  const Phaser = {
    AUTO: 0,
    Scale: { FIT: 1, CENTER_BOTH: 1 },
    Scene,
    Game,
  };
  (globalThis as unknown as Record<string, unknown>)['Phaser'] = Phaser;
  return { default: Phaser };
});

import { GameState } from '../../src/types/state';
import { bridge } from '../../src/utils/bridge';
import { ViewManager } from '../../src/views/ViewManager';

type ViewName = 'setup' | 'game' | 'history' | 'analysis';

beforeEach(() => {
  document.body.innerHTML = `
    <div id="app">
      <header id="top-bar"></header>
      <main>
        <section id="view-setup"></section>
        <section id="view-game"></section>
        <section id="view-history"></section>
        <section id="view-analysis"></section>
      </main>
      <footer id="bottom-bar"></footer>
    </div>
  `;
});

const hubLink = () => document.querySelector('[data-test="hub-link"]');
const topBar = () => document.getElementById('top-bar') as HTMLElement;
const item = (id: string) => document.querySelector(`[data-item="${id}"]`) as HTMLButtonElement;
const shown = () => ['setup', 'game', 'history', 'analysis'].filter(v => document.getElementById(`view-${v}`)!.style.display !== 'none');

describe('hub exit is never gated', () => {
  it('is on the app index — the setup screen, which used to have no bar at all', () => {
    const vm = new ViewManager();
    vm.init(); // lands on 'setup'

    expect(hubLink()).not.toBeNull();
    expect(topBar().style.display).not.toBe('none');
  });

  it('is on every view, arrived at in any order', () => {
    const vm = new ViewManager();
    vm.init();

    const views: ViewName[] = ['game', 'history', 'analysis', 'setup', 'game', 'setup'];
    for (const view of views) {
      vm.showView(view);
      expect(hubLink(), `hub exit missing on "${view}"`).not.toBeNull();
      expect(topBar().style.display, `top bar hidden on "${view}"`).not.toBe('none');
    }
  });

});

describe('getting around', () => {
  it('has the same five on every view, and marks the one you are on', () => {
    new ViewManager().init();
    const labels = () => [...document.querySelectorAll('[data-item]')].map(b => b.textContent!.trim());
    expect(labels()).toEqual(['Game', 'History', 'Stats', 'Story', 'Lab']);
    for (const id of ['history', 'analysis', 'game']) {
      item(id).click();
      expect(shown()).toEqual([id]);
      expect([...document.querySelectorAll('[aria-current="page"]')]).toEqual([item(id)]);
    }
  });

  it('goes back to the start screen, which then offers the session you left', () => {
    new ViewManager().init();
    const start = () => document.getElementById('start-btn')!.textContent;
    expect(start()).toContain('Start playing');
    item('game').click();
    (document.querySelector('[data-test="back-to-start"]') as HTMLButtonElement).click();
    expect(shown()).toEqual(['setup']);
    expect(start()).toContain('Back to the machine');
  });

  it('turns the sky red for a payout and a fever, and back after', () => {
    new ViewManager().init();
    const main = document.querySelector('main')!;
    const mode = (m: GameState) => bridge.emit({ type: 'mode:changed', data: { from: m, to: m, mode: m } });
    const seen = [GameState.SPINNING, GameState.PAYOUT, GameState.KAKUHEN, GameState.JITAN].map((m) => {
      mode(m);
      return main.classList.contains('dawn');
    });
    expect(seen).toEqual([false, true, true, false]);
  });

  it('remembers the goal, and fixes it once you sit down', () => {
    localStorage.clear();
    new ViewManager().init();
    const goals = () => [...document.querySelectorAll<HTMLInputElement>('[name="goal"]')];
    expect(goals().map(g => g.value)).toEqual(['10500', '11000', '12000', 'practice']);
    goals()[2]!.click();
    expect(document.querySelector('[data-test="goal-odds"]')!.textContent).toContain('¥12,000');
    document.getElementById('start-btn')!.click();
    expect(document.querySelector('#money-bar')!.textContent).toContain('Goal ¥12,000');
    (document.querySelector('[data-test="back-to-start"]') as HTMLButtonElement).click();
    expect(document.querySelector('fieldset')!.disabled).toBe(true);
    expect(localStorage.getItem('pachinko_goal')).toBe('12000');
  });

  it('settles the session when you go home, then offers a new one', () => {
    new ViewManager().init();
    item('game').click();
    bridge.emit({
      type: 'session:ended',
      data: { brought: 10_000, left: 8200, ballsBought: 500, ballsLaunched: 700, spins: 90, jackpots: 1, gapYen: -750, boardYen: -400, luckYen: -650 },
    });
    const get = (id: string) => document.querySelector(`[data-test="${id}"]`)!.textContent;
    expect(document.querySelector<HTMLElement>('.game-screen')!.hidden).toBe(true);
    expect([get('left-with'), get('house'), get('luck'), get('ending-net')]).toEqual(['¥8,200', '−¥1,150', '−¥650', '−¥1,800']);
    (document.querySelector('[data-test="back-to-start"]') as HTMLButtonElement).click();
    expect(document.getElementById('start-btn')!.textContent).toContain('New session');
  });
});
