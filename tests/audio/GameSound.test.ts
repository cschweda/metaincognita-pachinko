import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const kit = vi.hoisted(() => ({
  heard: [] as string[],
  onFloor: false,
  loops: [] as { level: number; stopped: boolean }[],
}));
vi.mock('../../src/audio/casinoAudio', () => ({
  play: (cue: string, n?: number) => { kit.heard.push(n === undefined ? cue : `${cue} ${n}`); },
  setOnFloor: (here: boolean) => { kit.onFloor = here; },
  onSoundChange: () => () => {},
  startLoop: () => {
    const loop = { level: 1, stopped: false };
    kit.loops.push(loop);
    return {
      set: (level: number) => { loop.level = level; },
      stop: () => { loop.stopped = true; },
    };
  },
}));

import { GameSound } from '../../src/audio/GameSound';
import { BallEconomy } from '../../src/economy/BallEconomy';
import { LotteryDisplay } from '../../src/lottery/LotteryDisplay';
import type { SpinResult } from '../../src/lottery/SpinResult';
import { GameState } from '../../src/types/state';
import { bridge } from '../../src/utils/bridge';
import { createHeadlessScene } from '../helpers/headlessScene';

// One machine for the whole file, as in the app: it listens for as long as the page lives
const sound = new GameSound();
const heard = () => kit.heard.splice(0);
const turning = () => kit.loops.filter(l => !l.stopped).length;

// One clock too: the machine remembers when it last made each sound
beforeAll(() => { vi.useFakeTimers(); });
afterAll(() => { vi.useRealTimers(); });
beforeEach(() => sound.setView('game'));
afterEach(() => {
  vi.advanceTimersByTime(1000);
  heard();
});

const MISS: SpinResult = { isJackpot: false, reelValues: [1, 2, 3], reachType: 'none', oddsMultiplier: 1 };

/** Run one spin on the real display and note what is heard, and when. */
function spin(result: SpinResult) {
  const { scene } = createHeadlessScene();
  Object.assign(scene.time, { delayedCall: () => {} }); // the pause after a miss
  const display = new LotteryDisplay(scene, 0, 0, 290, 200);
  const log: [number, string][] = [];
  let done = false;
  bridge.emit({ type: 'spin:started', data: result });
  display.startSpin(result, () => {
    done = true;
    bridge.emit({ type: 'spin:result', data: result });
  });
  for (let now = 0; !done; now += 20) {
    (scene.time as { now: number }).now = now;
    display.update(20);
    for (const cue of heard()) log.push([now, cue]);
    vi.advanceTimersByTime(20);
  }
  return log;
}

describe('the digits', () => {
  it('turn, click to a stop one by one, and say nothing about a plain miss', () => {
    expect(spin(MISS)).toEqual([[800, 'click'], [1400, 'click'], [2000, 'click']]);
    expect(turning()).toBe(0);
  });

  it('call a reach when it shows, and lose it only when the last digit stops', () => {
    expect(spin({ ...MISS, reelValues: [7, 7, 3], reachType: 'normal' }))
      .toEqual([[800, 'click'], [1400, 'click'], [1400, 'alert'], [3500, 'click'], [3500, 'lose']]);
  });

  it.each([['full', 'bigWin'], ['koatari', 'win']] as const)('celebrate a %s jackpot only at the end', (jackpotType, cue) => {
    const log = spin({ isJackpot: true, jackpotType, reelValues: [7, 7, 7], reachType: 'super', oddsMultiplier: 1 });
    expect(log.filter(([, c]) => c === cue)).toEqual([[6000, cue]]);
  });

  it('are quiet behind another tab, and heard again on the way back', () => {
    bridge.emit({ type: 'spin:started', data: MISS });
    expect(turning()).toBe(1);
    sound.setView('history');
    expect(turning()).toBe(0);
    sound.setView('game');
    expect(turning()).toBe(1);
    bridge.emit({ type: 'spin:result', data: MISS });
    expect(turning()).toBe(0);
  });
});

describe('the balls', () => {
  it('ring off the pins no more than about 12 times a second', () => {
    for (let ms = 0; ms < 1000; ms += 5) {
      bridge.emit({ type: 'ball:pin' });
      vi.advanceTimersByTime(5);
    }
    const pins = heard().length;
    expect(pins).toBeGreaterThan(8);
    expect(pins).toBeLessThanOrEqual(12);
  });

  it('launch, drop into a pocket, and drain in silence', () => {
    bridge.emit({ type: 'ball:launched' });
    bridge.emit({ type: 'ball:lost', data: { reason: 'captured' } });
    bridge.emit({ type: 'ball:lost', data: { reason: 'drained' } });
    expect(heard()).toEqual(['launch', 'drop']);
  });

  it('pour into the tray when they are won or bought', () => {
    const economy = new BallEconomy();
    economy.awardBalls(15);
    expect(heard()).toEqual(['coins 15']);
    vi.advanceTimersByTime(1000);
    economy.purchaseBalls();
    expect(heard()).toEqual(['coins 30']);
  });

  it('run out once, and not at all when they are cashed out', () => {
    bridge.emit({ type: 'economy:empty' });
    bridge.emit({ type: 'economy:empty' });
    expect(heard()).toEqual(['lose']);

    const economy = new BallEconomy();
    economy.awardBalls(1);
    heard();
    bridge.emit({ type: 'economy:cashout' });
    bridge.emit({ type: 'economy:cashout:result', data: { value: economy.cashOut() } });
    expect(heard()).toEqual(['chips 10']);
  });
});

describe('the rest of the machine', () => {
  it('announces fever, but not the end of a payout without it', () => {
    bridge.emit({ type: 'mode:changed', data: { from: GameState.PAYOUT, to: GameState.JITAN, mode: GameState.JITAN } });
    expect(heard()).toEqual([]);
    bridge.emit({ type: 'mode:changed', data: { from: GameState.PAYOUT, to: GameState.KAKUHEN, mode: GameState.KAKUHEN } });
    expect(heard()).toEqual(['alert']);
  });

  it('is heard only at the machine; the crowd also on the setup screen', () => {
    const views = (['setup', 'game', 'history', 'analysis'] as const).map(view => {
      sound.setView(view);
      vi.advanceTimersByTime(1000);
      bridge.emit({ type: 'ball:launched' });
      return [view, kit.onFloor, heard().length];
    });
    expect(views).toEqual([['setup', true, 0], ['game', true, 1], ['history', false, 0], ['analysis', false, 0]]);
  });
});
