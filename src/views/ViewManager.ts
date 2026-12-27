import { SetupView } from './SetupView';
import { GameView } from './GameView';
import { HistoryView } from './HistoryView';
import { AnalysisView } from './AnalysisView';
import { releaseFocusAfterPointer } from '../ui/releaseFocus';
import { TopBar } from '../ui/TopBar';
import { BottomBar } from '../ui/BottomBar';
import { bridge } from '../utils/bridge';
import { GameState } from '../types/state';
import { initCasinoAudio, play } from '../audio/casinoAudio';
import { GameSound } from '../audio/GameSound';
import { HistoryLog } from '../stats/HistoryLog';
import { SessionTracker } from '../stats/SessionTracker';

type ViewName = 'setup' | 'game' | 'history' | 'analysis';

export class ViewManager {
  private setupView!: SetupView;
  private gameView!: GameView;
  private historyView!: HistoryView;
  private analysisView!: AnalysisView;
  private topBar!: TopBar;
  private bottomBar!: BottomBar;
  private sound!: GameSound;
  private currentView: ViewName = 'setup';

  // Shared data sources (created once, used by views)
  private historyLog!: HistoryLog;
  private sessionTracker!: SessionTracker;

  init(): void {
    const setupEl = document.getElementById('view-setup')!;
    const gameEl = document.getElementById('view-game')!;
    const historyEl = document.getElementById('view-history')!;
    const analysisEl = document.getElementById('view-analysis')!;
    const topBarEl = document.getElementById('top-bar')!;

    // Create shared data sources
    this.historyLog = new HistoryLog();
    this.sessionTracker = new SessionTracker();

    // The page lives as long as the app, so this is never undone. Before the
    // game starts, so the sound hears its first events.
    initCasinoAudio();
    this.sound = new GameSound();

    const bottomBarEl = document.getElementById('bottom-bar')!;
    const go = (view: ViewName): void => {
      play('button');
      this.showView(view);
      if (view === 'game') this.gameView.startGame(this.setupView.getGoal()); // does nothing once it runs
    };
    // The surest clean slate: board, lottery, history and charts all begin again
    const newSession = (): void => window.location.reload();
    this.topBar = new TopBar(topBarEl, () => go('setup'));
    this.bottomBar = new BottomBar(bottomBarEl, (view) => go(view as ViewName));
    this.setupView = new SetupView(setupEl, () => go('game'), newSession);

    // A win turns the sky behind the machine to a red dawn, until the fever ends.
    // The mode changes only after the digits stop, so the sky never tells early.
    const main = gameEl.parentElement!;
    bridge.on('mode:changed', ({ mode }) => {
      main.classList.toggle('dawn', mode === GameState.PAYOUT || mode === GameState.KAKUHEN);
    });

    bridge.on('session:ended', () => main.classList.remove('dawn'));

    this.gameView = new GameView(gameEl, newSession);
    this.historyView = new HistoryView(historyEl, this.historyLog);
    this.analysisView = new AnalysisView(analysisEl, this.sessionTracker);

    releaseFocusAfterPointer(topBarEl);
    releaseFocusAfterPointer(bottomBarEl);
    releaseFocusAfterPointer(gameEl);

    this.showView('setup');
  }

  showView(name: ViewName): void {
    this.currentView = name;
    this.sound.setView(name);

    this.setupView.hide();
    this.gameView.hide();
    this.historyView.hide();
    this.analysisView.hide();

    // Both bars are never hidden: they carry the way out and the way around
    this.topBar.setAtStart(name === 'setup');
    this.bottomBar.setActive(name);
    switch (name) {
      case 'setup':
        this.setupView.show(this.gameView.isOver() ? 'over' : this.gameView.getGame() !== null ? 'playing' : 'new');
        break;
      case 'game':
        this.gameView.show();
        break;
      case 'history':
        this.historyView.show();
        break;
      case 'analysis':
        this.analysisView.show();
        break;
    }
  }
}
