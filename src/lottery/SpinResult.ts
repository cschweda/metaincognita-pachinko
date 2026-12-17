export interface SpinResult {
  isJackpot: boolean;
  jackpotType?: 'full' | 'koatari';
  reelValues: [number, number, number];
  reachType: 'none' | 'normal' | 'super' | 'premium';
  /** Odds boost this spin was judged at (10 during fever, otherwise 1). */
  oddsMultiplier: number;
}
