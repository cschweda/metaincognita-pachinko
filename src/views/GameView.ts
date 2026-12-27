import Phaser from 'phaser';
import { GAME_CONFIG } from '../config';
import { StatsColumn } from '../ui/StatsColumn';
import { DevPanel } from '../ui/DevPanel';
import { MoneyBar } from '../ui/MoneyBar';
import { renderEnding } from '../ui/SessionEnding';
import { bridge } from '../utils/bridge';

export class GameView {
  private container: HTMLElement;
  private game: Phaser.Game | null = null;
  private statsColumn: StatsColumn | null = null;
  private devPanel: DevPanel | null = null;

  private moneyBar: MoneyBar;
  private goal: number | null = null;
  private over = false;

  constructor(container: HTMLElement, onNewSession: () => void) {
    this.container = container;
    this.render();
    this.moneyBar = new MoneyBar(container.querySelector('#money-bar')!);
    bridge.on('session:ended', (summary) => {
      this.over = true;
      container.querySelector<HTMLElement>('.game-screen')!.hidden = true;
      container.querySelector<HTMLElement>('#dev-panel')!.hidden = true;
      const ending = container.querySelector<HTMLElement>('#session-ending')!;
      ending.hidden = false;
      renderEnding(ending, summary, this.goal, onNewSession);
    });
  }

  private render(): void {
    this.container.innerHTML = `
      <div class="game-screen">
        <div id="money-bar"></div>
        <div class="game-layout">
          <div class="game-canvas-wrapper">
            <div id="game-container"></div>
          </div>
          <div id="stats-column" class="stats-column"></div>
        </div>
      </div>
      <div id="session-ending" hidden></div>
      <div id="dev-panel"></div>
    `;
  }

  /** The goal is set as you sit down, and stays for the session. */
  startGame(goal: number | null): void {
    if (this.game) return;
    this.goal = goal;
    this.moneyBar.setGoal(goal);

    this.game = new Phaser.Game(GAME_CONFIG);

    const statsEl = this.container.querySelector('#stats-column') as HTMLElement;
    if (statsEl) {
      this.statsColumn = new StatsColumn(statsEl);
    }

    const devEl = this.container.querySelector('#dev-panel') as HTMLElement;
    if (devEl) {
      this.devPanel = new DevPanel(devEl);
    }
  }

  show(): void {
    this.container.style.display = 'block';
  }

  hide(): void {
    this.container.style.display = 'none';
  }

  isOver(): boolean {
    return this.over;
  }

  getGame(): Phaser.Game | null {
    return this.game;
  }
}
