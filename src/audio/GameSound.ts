import { onSoundChange, play, setOnFloor, startLoop } from './casinoAudio';
import type { Cue, LoopHandle } from './casinoAudio';
import { bridge } from '../utils/bridge';
import { GameState } from '../types/state';

type View = 'setup' | 'game' | 'history' | 'analysis';

/** Balls land on pins and in pockets faster than anyone can hear them apart. */
const SHORTEST_GAP_MS: Partial<Record<Cue, number>> = {
  pin: 85, // about 12 a second, however many balls are in play
  launch: 120,
  drop: 100,
  coins: 200,
  click: 80,
};
const DIAL_NOTCH = 0.05;

/**
 * What the machine sounds like. It only listens to the bridge, so the board,
 * the lottery and the economy know nothing about it. The board keeps running
 * behind the History and Analysis tabs; it is heard only on the Game tab.
 */
export class GameSound {
  private atTheMachine = false;
  private reels: LoopHandle | null = null;
  private reelsTurning = 0;
  private reached = false;
  private ballsWon = 0;
  private emptyTold = false;
  private dialNotch = 0;
  private lastPlayed = new Map<Cue, number>();

  constructor() {
    bridge.on('ball:launched', () => this.cue('launch'));
    bridge.on('ball:pin', () => this.cue('pin'));
    bridge.on('ball:lost', ({ reason }) => {
      if (reason === 'captured') this.cue('drop');
    });
    bridge.on('economy:updated', ({ ballsWon, ballsOwned }) => {
      if (ballsWon > this.ballsWon) this.cue('coins', ballsWon - this.ballsWon);
      this.ballsWon = ballsWon;
      if (ballsOwned > 0) this.emptyTold = false;
    });

    // The digits: the result is heard when the last one stops, never before
    bridge.on('spin:started', () => {
      this.reelsTurning = 3;
      this.reached = false;
      this.runReels();
    });
    bridge.on('reel:stopped', () => {
      this.reelsTurning = Math.max(0, this.reelsTurning - 1);
      if (this.reelsTurning === 0) this.stopReels();
      else this.reels?.set(this.reelsTurning / 3);
      this.cue('click');
    });
    bridge.on('spin:reach', () => {
      this.reached = true;
      this.cue('alert');
    });
    bridge.on('spin:result', ({ isJackpot, jackpotType }) => {
      this.reelsTurning = 0;
      this.stopReels();
      if (isJackpot) this.cue(jackpotType === 'koatari' ? 'win' : 'bigWin');
      else if (this.reached) this.cue('lose'); // an ordinary miss needs no comment
    });
    bridge.on('session:ended', () => {
      this.reelsTurning = 0;
      this.stopReels();
      this.cue('chips', 10);
    });
    bridge.on('mode:changed', ({ from, to }) => {
      if (from === GameState.PAYOUT && to === GameState.KAKUHEN) this.cue('alert'); // fever
    });

    bridge.on('economy:purchase:result', ({ success }) => {
      if (success) this.cue('coins', 30);
    });
    // Cashing out empties the tray on purpose: no "out of balls" for that
    bridge.on('economy:cashout', () => { this.emptyTold = true; });
    bridge.on('economy:cashout:result', ({ value }) => {
      if (value > 0) this.cue('chips', 10);
    });
    bridge.on('economy:empty', () => {
      if (!this.emptyTold) this.cue('lose');
      this.emptyTold = true;
    });

    bridge.on('dial:changed', ({ power }) => {
      const notch = Math.round(power / DIAL_NOTCH);
      if (notch !== this.dialNotch) this.cue('click');
      this.dialNotch = notch;
    });
    bridge.on('settings:speed', () => this.cue('button'));
    bridge.on('toggle:heatmap', () => this.cue('button'));

    // Switched on in mid-spin: pick the reels up again
    onSoundChange(() => this.runReels());
  }

  /** The visitor is looking at this view now. */
  setView(view: View): void {
    this.atTheMachine = view === 'game';
    setOnFloor(view === 'setup' || view === 'game');
    this.runReels();
  }

  private runReels(): void {
    this.stopReels();
    if (!this.atTheMachine || this.reelsTurning === 0) return;
    this.reels = startLoop('reel');
    this.reels.set(this.reelsTurning / 3);
  }

  private stopReels(): void {
    this.reels?.stop();
    this.reels = null;
  }

  private cue(cue: Cue, n?: number): void {
    if (!this.atTheMachine) return;
    const now = performance.now();
    if (now - (this.lastPlayed.get(cue) ?? -Infinity) < (SHORTEST_GAP_MS[cue] ?? 0)) return;
    this.lastPlayed.set(cue, now);
    play(cue, n);
  }
}
