import type { BallEconomyState, SessionStats, SessionSummary } from '../types/economy';
import {
  BALL_COST_YEN, BALL_EXCHANGE_YEN,
  PURCHASE_BATCH_SIZE, PURCHASE_BATCH_COST,
  STARTING_BALANCE_YEN,
} from '../types/economy';
import { bridge } from '../utils/bridge';
import { JACKPOT_ODDS } from '../utils/constants';

const STORAGE_KEY = 'pachinko_lifetime_stats';
const NORMAL_SPIN_PAYOUT = 3;
export const PAYOUT_BALLS_PER_ENTRY = 15;

interface LifetimeStats {
  sessions: number;
  ballsPurchased: number;
  yenSpent: number;
  jackpots: number;
  spins: number;
}

export class BallEconomy {
  private state: BallEconomyState;
  private stats: SessionStats;
  private burnWindow: number[] = [];  // timestamps of recent ball losses for burn rate
  private winWindow: { time: number; balls: number }[] = [];
  private expectedBallsBack = 0;      // sum of each fired ball's average return
  private expectedJackpots = 0;       // sum of each played spin's jackpot probability

  constructor() {
    const lifetime = this.loadLifetime();

    this.state = {
      ballsOwned: PURCHASE_BATCH_SIZE,
      ballsInPlay: 0,
      ballsLaunched: 0,
      ballsLost: 0,
      ballsWon: 0,
    };

    this.stats = {
      yenBrought: STARTING_BALANCE_YEN,
      ballsPurchased: PURCHASE_BATCH_SIZE,
      yenSpent: PURCHASE_BATCH_COST,
      yenValue: 0,
      yenCashedOut: 0,
      netYen: -PURCHASE_BATCH_COST,

      totalSpins: 0,
      totalJackpots: 0,
      totalReaches: 0,
      jackpotRate: 0,
      expectedJackpotRate: 1 / JACKPOT_ODDS,
      longestDrought: 0,
      currentDrought: 0,

      sessionStartTime: Date.now(),
      sessionDuration: 0,
      burnRate: 0,
      netBurnRate: 0,

      lifetimeSessions: lifetime.sessions + 1,
      lifetimeBallsPurchased: lifetime.ballsPurchased + PURCHASE_BATCH_SIZE,
      lifetimeYenSpent: lifetime.yenSpent + PURCHASE_BATCH_COST,
      lifetimeJackpots: lifetime.jackpots,
      lifetimeSpins: lifetime.spins,
    };

    this.saveLifetime();
  }

  // ---- Ball operations ----

  /** `expectedReturn`: balls this one brings back on average, to tell the house's cut from luck. */
  launch(expectedReturn = 0): boolean {
    if (this.state.ballsOwned <= 0) return false;
    this.state.ballsOwned--;
    this.state.ballsInPlay++;
    this.state.ballsLaunched++;
    this.expectedBallsBack += expectedReturn;
    this.emitUpdate();
    return true;
  }

  lose(): void {
    this.state.ballsInPlay = Math.max(0, this.state.ballsInPlay - 1);
    this.state.ballsLost++;
    this.burnWindow.push(Date.now());
    this.emitUpdate();
  }

  awardChakkerPayout(): void {
    this.awardBalls(NORMAL_SPIN_PAYOUT);
  }

  awardPayoutGateEntry(): void {
    this.awardBalls(PAYOUT_BALLS_PER_ENTRY);
  }

  awardBalls(count: number): void {
    this.state.ballsOwned += count;
    this.state.ballsWon += count;
    this.winWindow.push({ time: Date.now(), balls: count });
    this.emitUpdate();
  }

  // ---- Purchasing ----

  /** Buy 250 balls for ¥1,000. Returns false if insufficient balance. */
  purchaseBalls(): boolean {
    if (!this.canPurchase()) {
      bridge.emit({ type: 'economy:purchase:result', data: { success: false, balls: 0 } });
      return false;
    }

    this.state.ballsOwned += PURCHASE_BATCH_SIZE;
    this.stats.ballsPurchased += PURCHASE_BATCH_SIZE;
    this.stats.yenSpent += PURCHASE_BATCH_COST;
    this.stats.lifetimeBallsPurchased += PURCHASE_BATCH_SIZE;
    this.stats.lifetimeYenSpent += PURCHASE_BATCH_COST;

    this.saveLifetime();
    bridge.emit({ type: 'economy:purchase:result', data: { success: true, balls: PURCHASE_BATCH_SIZE } });
    this.emitUpdate();
    return true;
  }

  /** How much virtual yen remains to spend. */
  getBalance(): number {
    return this.stats.yenBrought - this.stats.yenSpent + this.stats.yenCashedOut;
  }

  canPurchase(): boolean {
    return this.getBalance() >= PURCHASE_BATCH_COST;
  }

  /** Practice only: another ¥10,000 in your pocket. */
  addMoney(): void {
    this.stats.yenBrought += STARTING_BALANCE_YEN;
    this.emitUpdate();
  }

  /** Everything you have: the balance, and the tray at what the exchange pays. */
  getMoney(): number {
    return this.getBalance() + Math.floor(this.state.ballsOwned * BALL_EXCHANGE_YEN);
  }

