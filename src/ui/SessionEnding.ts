import type { SessionSummary } from '../types/economy';
import { signedYen, yen } from './yen';

const title = (s: SessionSummary, goal: number | null): string => {
  if (goal !== null && s.left >= goal) return 'You made it';
  if (s.left > s.brought) return 'Home ahead';
  if (s.left === s.brought) return 'Home even';
  return s.left < 1000 ? 'Cleaned out' : 'Home, a little lighter';
};

/** The end of the session: how it went, and how much of that was the house. */
export function renderEnding(container: HTMLElement, s: SessionSummary, goal: number | null, onNew: () => void): void {
  const n = (count: number): string => count.toLocaleString('en-US');
  container.innerHTML = `
    <div class="ending-screen">
      <section class="ending print-card" aria-labelledby="ending-title" data-test="ending">
        <h2 id="ending-title" tabindex="-1">${title(s, goal)}</h2>
        <p class="ending-big">You brought ${yen(s.brought)} and left with <b data-test="left-with">${yen(s.left)}</b>.</p>
        <p>${n(s.ballsLaunched)} balls fired, ${n(s.spins)} ${s.spins === 1 ? 'draw' : 'draws'}, ${n(s.jackpots)} ${s.jackpots === 1 ? 'jackpot' : 'jackpots'}.</p>
        <dl>
          <div><dt>The exchange's cut: ${n(s.ballsBought)} balls at ¥4, worth ¥2.50 back</dt><dd data-test="gap">${signedYen(s.gapYen)}</dd></div>
          <div><dt>The machine's cut, on average for how you aimed*</dt><dd data-test="board">${signedYen(s.boardYen)}</dd></div>
          <div class="ending-sub"><dt>The house's cut</dt><dd data-test="house">${signedYen(s.gapYen + s.boardYen)}</dd></div>
          <div><dt>Your luck</dt><dd data-test="luck">${signedYen(s.luckYen)}</dd></div>
          <div class="ending-sum"><dt>How you did</dt><dd data-test="ending-net">${signedYen(s.left - s.brought)}</dd></div>
        </dl>
        <p>${s.luckYen > 0 ? 'Luck was on your side.' : s.luckYen < 0 ? 'Luck was against you.' : 'Luck came out even.'} It comes and goes. The house's cut comes out of every ball.</p>
        <p class="ending-note">* An estimate, from tens of thousands of balls fired at this board with every jackpot counted in.</p>
        <button type="button" class="btn-primary" data-test="new-session">New session</button>
      </section>
    </div>
  `;
  container.querySelector('[data-test="new-session"]')!.addEventListener('click', onNew);
  container.querySelector<HTMLElement>('#ending-title')!.focus();
}
