import type { PhysicsTuning } from '../types/physics';
import { DEFAULT_TUNING } from '../types/physics';

const listeners = new Set<() => void>();

// Mutable runtime tuning — modified by the dev panel
let currentTuning: PhysicsTuning = { ...DEFAULT_TUNING };

export function getTuning(): Readonly<PhysicsTuning> {
  return currentTuning;
}

export function setTuning(partial: Partial<PhysicsTuning>): void {
  currentTuning = { ...currentTuning, ...partial };
  notify();
}

export function resetTuning(): void {
  currentTuning = { ...DEFAULT_TUNING };
  notify();
}

/** Run `listener` after every tuning change. Returns a function that stops it. */
export function onTuningChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify(): void {
  for (const listener of listeners) listener();
}
