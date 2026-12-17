import type { SpinResult } from './SpinResult';
import { JACKPOT_ODDS } from '../utils/constants';

export interface LotteryConfig {
  jackpotOdds: number;       // e.g. 319 meaning 1/319
  koatariRate: number;       // probability of koatari vs full jackpot
  reachRate: number;         // probability of reach on non-jackpot
  superReachRate: number;    // probability of super reach given reach
  premiumReachRate: number;  // probability of premium reach given reach
}

const HIGH_SPEC: LotteryConfig = {
  jackpotOdds: JACKPOT_ODDS,
  koatariRate: 0.10,
  reachRate: 0.30,
  superReachRate: 0.25,
  premiumReachRate: 0.05,
};

/** A spin before the odds it was judged at are attached. */
type SpinOutcome = Omit<SpinResult, 'oddsMultiplier'>;

export class LotteryEngine {
  private config: LotteryConfig;
  private queue: number[] = [];  // the number each ball drew on entry, 0..1
  private static readonly MAX_QUEUE = 4;
  private totalSpins = 0;
  private totalJackpots = 0;

  constructor(config?: LotteryConfig) {
    this.config = config ?? HIGH_SPEC;
  }

  /**
   * Queue a spin. Returns true if queued, false if queue is full.
   * The ball draws its random number now, as on a real machine; whether that
   * number wins is judged against the odds in force when the spin starts.
   */
  queueSpin(): boolean {
    if (this.queue.length >= LotteryEngine.MAX_QUEUE) {
      return false;
    }
    this.queue.push(Math.random());
    return true;
  }

  /** Judge the next queued ball at the current odds. Null when the queue is empty. */
  dequeue(oddsMultiplier = 1): SpinResult | null {
    const draw = this.queue.shift();
    if (draw === undefined) return null;

    const isJackpot = draw < oddsMultiplier / this.config.jackpotOdds;
    this.totalSpins++;
    if (isJackpot) this.totalJackpots++;
    const result = isJackpot ? this.createJackpotResult() : this.createNonJackpotResult();
    return { ...result, oddsMultiplier };
  }

  getQueueLength(): number {
    return this.queue.length;
  }

  getTotalSpins(): number {
    return this.totalSpins;
  }

  getTotalJackpots(): number {
    return this.totalJackpots;
  }

  private createJackpotResult(): SpinOutcome {
    const isKoatari = Math.random() < this.config.koatariRate;
    const matchValue = Math.floor(Math.random() * 10);

    // Select reach type for jackpot — weighted toward premium
    const reachType = this.selectJackpotReachType();

    return {
      isJackpot: true,
      jackpotType: isKoatari ? 'koatari' : 'full',
      reelValues: [matchValue, matchValue, matchValue],
      reachType,
    };
  }

  private createNonJackpotResult(): SpinOutcome {
    const hasReach = Math.random() < this.config.reachRate;

    if (hasReach) {
      return this.createReachResult();
    } else {
      return this.createPlainResult();
    }
  }

  private createReachResult(): SpinOutcome {
    // Two reels match, third doesn't
    const matchValue = Math.floor(Math.random() * 10);
    let thirdValue: number;
    do {
      thirdValue = Math.floor(Math.random() * 10);
    } while (thirdValue === matchValue);

    const reachType = this.selectNonJackpotReachType();

    return {
      isJackpot: false,
      reelValues: [matchValue, matchValue, thirdValue],
      reachType,
    };
  }

  private createPlainResult(): SpinOutcome {
    // No matches — all three different
    const v1 = Math.floor(Math.random() * 10);
    let v2: number;
    do { v2 = Math.floor(Math.random() * 10); } while (v2 === v1);
    let v3: number;
    do { v3 = Math.floor(Math.random() * 10); } while (v3 === v1 || v3 === v2);

    return {
      isJackpot: false,
      reelValues: [v1, v2, v3],
      reachType: 'none',
    };
  }

  /**
   * Jackpot reach type — weighted toward premium/super for higher conversion rate feel.
   * 10% normal, 35% super, 55% premium
   */
  private selectJackpotReachType(): 'normal' | 'super' | 'premium' {
    const roll = Math.random();
    if (roll < 0.10) return 'normal';
    if (roll < 0.45) return 'super';
    return 'premium';
  }

  /**
   * Non-jackpot reach type — weighted toward normal (most reaches don't pay).
   * High Spec: 70% normal, 25% super, 5% premium
   */
  private selectNonJackpotReachType(): 'normal' | 'super' | 'premium' {
    const roll = Math.random();
    if (roll < this.config.superReachRate) return 'super';
    if (roll < this.config.superReachRate + this.config.premiumReachRate) return 'premium';
    return 'normal';
  }
}
