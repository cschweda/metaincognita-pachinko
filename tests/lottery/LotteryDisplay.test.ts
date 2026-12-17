import { describe, it, expect } from 'vitest';
import { LotteryDisplay } from '../../src/lottery/LotteryDisplay';
import { createHeadlessScene } from '../helpers/headlessScene';

/** How long a jackpot celebration lasts on a screen refreshing at `hz`. */
function celebrationMs(hz: number): number {
  const { scene } = createHeadlessScene();
  const display = new LotteryDisplay(scene, 0, 0, 290, 200);
  const frame = 1000 / hz;
  let stopped = 0;
  let now = 0;
  display.startSpin(
    { isJackpot: true, jackpotType: 'full', reelValues: [7, 7, 7], reachType: 'none', oddsMultiplier: 1 },
    () => { stopped = now; },
  );
  while (display.isAnimating() && now < 20_000) {
    now += frame;
    (scene.time as { now: number }).now = now;
    display.update(frame);
  }
  return now - stopped;
}

describe('LotteryDisplay jackpot flash', () => {
  it('runs at the same speed on a 120Hz screen (regression: flashed over 3 times a second)', () => {
    expect(celebrationMs(60)).toBeGreaterThan(2400);
    expect(Math.abs(celebrationMs(120) - celebrationMs(60))).toBeLessThan(50);
  });
});
