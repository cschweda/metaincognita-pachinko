/**
 * What you can set out to leave with, and how that usually goes. Each figure
 * comes from 3,000 sessions of the real lottery, modes and payout rounds on the
 * measured board (tests/helpers/simulateSession), played until the goal or the
 * last yen. tests/economy/goals.test.ts plays some again and compares.
 */

/** Dial settings, best first, at Normal speed. */
export const AIMS = [
  { power: 0.6, label: 'the best this board allows' },
  { power: 0.5, label: 'a little short' },
  { power: 0.4, label: 'shorter still' },
] as const;

export interface Goal {
  yen: number;
  note: string;
  /** Chance of making it, for each of AIMS. The rest go broke. */
  make: readonly [number, number, number];
}

export const GOALS: readonly Goal[] = [
  { yen: 10_500, note: 'A little ahead', make: [0.323, 0.133, 0.029] },
  { yen: 11_000, note: 'A good night', make: [0.243, 0.069, 0.008] },
  { yen: 12_000, note: 'A very lucky one', make: [0.143, 0.022, 0.001] },
];
