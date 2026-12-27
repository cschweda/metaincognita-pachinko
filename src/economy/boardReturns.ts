/**
 * What each ball brings back, measured by firing balls at the real board with
 * tests/helpers/simulateBoard: 28,000 at most dial settings at Normal speed and
 * 4,000 to 12,000 at the rest. tests/economy/goals.test.ts checks them again.
 * Turning the physics sliders (D) makes them wrong; the Speed buttons don't.
 */
export interface BoardReturn {
  closed: number;   // balls back per ball fired, payout gate shut
  spins: number;    // draws per ball fired
  open: number;     // balls back per ball fired, payout gate open
  /** Balls back per ball in the long run, with the real lottery, fever and payout rounds. */
  longRun: number;
}

export const DIAL_SETTINGS = [0.22, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] as const;

export const BOARD_RETURNS: { gravityY: number; atDial: BoardReturn[] }[] = [
  {
    gravityY: 0.45,
    atDial: [
      { closed: 0.445, spins: 0.073, open: 1.597, longRun: 0.488 },
      { closed: 0.584, spins: 0.105, open: 2.192, longRun: 0.664 },
      { closed: 0.692, spins: 0.125, open: 2.655, longRun: 0.807 },
      { closed: 0.759, spins: 0.138, open: 3.097, longRun: 0.905 },
      { closed: 0.786, spins: 0.154, open: 3.319, longRun: 0.967 },
      { closed: 0.717, spins: 0.129, open: 2.929, longRun: 0.857 },
      { closed: 0.639, spins: 0.117, open: 2.452, longRun: 0.741 },
      { closed: 0.543, spins: 0.096, open: 1.913, longRun: 0.602 },
      { closed: 0.351, spins: 0.052, open: 1.399, longRun: 0.377 },
    ],
  },
  {
    gravityY: 0.7,
    atDial: [
      { closed: 0.456, spins: 0.072, open: 1.82, longRun: 0.502 },
      { closed: 0.575, spins: 0.097, open: 2.154, longRun: 0.650 },
      { closed: 0.678, spins: 0.121, open: 2.583, longRun: 0.776 },
      { closed: 0.735, spins: 0.128, open: 2.99, longRun: 0.865 },
      { closed: 0.768, spins: 0.145, open: 3.27, longRun: 0.928 },
      { closed: 0.692, spins: 0.125, open: 2.957, longRun: 0.824 },
      { closed: 0.642, spins: 0.114, open: 2.451, longRun: 0.738 },
      { closed: 0.526, spins: 0.089, open: 2.07, longRun: 0.590 },
      { closed: 0.372, spins: 0.058, open: 1.544, longRun: 0.404 },
    ],
  },
  {
    gravityY: 1,
    atDial: [
      { closed: 0.458, spins: 0.07, open: 1.826, longRun: 0.503 },
      { closed: 0.55, spins: 0.089, open: 2.275, longRun: 0.623 },
      { closed: 0.656, spins: 0.112, open: 2.678, longRun: 0.762 },
      { closed: 0.706, spins: 0.114, open: 2.947, longRun: 0.828 },
      { closed: 0.748, spins: 0.143, open: 3.334, longRun: 0.928 },
      { closed: 0.635, spins: 0.109, open: 3.065, longRun: 0.764 },
      { closed: 0.633, spins: 0.106, open: 2.449, longRun: 0.724 },
      { closed: 0.511, spins: 0.076, open: 2.301, longRun: 0.577 },
      { closed: 0.417, spins: 0.063, open: 1.474, longRun: 0.451 },
    ],
  },
];

/** Where `x` falls among sorted `stops`: the stop below it, and how far on to the next. */
function between(stops: readonly number[], x: number): [index: number, share: number] {
  const last = stops.length - 1;
  if (x <= stops[0]!) return [0, 0];
  if (x >= stops[last]!) return [last - 1, 1];
  const index = stops.findIndex((stop, i) => i < last && x < stops[i + 1]!);
  return [index, (x - stops[index]!) / (stops[index + 1]! - stops[index]!)];
}

/** Balls one ball brings back on average, jackpots included, at this dial setting and speed. */
export function longRunReturn(power: number, gravityY: number): number {
  const [d, dialShare] = between(DIAL_SETTINGS, power);
  const [g, gravityShare] = between(BOARD_RETURNS.map(r => r.gravityY), gravityY);
  const at = (row: number): number => {
    const { atDial } = BOARD_RETURNS[row]!;
    return atDial[d]!.longRun + (atDial[d + 1]!.longRun - atDial[d]!.longRun) * dialShare;
  };
  return at(g) + (at(g + 1) - at(g)) * gravityShare;
}
