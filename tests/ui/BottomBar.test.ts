// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BottomBar } from '../../src/ui/BottomBar';
import { isDialogOpen } from '../../src/ui/InfoDialog';
import { bridge } from '../../src/utils/bridge';
import type { SessionStats } from '../../src/types/economy';

// jsdom has the element but not its methods
HTMLDialogElement.prototype.showModal = function () { this.open = true; };
HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new Event('close'));
};

const onNavigate = vi.fn();
const press = (id: string) => (document.querySelector(`[data-item="${id}"]`) as HTMLButtonElement).click();
const dialog = (id: string) => document.querySelector(`[data-test="${id}-dialog"]`) as HTMLDialogElement;
const text = (test: string) => document.querySelector(`[data-test="${test}"]`)?.textContent;

beforeEach(() => {
  document.body.innerHTML = '<footer id="bottom-bar"></footer>';
  onNavigate.mockClear();
  new BottomBar(document.getElementById('bottom-bar')!, onNavigate);
});

describe('Stats', () => {
  it('opens over the page, says so when nothing has happened, and holds the game keys', () => {
    press('stats');
    expect(onNavigate).not.toHaveBeenCalled();
    expect(text('stats-empty')).toContain('No balls fired yet');
    expect(isDialogOpen()).toBe(true);
    (dialog('stats').querySelector('.info-dialog-close') as HTMLButtonElement).click();
    expect(isDialogOpen()).toBe(false);
  });

  it('adds up the money and keeps up while open', () => {
    const stats = { yenSpent: 1000, yenValue: 500, yenCashedOut: 0, totalSpins: 2, totalReaches: 1, totalJackpots: 0, currentDrought: 2 } as SessionStats;
    bridge.emit({ type: 'economy:updated', data: { ballsOwned: 200, ballsInPlay: 0, ballsLaunched: 60, ballsLost: 60, ballsWon: 10 } });
    bridge.emit({ type: 'stats:updated', data: stats });
    press('stats');
    expect([text('stats-spent'), text('stats-back'), text('stats-net')]).toEqual(['¥1,000', '¥500', '−¥500']);
    expect(dialog('stats').textContent).toContain('one for every 30 balls');
    bridge.emit({ type: 'stats:updated', data: { ...stats, yenCashedOut: 700 } });
    expect(text('stats-net')).toBe('+¥200');
  });
});

it('Story tells where the game came from', () => {
  press('story');
  expect(dialog('story').open).toBe(true);
  expect(dialog('story').textContent).toContain('Nagoya');
});
