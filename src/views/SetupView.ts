import { longRunReturn } from '../economy/boardReturns';
import { AIMS, GOALS } from '../economy/goals';
import { DEFAULT_TUNING } from '../types/physics';
import { BALL_COST_YEN, STARTING_BALANCE_YEN, STARTING_MONEY_YEN } from '../types/economy';
import { yen } from '../ui/yen';

export type SessionState = 'new' | 'playing' | 'over';

const GOAL_KEY = 'pachinko_goal';
const percent = (share: number): string => share > 0 && share < 0.01 ? 'under 1%' : share > 0.99 && share < 1 ? 'over 99%' : `${Math.round(share * 100)}%`;

/** An hour of steady firing: the balls that don't come back, at what new ones cost. To the nearest ¥100. */
const hourCost = (power: number): string => {
  const balls = 3_600_000 / DEFAULT_TUNING.launchInterval;
  return yen(Math.round(balls * (1 - longRunReturn(power, DEFAULT_TUNING.gravityY)) * BALL_COST_YEN / 100) * 100);
};

export class SetupView {
  private goal: number | null = GOALS[0]!.yen;
  private state: SessionState = 'new';

  constructor(
    private readonly container: HTMLElement,
    private readonly onStart: () => void,
    private readonly onNewSession: () => void,
  ) {
    this.goal = this.remembered();
    this.render();
  }

  /** What to leave with, or null for practice. */
  getGoal(): number | null {
    return this.goal;
  }

  private remembered(): number | null {
    try {
      const saved = localStorage.getItem(GOAL_KEY);
      if (saved === 'practice') return null;
      if (GOALS.some(g => String(g.yen) === saved)) return Number(saved);
    } catch { /* storage unavailable */ }
    return GOALS[0]!.yen;
  }

  private choose(goal: number | null): void {
    this.goal = goal;
    try { localStorage.setItem(GOAL_KEY, goal === null ? 'practice' : String(goal)); } catch { /* ignore */ }
    this.renderOdds();
  }

  private render(): void {
    const choice = (goal: number | null, name: string, note: string): string => `
      <label class="goal-choice">
        <input type="radio" name="goal" value="${goal ?? 'practice'}"${goal === this.goal ? ' checked' : ''}>
        <span><b>${name}</b> ${note}</span>
      </label>`;
    this.container.innerHTML = `
      <div class="setup-screen">
        <div class="setup-content print-card">
          <div class="setup-intro">
            <span class="seal" aria-hidden="true">パチンコ</span>
            <h1 class="setup-title">PachinkoParlor</h1>
            <p>Real ball physics, a hidden lottery, and ¥${STARTING_BALANCE_YEN.toLocaleString('en-US')} of pretend money.</p>
            <p class="text-dim"><i>The pins are physics. The payoff is predetermined.</i></p>
          </div>

          <fieldset class="setup-goals">
            <legend>What do you want to leave with?</legend>
            ${GOALS.map(g => choice(g.yen, yen(g.yen), g.note)).join('')}
            ${choice(null, 'Just practice', 'No goal, money on tap')}
          </fieldset>

          <div class="setup-start">
            <p class="setup-bring">You bring <b>${yen(STARTING_BALANCE_YEN)}</b></p>
            <div id="setup-odds" aria-live="polite"></div>
            <button id="start-btn" class="btn-primary">Start playing &rarr;</button>
            <p>Your first 250 balls cost ¥1,000, and the exchange would give ¥625 back, so you sit down with ${yen(STARTING_MONEY_YEN)}. An hour of firing then costs about ${hourCost(AIMS[0].power)} on average at 60%, and ${hourCost(AIMS[2].power)} at 40%.</p>
            <p id="setup-note"></p>
            <p class="setup-disclaimer">Play money only. Nothing here can be bought or cashed in.</p>
          </div>
        </div>
      </div>
    `;
    this.container.querySelectorAll<HTMLInputElement>('[name="goal"]').forEach((input) => {
      input.addEventListener('change', () => this.choose(input.value === 'practice' ? null : Number(input.value)));
    });
    this.container.querySelector('#start-btn')!.addEventListener('click', () => {
      if (this.state === 'over') this.onNewSession();
      else this.onStart();
    });
    this.renderOdds();
  }

  private renderOdds(): void {
    const goal = GOALS.find(g => g.yen === this.goal);
    this.container.querySelector('#setup-odds')!.innerHTML = `
      ${goal ? `
      <table class="odds-table" data-test="goal-odds">
        <thead><tr><th scope="col">Dial set at</th><th scope="col">You make ${yen(goal.yen)}</th><th scope="col">You go broke</th></tr></thead>
        <tbody>${AIMS.map((aim, i) => `
          <tr><th scope="row">${Math.round(aim.power * 100)}% <small>${aim.label}</small></th><td>${percent(goal.make[i]!)}</td><td>${percent(1 - goal.make[i]!)}</td></tr>`).join('')}
        </tbody>
      </table>` : '<p>Fire balls, try the dial, watch the odds.</p>'}`;
    this.container.querySelector('#setup-note')!.textContent = goal
      ? 'The chances are estimates, from thousands of simulated sessions that go on until one or the other. That usually takes three to seven hours of firing. You can go home whenever you like.'
      : '';
  }

  show(state: SessionState): void {
    this.state = state;
    const label = { new: 'Start playing', playing: 'Back to the machine', over: 'New session' }[state];
    this.container.querySelector('#start-btn')!.innerHTML = `${label} &rarr;`;
    // The goal is set before a session, never during one
    this.container.querySelector<HTMLFieldSetElement>('.setup-goals')!.disabled = state === 'playing';
    this.container.style.display = 'block';
  }

  hide(): void {
    this.container.style.display = 'none';
  }
}
