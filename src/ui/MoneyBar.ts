import { bridge } from '../utils/bridge';
import type { MoneyState } from '../types/economy';
import { STARTING_BALANCE_YEN, STARTING_MONEY_YEN } from '../types/economy';
import { yen } from './yen';

/**
 * What you have, what you're after, and the way home. It moves only when balls
 * do. A jackpot pays through the gate after the digits stop, so nothing here
 * tells a result early.
 */
export class MoneyBar {
  private state: MoneyState = {
    money: STARTING_MONEY_YEN, brought: STARTING_BALANCE_YEN, ballsLaunched: 0, ballsInPlay: 0, broke: false,
  };
  private goal: number | null = null;
  private announced = '';      // the last message read out, so it isn't read again
  private stayed = false;      // the goal was met and the player chose to keep playing
  private leaving = false;
  private shown = '';          // which of the middle parts is on the page

  constructor(private readonly container: HTMLElement) {
    container.innerHTML = `
      <section class="money-bar" aria-label="Your money">
        <p class="money-have"><span>You have</span> <b data-test="money"></b></p>
        <div class="money-middle"></div>
        <p class="money-net"><span data-test="net-word"></span> <b data-test="net"></b></p>
        <button type="button" class="money-btn" data-test="go-home"></button>
        <p class="visually-hidden" role="status"></p>
      </section>
    `;
    this.find('[data-test="go-home"]').addEventListener('click', () => this.leave(!this.leaving));
    this.middle.addEventListener('click', (e) => {
      const action = (e.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset['action'];
      if (action === 'home') this.leave(true);
      if (action === 'stay') { this.stayed = true; this.render(); }
      if (action === 'add') bridge.emit({ type: 'economy:addMoney' });
    });
    bridge.on('money:updated', (state) => {
      this.state = state;
      this.render();
    });
    this.render();
  }

  setGoal(goal: number | null): void {
    this.goal = goal;
    this.render();
  }

  private find<T extends HTMLElement>(selector: string): T {
    return this.container.querySelector<T>(selector)!;
  }

  private get middle(): HTMLElement { return this.find('.money-middle'); }

  private leave(leaving: boolean): void {
    this.leaving = leaving;
    bridge.emit({ type: 'session:leaving', data: { leaving } });
    this.render();
  }

  private render(): void {
    const { money, brought, ballsLaunched, broke } = this.state;
    const net = money - brought;
    this.find('[data-test="money"]').textContent = yen(money);
    this.find('[data-test="net-word"]').textContent = net < 0 ? 'Down' : net > 0 ? 'Up' : 'Even';
    this.find('[data-test="net"]').textContent = net === 0 ? '' : yen(net);

    const part = this.leaving ? 'leaving'
      : broke ? (this.goal === null ? 'practice-broke' : 'broke')
      : this.goal === null ? 'practice'
      : money >= this.goal && !this.stayed ? 'made'
      : 'goal';
    if (part !== this.shown) {
      this.shown = part;
      this.middle.innerHTML = this.middleHtml(part);
      if (['leaving', 'broke', 'practice-broke', 'made'].includes(part) && this.announced !== part) {
        this.announced = part;
        this.find('[role="status"]').textContent = this.middle.querySelector('p')!.textContent;
      }
    }
    if (part === 'goal') {
      const share = Math.max(0, Math.min(100, money / this.goal! * 100));
      const track = this.find('.money-track');
      track.setAttribute('aria-valuenow', String(Math.round(share)));
      track.querySelector<HTMLElement>('i')!.style.width = `${share}%`;
    }

    const home = this.find<HTMLButtonElement>('[data-test="go-home"]');
    home.textContent = this.leaving ? 'Stay after all' : 'Go home';
    home.disabled = ballsLaunched === 0;
    home.hidden = part === 'made' || part === 'broke'; // offered in the message instead
  }

  private middleHtml(part: string): string {
    const go = '<button type="button" class="money-btn money-btn-main" data-action="home">Go home</button>';
    switch (part) {
      case 'leaving':
        return '<p>Letting the last balls fall…</p>';
      case 'broke':
        return `<p><b>That was the last of it.</b> There isn't enough left for more balls.</p>${go}`;
      case 'practice-broke':
      case 'practice':
        return `<p>${part === 'practice' ? 'Practice' : 'Out of balls and money'}</p>
          <button type="button" class="money-btn" data-action="add">Add ¥10,000</button>`;
      case 'made':
        return `<p><b>You made it.</b> That's the ${yen(this.goal!)} you came for.</p>${go}
          <button type="button" class="money-btn" data-action="stay">Keep playing</button>`;
      default:
        return `<p>Goal <b>${yen(this.goal!)}</b></p>
          <div class="money-track" role="progressbar" aria-label="Progress to your goal" aria-valuemin="0" aria-valuemax="100">
            <i></i><u style="left: ${STARTING_BALANCE_YEN / this.goal! * 100}%" title="What you brought"></u>
          </div>`;
    }
  }
}

