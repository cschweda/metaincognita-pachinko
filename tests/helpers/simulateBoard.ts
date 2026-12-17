import { vi } from 'vitest';
import { createHeadlessScene, seededRandom } from './headlessScene';
import { PlayField } from '../../src/board/PlayField';
import { LauncherDial } from '../../src/input/LauncherDial';
import { bridge } from '../../src/utils/bridge';
import type { GameEventMap } from '../../src/utils/bridge';
import { BallEconomy } from '../../src/economy/BallEconomy';

export interface BoardSample {
  launched: number;
  returnPerBall: number;
  spinsPerBall: number;
  drained: number;
  captured: number;
  rescued: number;  // removed by a safety net rather than leaving properly
}

/** Fire `balls` at one dial setting on the real board and report what came back. */
export function simulateBoard(power: number, balls: number, gateOpen = false, seed = 1): BoardSample {
  const exits = { drained: 0, captured: 0, rescued: 0 };
  const countExit = (d: GameEventMap['ball:lost']) => { exits[d.reason]++; };
  bridge.on('ball:lost', countExit);
  const random = vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed));
  try {
    const { scene, step } = createHeadlessScene();
    const economy = new BallEconomy();
    economy.awardBalls(balls);
    const wonBefore = economy.getState().ballsWon;

    let spins = 0;
    const field = new PlayField(scene, economy, () => { spins++; });
    const dial = new LauncherDial(scene, field.ballPool, economy, { isHeld: (code) => code === 'Space' });
    dial.setPower(power);
    if (gateOpen) field.payoutGate.open();

    let elapsed = 0;
    while (economy.getState().ballsLaunched < balls) {
      const delta = step();
      elapsed += delta;
      field.update(delta);
      dial.update(elapsed);
    }
    dial.destroy();
    while (field.ballPool.getActiveCount() > 0) field.update(step());
    field.destroy();

    return {
      launched: balls,
      returnPerBall: (economy.getState().ballsWon - wonBefore) / balls,
      spinsPerBall: spins / balls,
      ...exits,
    };
  } finally {
    bridge.off('ball:lost', countExit);
    random.mockRestore();
  }
}
