import { bridge } from '../utils/bridge';
import { GameState } from '../types/state';
import { JACKPOT_ODDS } from '../utils/constants';

/** Tracks per-spin data points for charts. */
export interface DataPoint {
  spin: number;
  jackpotRate: number;      // cumulative jackpots/spins
  expectedRate: number;     // cumulative mean of the odds in force on each spin
  netPosition: number;      // balls won - balls launched
  ballsOwned: number;
}

export class SessionTracker {
  private dataPoints: DataPoint[] = [];
  private totalSpins = 0;
  private totalJackpots = 0;
  private expectedJackpots = 0;
  private ballsLaunched = 0;
  private ballsWon = 0;
  private ballsOwned = 250;

  // Mode time tracking
  private modeStartTime = Date.now();
  private modeTimes: Record<string, number> = {
    NORMAL: 0, SPINNING: 0, PAYOUT: 0, KAKUHEN: 0, JITAN: 0, IDLE: 0,
  };
  private currentMode = 'NORMAL';

  // Reach breakdown
  private reachCounts = { none: 0, normal: 0, super: 0, premium: 0 };

  // Fever chain lengths
  private chainLengths: number[] = [];
  private currentChainLength = 0;

  constructor() {
    this.subscribe();
  }

  private subscribe(): void {
    bridge.on('spin:result', (r) => {
      this.totalSpins++;
      if (r.isJackpot) {
        this.totalJackpots++;
      }
      this.expectedJackpots += r.oddsMultiplier / JACKPOT_ODDS;

      const reachKey = r.reachType as keyof typeof this.reachCounts;
      if (reachKey in this.reachCounts) {
        this.reachCounts[reachKey]++;
      }

      this.dataPoints.push({
        spin: this.totalSpins,
        jackpotRate: this.totalJackpots / this.totalSpins,
        expectedRate: this.expectedJackpots / this.totalSpins,
        netPosition: this.ballsWon - this.ballsLaunched,
        ballsOwned: this.ballsOwned,
      });
    });

    bridge.on('economy:updated', (d) => {
      this.ballsLaunched = d.ballsLaunched;
      this.ballsWon = d.ballsWon;
      this.ballsOwned = d.ballsOwned;
    });

    bridge.on('mode:changed', (d) => {
      // Accumulate time in previous mode
      const now = Date.now();
      const elapsed = now - this.modeStartTime;
      if (this.currentMode in this.modeTimes) {
        this.modeTimes[this.currentMode]! += elapsed;
      }
      this.modeStartTime = now;
      this.currentMode = d.mode;

      this.trackChain(d.from, d.to);
    });
  }

  /** A chain is every jackpot from the one that starts fever to the end of that fever. */
  private trackChain(from: GameState, to: GameState): void {
    if (to === GameState.KAKUHEN && from === GameState.PAYOUT) {
      this.currentChainLength++;
    } else if (to === GameState.JITAN && this.currentChainLength > 0) {
      // A jackpot that failed to renew fever was still won during it
      if (from === GameState.PAYOUT) this.currentChainLength++;
      this.chainLengths.push(this.currentChainLength);
      this.currentChainLength = 0;
    }
  }

  getDataPoints(): readonly DataPoint[] {
    return this.dataPoints;
  }

  getModeTimes(): Record<string, number> {
    // Include current mode's elapsed time
    const result = { ...this.modeTimes };
    const now = Date.now();
    if (this.currentMode in result) {
      result[this.currentMode]! += now - this.modeStartTime;
    }
    return result;
  }

  getReachCounts(): Record<string, number> {
    return { ...this.reachCounts };
  }

  getChainLengths(): number[] {
    const result = [...this.chainLengths];
    if (this.currentChainLength > 0) {
      result.push(this.currentChainLength);
    }
    return result;
  }
}