  /** The session as it stands, with the house's part told apart from luck. */
  summary(): SessionSummary {
    const { yenBrought, ballsPurchased, totalSpins, totalJackpots } = this.stats;
    const { ballsLaunched } = this.state;
    const left = this.getMoney();
    const gapYen = -Math.round(ballsPurchased * (BALL_COST_YEN - BALL_EXCHANGE_YEN));
    const boardYen = -Math.round((ballsLaunched - this.expectedBallsBack) * BALL_EXCHANGE_YEN);
    return {
      brought: yenBrought,
      left,
      ballsBought: ballsPurchased,
      ballsLaunched,
      spins: totalSpins,
      jackpots: totalJackpots,
      gapYen,
      boardYen,
      luckYen: left - yenBrought - gapYen - boardYen,
    };
  }

  // ---- Cash out ----

  /** Exchange the tray's balls for yen, credited to the balance. Returns the yen received. */
  cashOut(): number {
    const value = Math.floor(this.state.ballsOwned * BALL_EXCHANGE_YEN);
    this.state.ballsOwned = 0;
    this.stats.yenCashedOut += value;
    this.saveLifetime();
    this.emitUpdate();
    return value;
  }

  // ---- Spin tracking ----

  /** oddsMultiplier is the boost in force for this spin (10 during fever). */
  recordSpin(isJackpot: boolean, isReach: boolean, oddsMultiplier = 1): void {
    this.stats.totalSpins++;
    this.expectedJackpots += oddsMultiplier / JACKPOT_ODDS;
    this.stats.expectedJackpotRate = this.expectedJackpots / this.stats.totalSpins;
    this.stats.lifetimeSpins++;

    if (isReach) this.stats.totalReaches++;

    if (isJackpot) {
      this.stats.totalJackpots++;
      this.stats.lifetimeJackpots++;
      this.stats.currentDrought = 0;
    } else {
      this.stats.currentDrought++;
      this.stats.longestDrought = Math.max(this.stats.longestDrought, this.stats.currentDrought);
    }

    this.stats.jackpotRate = this.stats.totalSpins > 0
      ? this.stats.totalJackpots / this.stats.totalSpins
      : 0;

    this.saveLifetime();
    this.emitUpdate();
  }

  // ---- Stats ----

  getState(): Readonly<BallEconomyState> {
    return this.state;
  }

  getStats(): SessionStats {
    // Update computed fields
    this.stats.sessionDuration = Date.now() - this.stats.sessionStartTime;
    this.stats.yenValue = Math.floor(this.state.ballsOwned * BALL_EXCHANGE_YEN);
    this.stats.netYen = this.stats.yenValue + this.stats.yenCashedOut - this.stats.yenSpent;
    this.updateBurnRates();
    return this.stats;
  }

  canLaunch(): boolean {
    return this.state.ballsOwned > 0;
  }

  isExhausted(): boolean {
    return this.state.ballsOwned <= 0 && this.state.ballsInPlay <= 0;
  }

  // ---- Burn rate (balls lost per minute, rolling 2-minute window) ----

  private updateBurnRates(): void {
    const now = Date.now();
    const windowMs = 120000; // 2 minutes
    this.burnWindow = this.burnWindow.filter(t => now - t < windowMs);
    this.winWindow = this.winWindow.filter(w => now - w.time < windowMs);

    const start = Math.min(this.burnWindow[0] ?? now, this.winWindow[0]?.time ?? now);
    const minutes = (now - start) / 60000;
    if (this.burnWindow.length < 2 || minutes <= 0) {
      this.stats.burnRate = 0;
      this.stats.netBurnRate = 0;
      return;
    }
    const lost = this.burnWindow.length;
    const won = this.winWindow.reduce((sum, w) => sum + w.balls, 0);
    this.stats.burnRate = Math.round(lost / minutes);
    this.stats.netBurnRate = Math.round((lost - won) / minutes);
  }

  // ---- Persistence ----

  private loadLifetime(): LifetimeStats {
    let saved: Partial<Record<keyof LifetimeStats, unknown>> = {};
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
      if (typeof parsed === 'object' && parsed !== null) saved = parsed;
    } catch { /* storage unavailable or corrupt: start from zero */ }

    // Anyone can edit localStorage, and older versions may lack a field
    const count = (value: unknown): number =>
      typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
    return {
      sessions: count(saved.sessions),
      ballsPurchased: count(saved.ballsPurchased),
      yenSpent: count(saved.yenSpent),
      jackpots: count(saved.jackpots),
      spins: count(saved.spins),
    };
  }

  private saveLifetime(): void {
    try {
      const data: LifetimeStats = {
        sessions: this.stats.lifetimeSessions,
        ballsPurchased: this.stats.lifetimeBallsPurchased,
        yenSpent: this.stats.lifetimeYenSpent,
        jackpots: this.stats.lifetimeJackpots,
        spins: this.stats.lifetimeSpins,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch { /* ignore */ }
  }

  /** Tell the panels where things stand. */
  announce(): void {
    this.emitUpdate();
  }

  private emitUpdate(): void {
    bridge.emit({ type: 'economy:updated', data: { ...this.state } });
    bridge.emit({ type: 'economy:ballsRemaining', data: { remaining: this.state.ballsOwned } });
    bridge.emit({
      type: 'money:updated',
      data: {
        money: this.getMoney(),
        brought: this.stats.yenBrought,
        ballsLaunched: this.state.ballsLaunched,
        ballsInPlay: this.state.ballsInPlay,
        broke: this.isExhausted() && !this.canPurchase(),
      },
    });
    if (this.isExhausted()) {
      bridge.emit({ type: 'economy:empty' });
    }
  }
}
