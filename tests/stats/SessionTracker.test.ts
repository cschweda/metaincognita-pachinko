import { describe, it, expect } from 'vitest';
import { SessionTracker } from '../../src/stats/SessionTracker';
import { GameStateMachine } from '../../src/state/GameStateMachine';
import { bridge } from '../../src/utils/bridge';

/** Plays spins through the real state machine, announcing results as SpinCoordinator does. */
function makePlayer(kakuhenRate: number, spinLimit = 2) {
  const config = { kakuhenRate, oddsMultiplier: 10, spinLimit };
  const sm = new GameStateMachine(config, { spinCount: 2, animationSpeedMultiplier: 2.5 });
  sm.start();
  return (isJackpot: boolean) => {
    sm.onSpinStart();
    bridge.emit({
      type: 'spin:result',
      data: { isJackpot, reachType: 'none', reelValues: [1, 1, 1], oddsMultiplier: sm.getOddsMultiplier() },
    });
    sm.onSpinResolved(isJackpot, 1);
    if (isJackpot) sm.completePayoutRound();
  };
}

describe('SessionTracker fever chains', () => {
  it('records two separate fever runs as two chains (regression: merged into one)', () => {
    const tracker = new SessionTracker();
    const spin = makePlayer(1);
    for (let run = 0; run < 2; run++) {
      spin(true);               // starts fever
      spin(false); spin(false); // fever runs out
      spin(false); spin(false); // jitan runs out
    }
    expect(tracker.getChainLengths()).toEqual([1, 1]);
  });

  it('counts jackpots won during fever as part of the same chain', () => {
    const tracker = new SessionTracker();
    const spin = makePlayer(1);
    spin(true); spin(true); spin(true);
    spin(false); spin(false);
    expect(tracker.getChainLengths()).toEqual([3]);
  });

  it('a jackpot that does not trigger fever is not a chain', () => {
    const tracker = new SessionTracker();
    makePlayer(0)(true);
    expect(tracker.getChainLengths()).toEqual([]);
  });
});

describe('SessionTracker expected rate', () => {
  it('follows the odds actually in force for each spin', () => {
    const tracker = new SessionTracker();
    for (const oddsMultiplier of [1, 10]) {
      bridge.emit({
        type: 'spin:result',
        data: { isJackpot: false, reachType: 'none', reelValues: [1, 2, 3], oddsMultiplier },
      });
    }
    const points = tracker.getDataPoints();
    expect(points[0]!.expectedRate).toBeCloseTo(1 / 319);
    expect(points[1]!.expectedRate).toBeCloseTo((1 / 319 + 10 / 319) / 2);
  });
});
