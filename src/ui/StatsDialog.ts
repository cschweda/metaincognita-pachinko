import { bridge } from '../utils/bridge';
import type { BallEconomyState, SessionStats } from '../types/economy';
import { InfoDialog } from './InfoDialog';

const yen = (n: number): string => `¥${Math.round(Math.abs(n)).toLocaleString()}`;
const plural = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** The session in plain words: the money, the balls, and what the lottery did. */
export class StatsDialog {
  private readonly dialog = new InfoDialog('stats', 'This session');
  private balls: BallEconomyState | null = null;
  private stats: SessionStats | null = null;

  constructor() {
    bridge.on('economy:updated', (d) => { this.balls = d; });
    bridge.on('stats:updated', (d) => {
      this.stats = d;
      if (this.dialog.isOpen) this.render();
    });
  }

  open(byPointer: boolean): void {
    this.render();
    this.dialog.open(byPointer);
  }

  private render(): void {
    const { balls, stats } = this;
    if (!balls || !stats || balls.ballsLaunched === 0) {
      this.dialog.body.innerHTML = '<p data-test="stats-empty">No balls fired yet. Fire a few, and they show up here.</p>';
      return;
    }
    const back = stats.yenValue + stats.yenCashedOut;
    const net = back - stats.yenSpent;
    const perSpin = stats.totalSpins > 0 ? Math.round(balls.ballsLaunched / stats.totalSpins) : null;
    this.dialog.body.innerHTML = `
      <dl class="stats-totals">
        <div><dt>Spent</dt><dd data-test="stats-spent">${yen(stats.yenSpent)}</dd></div>
        <div><dt>Worth now</dt><dd data-test="stats-back">${yen(back)}</dd></div>
        <div><dt>Overall</dt><dd data-test="stats-net" class="${net < 0 ? 'text-red' : 'text-green'}">${net < 0 ? '−' : net > 0 ? '+' : ''}${yen(net)}</dd></div>
      </dl>
      <p>You fired <strong>${plural(balls.ballsLaunched, 'ball')}</strong> and the machine paid <strong>${balls.ballsWon.toLocaleString()}</strong> back.
        Unfired balls are counted at ¥2.50, what the exchange pays, though they cost ¥4. That gap is why you start behind.</p>
      <p>${perSpin === null
        ? 'No ball has reached the torii gate yet, so there has been no draw.'
        : `<strong>${plural(stats.totalSpins, 'draw')}</strong> so far, one for every ${plural(perSpin, 'ball')} fired.
           ${plural(stats.totalReaches, 'reach', 'reaches')}, ${plural(stats.totalJackpots, 'jackpot')}.`}</p>
      ${stats.totalSpins === 0 ? '' : `<p>A jackpot comes about once in 319 draws, and 1 in 32 during a fever. The last ${plural(stats.currentDrought, 'draw')} without one ${stats.currentDrought === 1 ? 'does' : 'do'} not bring it closer.</p>`}
    `;
  }
}
