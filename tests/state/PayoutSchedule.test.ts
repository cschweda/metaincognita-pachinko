import { describe, it, expect } from 'vitest';
import { payoutRounds, roundDurationMs, isGateOpenAt } from '../../src/state/PayoutSchedule';

describe('PayoutSchedule', () => {
  it('a full jackpot is 10 long rounds, a koatari 2 short ones', () => {
    expect([payoutRounds('full'), roundDurationMs('full')]).toEqual([10, 8000]);
    expect([payoutRounds('koatari'), roundDurationMs('koatari')]).toEqual([2, 2000]);
  });

  it('a full jackpot opens at once, then pauses briefly between rounds', () => {
    expect(isGateOpenAt('full', 1, 0)).toBe(true);
    expect(isGateOpenAt('full', 2, 100)).toBe(false);
    expect(isGateOpenAt('full', 2, 600)).toBe(true);
  });

  it('every koatari round opens for the same brief window (regression: round 2 stayed open)', () => {
    for (const round of [1, 2]) {
      expect(isGateOpenAt('koatari', round, 100)).toBe(true);
      expect(isGateOpenAt('koatari', round, 900)).toBe(false);
      expect(isGateOpenAt('koatari', round, 1900)).toBe(false);
    }
  });
});
