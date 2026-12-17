export type JackpotType = 'full' | 'koatari';

interface Schedule {
  rounds: number;
  roundMs: number;
  openFromMs: number;   // pause before the gate reopens (skipped in round 1)
  openUntilMs: number;
}

const SCHEDULES: Record<JackpotType, Schedule> = {
  full:    { rounds: 10, roundMs: 8000, openFromMs: 500, openUntilMs: 8000 },
  koatari: { rounds: 2,  roundMs: 2000, openFromMs: 0,   openUntilMs: 800 },
};

export function payoutRounds(type: JackpotType): number {
  return SCHEDULES[type].rounds;
}

export function roundDurationMs(type: JackpotType): number {
  return SCHEDULES[type].roundMs;
}

/** Whether the payout gate is open `elapsedMs` into a round (rounds count from 1). */
export function isGateOpenAt(type: JackpotType, round: number, elapsedMs: number): boolean {
  const { openFromMs, openUntilMs } = SCHEDULES[type];
  return elapsedMs >= (round === 1 ? 0 : openFromMs) && elapsedMs < openUntilMs;
}
