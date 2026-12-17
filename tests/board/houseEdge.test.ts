// The simulator's whole lesson is that the house wins. This fires real balls at
// the real board and fails if any dial setting gives the player the edge.
import { describe, it, expect, vi } from 'vitest';
import { simulateBoard } from '../helpers/simulateBoard';
import { LotteryEngine } from '../../src/lottery/LotteryEngine';
import { GameStateMachine } from '../../src/state/GameStateMachine';
import { payoutRounds, roundDurationMs, isGateOpenAt } from '../../src/state/PayoutSchedule';
import { DEFAULT_TUNING } from '../../src/types/physics';
import { bridge } from '../../src/utils/bridge';

const DIAL_SETTINGS = [0.22, 0.35, 0.5, 0.65, 0.8, 1];

/** Long-run payout seconds per spin, with fever chains included. */
function payoutSecondsPerSpin(): { total: number; gateOpen: number } {
  const emit = vi.spyOn(bridge, 'emit').mockImplementation(() => undefined);
  const perJackpot = (type: 'full' | 'koatari') => {
    let total = 0, gateOpen = 0;
    for (let round = 1; round <= payoutRounds(type); round++) {
      for (let t = 0; t < roundDurationMs(type); t += 10) {
        total += 0.01;
        if (isGateOpenAt(type, round, t)) gateOpen += 0.01;
      }
    }
    return { total, gateOpen };
  };
  const cost = { full: perJackpot('full'), koatari: perJackpot('koatari') };
  const engine = new LotteryEngine();
  const sm = new GameStateMachine();
  sm.start();
  const spins = 1_000_000;
  let total = 0, gateOpen = 0;
  for (let i = 0; i < spins; i++) {
    engine.queueSpin();
    sm.onSpinStart();
    const result = engine.dequeue(sm.getOddsMultiplier())!;
    sm.onSpinResolved(result.isJackpot, 1);
    if (result.isJackpot) {
      total += cost[result.jackpotType!].total;
      gateOpen += cost[result.jackpotType!].gateOpen;
      sm.completePayoutRound();
    }
  }
  emit.mockRestore();
  return { total: total / spins, gateOpen: gateOpen / spins };
}

describe('House edge', () => {
  const payout = payoutSecondsPerSpin();
  const ballsPerSecond = 1000 / DEFAULT_TUNING.launchInterval;

  it.each(DIAL_SETTINGS)('the player loses balls in the long run at dial %s', (power) => {
    const closed = simulateBoard(power, 800);
    const open = simulateBoard(power, 400, true);
    const gateGain = Math.max(0, open.returnPerBall - closed.returnPerBall);

    // Per spin: balls fired to earn it, plus balls fired during the payouts it wins
    const launched = 1 / closed.spinsPerBall + payout.total * ballsPerSecond;
    const jackpotBalls = payout.gateOpen * ballsPerSecond * gateGain;
    const totalReturn = closed.returnPerBall + jackpotBalls / launched;
    expect(totalReturn).toBeLessThan(0.95);
    expect(totalReturn).toBeGreaterThan(0.3); // still a game worth playing
  }, 60_000);
});
