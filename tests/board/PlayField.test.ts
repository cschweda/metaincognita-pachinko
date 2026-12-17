import { describe, it, expect, afterEach } from 'vitest';
import { createHeadlessScene } from '../helpers/headlessScene';
import { simulateBoard } from '../helpers/simulateBoard';
import { PlayField } from '../../src/board/PlayField';
import { BallEconomy } from '../../src/economy/BallEconomy';
import { resetTuning, setTuning } from '../../src/physics/PhysicsConfig';
import layout from '../../src/layouts/default.json';

function setup() {
  const headless = createHeadlessScene();
  const economy = new BallEconomy();
  let spins = 0;
  const field = new PlayField(headless.scene, economy, () => { spins++; });
  const run = (ms: number) => { for (let t = 0; t < ms;) { const d = headless.step(); field.update(d); t += d; } };
  return { headless, economy, field, run, spins: () => spins };
}

afterEach(() => resetTuning());

describe('PlayField pockets', () => {
  it('the chakker swallows the ball and pays exactly once', () => {
    const { economy, field, run, spins } = setup();
    const { x, y, width } = layout.startChakker;
    field.ballPool.spawn(x + width / 2, y - 10, 0, 1);
    run(500);
    expect(spins()).toBe(1);
    expect(economy.getState().ballsWon).toBe(3);
    expect(field.ballPool.getActiveCount()).toBe(0);
  });

  it('a dead pocket swallows the ball and pays nothing', () => {
    const { economy, field, run } = setup();
    field.ballPool.spawn(42, 740, 0, 1);
    run(500);
    expect(field.ballPool.getActiveCount()).toBe(0);
    expect(economy.getState().ballsWon).toBe(0);
  });

  it('the payout gate pays only while open', () => {
    const { economy, field, run } = setup();
    field.ballPool.spawn(380, 925, 0, 1);
    run(1000);
    expect(economy.getState().ballsWon).toBe(0);
    field.payoutGate.open();
    field.ballPool.spawn(380, 925, 0, 1);
    run(1000);
    expect(economy.getState().ballsWon).toBe(15);
  });

  it('capturing the same ball twice succeeds only the first time', () => {
    const { field } = setup();
    const ball = field.ballPool.spawn(400, 100, 0, 0)!;
    expect(field.ballPool.capture(ball)).toBe(true);
    expect(field.ballPool.capture(ball)).toBe(false);
  });
});

describe('PlayField drain', () => {
  it('every ball drains or is captured; none time out on the board', () => {
    const sample = simulateBoard(0.5, 300);
    expect(sample.drained + sample.captured).toBe(300);
    expect(sample.rescued).toBe(0);
  });
});

describe('PlayField live tuning', () => {
  it('applies gravity, bounce and collision changes mid-game', () => {
    const { headless, field } = setup();
    const ball = field.ballPool.spawn(400, 100, 0, 0)!;
    const maskBefore = ball.collisionFilter.mask!;
    setTuning({ gravityY: 2, ballRestitution: 0.9, ballDensity: 0.01, ballToBallCollisions: false });
    expect(headless.gravityY()).toBe(2);
    expect(ball.restitution).toBe(0.9);
    expect(ball.density).toBeCloseTo(0.01);
    expect(ball.collisionFilter.mask).not.toBe(maskBefore);
  });

  it('balls launched after a change use the new values', () => {
    const { field } = setup();
    setTuning({ ballRestitution: 0.9 });
    expect(field.ballPool.spawn(400, 100, 0, 0)!.restitution).toBe(0.9);
  });

  it('stops listening once destroyed', () => {
    const { headless, field } = setup();
    field.destroy();
    setTuning({ gravityY: 2 });
    expect(headless.gravityY()).toBe(0.7);
  });
});
