export interface BallEconomyState {
  ballsOwned: number;
  ballsInPlay: number;
  ballsLaunched: number;
  ballsLost: number;
  ballsWon: number;
}

export interface SessionStats {
  // Economy
  yenBrought: number;          // what you came with, plus any practice money added
  ballsPurchased: number;      // total balls bought
  yenSpent: number;            // total virtual yen spent (ballsPurchased * 4)
  yenValue: number;            // current ball value at exchange rate (ballsOwned * 2.5)
  yenCashedOut: number;        // yen received for exchanged balls
  netYen: number;              // yenValue + yenCashedOut - yenSpent

  // Lottery
  totalSpins: number;
  totalJackpots: number;
  totalReaches: number;
  jackpotRate: number;         // totalJackpots / totalSpins
  expectedJackpotRate: number; // mean of the odds in force on each spin played
  longestDrought: number;      // most spins without a jackpot, including the current run
  currentDrought: number;      // spins since last jackpot

  // Timing
  sessionStartTime: number;    // ms timestamp
  sessionDuration: number;     // ms elapsed
  burnRate: number;            // balls lost per minute (rolling)
  netBurnRate: number;         // balls lost minus balls won, per minute (negative = gaining)

  // Mode tracking
  kakuhenOddsMultiplier?: number;
  kakuhenSpinsRemaining?: number;
  kakuhenChainDepth?: number;
  jitanSpinsRemaining?: number;
  jitanSpeedMultiplier?: number;

  // Lifetime (persisted across sessions)
  lifetimeSessions: number;
  lifetimeBallsPurchased: number;
  lifetimeYenSpent: number;
  lifetimeJackpots: number;
  lifetimeSpins: number;
}

/** What the money bar shows. */
export interface MoneyState {
  money: number;               // balance plus the tray at the exchange rate
  brought: number;
  ballsLaunched: number;
  ballsInPlay: number;
  broke: boolean;              // no balls, none in play, and too little to buy more
}

/** The session, settled: brought + gapYen + boardYen + luckYen = left. */
export interface SessionSummary {
  brought: number;
  left: number;
  ballsBought: number;
  ballsLaunched: number;
  spins: number;
  jackpots: number;
  gapYen: number;              // bought at ¥4, exchanged at ¥2.50 (never positive)
  boardYen: number;            // what the balls fired lose on average (never positive)
  luckYen: number;             // everything else
}

export const BALL_COST_YEN = 4;          // ¥4 per ball (purchase price)
export const BALL_EXCHANGE_YEN = 2.5;    // ¥2.5 per ball (exchange/cash-out value)
export const PURCHASE_BATCH_SIZE = 250;  // 250 balls per purchase
export const PURCHASE_BATCH_COST = BALL_COST_YEN * PURCHASE_BATCH_SIZE; // ¥1,000
export const STARTING_BALANCE_YEN = 10000; // ¥10,000 starting virtual balance
/** All the money in hand before the first ball: the first 250 are already bought. */
export const STARTING_MONEY_YEN = STARTING_BALANCE_YEN - PURCHASE_BATCH_COST + PURCHASE_BATCH_SIZE * BALL_EXCHANGE_YEN;
