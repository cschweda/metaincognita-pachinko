// The odds on the start screen are measured, not computed as the page opens.
// These play the board and the machine again and check the figures still hold.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BOARD_RETURNS, DIAL_SETTINGS, longRunReturn } from '../../src/economy/boardReturns';
import { AIMS, GOALS } from '../../src/economy/goals';
import { BallEconomy } from '../../src/economy/BallEconomy';
import { DEFAULT_TUNING } from '../../src/types/physics';
import { seededRandom } from '../helpers/headlessScene';
import { simulateBoard } from '../helpers/simulateBoard';
import { longRunReturn as playLongRun, playSession } from '../helpers/simulateSession';

const normal = BOARD_RETURNS.find(r => r.gravityY === DEFAULT_TUNING.gravityY)!.atDial;
const boardAt = (power: number) => normal[DIAL_SETTINGS.findIndex(p => p === power)]!;

describe('the measured board', () => {
  it.each(AIMS.map(a => a.power))('still brings back what was measured, dial at %s', (power) => {
    const measured = boardAt(power);
    const shut = simulateBoard(power, 3000, false, 7);
    const open = simulateBoard(power, 1200, true, 8);
    expect(Math.abs(shut.returnPerBall - measured.closed)).toBeLessThan(0.06);
    expect(Math.abs(shut.spinsPerBall - measured.spins)).toBeLessThan(0.02);
    expect(Math.abs(open.returnPerBall - measured.open)).toBeLessThan(0.45);
  }, 60_000);

  it('never gives the player the edge', () => {
    for (const { atDial } of BOARD_RETURNS) {
      for (const { longRun } of atDial) expect(longRun).toBeLessThan(1);
    }
  });

  it('reads between the measured settings, and holds at the ends', () => {
    expect(longRunReturn(0.6, 0.7)).toBeCloseTo(boardAt(0.6).longRun);
    expect(longRunReturn(0.55, 0.7)).toBeCloseTo((boardAt(0.5).longRun + boardAt(0.6).longRun) / 2);
    expect(longRunReturn(0.1, 0.7)).toBeCloseTo(boardAt(0.22).longRun);
    expect(longRunReturn(2, 5)).toBeCloseTo(BOARD_RETURNS[2]!.atDial[8]!.longRun);
    const slow = BOARD_RETURNS[0]!.atDial[4]!.longRun;
    expect(longRunReturn(0.6, 0.45)).toBeCloseTo(slow);
    expect(longRunReturn(0.6, 0.575)).toBeCloseTo((slow + boardAt(0.6).longRun) / 2);
  });
});

describe('the odds on the start screen', () => {
  // Not a spy: it would keep a record of a hundred million calls
  const random = Math.random;
  beforeEach(() => { Math.random = seededRandom(5); });
  afterEach(() => { Math.random = random; });

  it('the long run comes out as stored', () => {
    DIAL_SETTINGS.forEach((_, i) => {
      expect(Math.abs(playLongRun(normal[i]!, 600_000) - normal[i]!.longRun), `dial ${DIAL_SETTINGS[i]}`).toBeLessThan(0.04);
    });
  }, 60_000);

  it.each(GOALS.map(g => [g.yen, g] as const))('the chance of leaving with ¥%s', (yen, goal) => {
    AIMS.forEach((aim, i) => {
      const sessions = 400;
      let made = 0;
      for (let n = 0; n < sessions; n++) if (playSession(boardAt(aim.power), yen).made) made++;
      expect(Math.abs(made / sessions - goal.make[i]!), `dial ${aim.power}`).toBeLessThan(0.075);
    });
  }, 60_000);

  it('a bigger goal is always the longer shot, and none is better than even', () => {
    for (let i = 0; i < AIMS.length; i++) {
      const chances = GOALS.map(g => g.make[i]!);
      expect(chances).toEqual([...chances].sort((a, b) => b - a));
      expect(chances[0]).toBeLessThan(0.5);
    }
  });
});

describe('going home', () => {
  it('splits the difference into the exchange, the machine and luck, and adds up', () => {
    const eco = new BallEconomy();
    eco.purchaseBalls();
    for (let i = 0; i < 100; i++) { eco.launch(0.75); eco.lose(); }
    eco.awardBalls(90); // 15 more than the 75 expected
    expect(eco.summary()).toMatchObject({
      brought: 10_000, ballsBought: 500, ballsLaunched: 100,
      gapYen: -750, boardYen: -63, left: 9225, luckYen: 38,
    });
    const s = eco.summary();
    expect(s.brought + s.gapYen + s.boardYen + s.luckYen).toBe(s.left);
  });

  it('exchanging balls on the way changes nothing', () => {
    const eco = new BallEconomy();
    const before = eco.getMoney();
    eco.cashOut();
    expect(eco.getMoney()).toBe(before);
  });

  it('practice money counts as brought, not won', () => {
    const eco = new BallEconomy();
    const luck = eco.summary().luckYen;
    eco.addMoney();
    expect(eco.summary()).toMatchObject({ brought: 20_000, left: 19_625, luckYen: luck });
  });
});
