import { LotteryEngine } from '../../src/lottery/LotteryEngine';
import { SpinCoordinator } from '../../src/lottery/SpinCoordinator';
import type { SpinDisplay } from '../../src/lottery/SpinCoordinator';
import { getReachTiming } from '../../src/lottery/ReachSystem';
import { GameStateMachine } from '../../src/state/GameStateMachine';
import { isGateOpenAt, roundDurationMs } from '../../src/state/PayoutSchedule';
import type { JackpotType } from '../../src/state/PayoutSchedule';
import type { BallEconomy } from '../../src/economy/BallEconomy';
import { PAYOUT_BALLS_PER_ENTRY } from '../../src/economy/BallEconomy';
import {
  BALL_EXCHANGE_YEN, PURCHASE_BATCH_COST, PURCHASE_BATCH_SIZE, STARTING_BALANCE_YEN,
} from '../../src/types/economy';
import { GameState } from '../../src/types/state';
import type { BoardReturn } from '../../src/economy/boardReturns';

const TICK_MS = 1000; // one ball a second, the launcher's pace
const HOLD_MS = 600;  // the display rests on a miss before the next spin (LotteryDisplay)

class Clock implements SpinDisplay {
  private left = 0;
  private done: (() => void) | null = null;
  isAnimating(): boolean { return this.done !== null; }
  startSpin(result: Parameters<SpinDisplay['startSpin']>[0], onComplete: () => void, speed = 1): void {
    this.left = getReachTiming(result.reachType).totalDuration / speed + HOLD_MS;
    this.done = onComplete;
  }
  advance(ms: number): void {
    if (!this.done) return;
    this.left -= ms;
    if (this.left > 0) return;
    const done = this.done;
    this.done = null;
    done();
  }
}

/** The machine as the player meets it: the real lottery, modes and payouts, with measured boards in place of falling balls. */
export class MachineModel {
  private readonly state = new GameStateMachine();
  private readonly clock = new Clock();
  private readonly spins: SpinCoordinator;
  private payout: { type: JackpotType; round: number; ms: number } | null = null;

  constructor(private readonly board: BoardReturn) {
    this.state.start();
    this.spins = new SpinCoordinator(new LotteryEngine(), this.state, this.clock,
      { recordSpin: () => undefined } as unknown as BallEconomy,
      (type) => { this.payout = { type, round: 1, ms: 0 }; });
  }

  /** Fire one ball and let a second pass. Returns the balls it brought back. */
  fire(): number {
    const { closed, open, spins } = this.board;
    let back = 0;
    if (Math.random() < spins) {
      back += 3;
      this.spins.queueSpin();
    }
    // Everything else the board pays: the side pockets (3) and the tulips (1), as 3s
    if (Math.random() < (closed - 3 * spins) / 3) back += 3;

    if (this.payout) {
      const p = this.payout;
      const gateOpen = isGateOpenAt(p.type, p.round, (p.ms + Math.random() * TICK_MS) % roundDurationMs(p.type));
      if (gateOpen && Math.random() < (open - closed) / PAYOUT_BALLS_PER_ENTRY) back += PAYOUT_BALLS_PER_ENTRY;
      p.ms += TICK_MS;
      if (p.ms >= roundDurationMs(p.type)) {
        p.ms = 0;
        p.round++;
        if (!this.state.completePayoutRound()) this.payout = null;
      }
    }
    this.clock.advance(TICK_MS);
    this.spins.update();
    return back;
  }

  get paying(): boolean { return this.state.getState() === GameState.PAYOUT; }
}

export interface SessionEnd { made: boolean; seconds: number }

/** One session: buy 250 balls whenever the tray is empty, until the goal or the last yen. */
export function playSession(board: BoardReturn, goalYen: number): SessionEnd {
  const machine = new MachineModel(board);
  let balance = STARTING_BALANCE_YEN - PURCHASE_BATCH_COST;
  let tray = PURCHASE_BATCH_SIZE;
  for (let seconds = 0; ; seconds++) {
    if (balance + Math.floor(tray * BALL_EXCHANGE_YEN) >= goalYen) return { made: true, seconds };
    if (tray === 0) {
      if (balance < PURCHASE_BATCH_COST) return { made: false, seconds };
      balance -= PURCHASE_BATCH_COST;
      tray += PURCHASE_BATCH_SIZE;
    }
    tray += machine.fire() - 1;
  }
}

/** Balls back for each ball fired, over a long run with the jackpots in it. */
export function longRunReturn(board: BoardReturn, balls: number): number {
  const machine = new MachineModel(board);
  let back = 0;
  for (let i = 0; i < balls; i++) back += machine.fire();
  return back / balls;
}
