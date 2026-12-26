import { StatsDialog } from './StatsDialog';
import { StoryDialog } from './StoryDialog';

const icon = (path: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${path}" /></svg>`;

// In the order metaincognita-slots has them. Views swap the page; dialogs open over it.
const ITEMS = [
  { id: 'game', label: 'Game', view: true, icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M8.500 9.500a4 4 0 0 1 3-2' },
  { id: 'history', label: 'History', view: true, icon: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01' },
  { id: 'stats', label: 'Stats', view: false, icon: 'M3 3v18h18M8 17v-4M13 17V7M18 17v-7' },
  { id: 'story', label: 'Story', view: false, icon: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z' },
  { id: 'analysis', label: 'Lab', view: true, icon: 'M9 3h6M10 3v6L4.500 18.500A1.700 1.700 0 0 0 6 21h12a1.700 1.700 0 0 0 1.500-2.500L14 9V3M7 15h10' },
] as const;

/** The bar along the bottom of every view. */
export class BottomBar {
  constructor(private readonly container: HTMLElement, onNavigate: (view: string) => void) {
    container.innerHTML = `
      <nav class="bottom-bar-items" aria-label="Pages">
        ${ITEMS.map(({ id, label, view, icon: path }) => `
          <button type="button" class="bottom-item" data-item="${id}"${view ? '' : ' aria-haspopup="dialog"'}>${icon(path)}${label}</button>`).join('')}
      </nav>
      <span class="bottom-note">Play money only</span>
      <a class="bottom-item" href="https://github.com/cschweda/metaincognita-pachinko" target="_blank" rel="noopener noreferrer">Source</a>
    `;
    const dialogs = { stats: new StatsDialog(), story: new StoryDialog() };
    container.querySelectorAll<HTMLButtonElement>('[data-item]').forEach((button) => {
      const id = button.dataset['item']!;
      button.addEventListener('click', (e) => {
        if (id === 'stats' || id === 'story') dialogs[id].open(e.detail > 0);
        else onNavigate(id);
      });
    });
  }

  setActive(view: string): void {
    this.container.querySelectorAll<HTMLButtonElement>('[data-item]').forEach((button) => {
      if (button.dataset['item'] === view) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
  }
}
