import { PlayField } from '../board/PlayField';
import { setTuning } from '../physics/PhysicsConfig';
import { HeldKeys } from '../input/HeldKeys';
import { LauncherDial } from '../input/LauncherDial';
import { LotteryEngine } from '../lottery/LotteryEngine';
import { LotteryDisplay } from '../lottery/LotteryDisplay';
import { SpinCoordinator } from '../lottery/SpinCoordinator';
import { GameStateMachine } from '../state/GameStateMachine';
import { isGateOpenAt, roundDurationMs } from '../state/PayoutSchedule';
import type { JackpotType } from '../state/PayoutSchedule';
import { BallEconomy } from '../economy/BallEconomy';
import { HeatmapTracker } from '../stats/HeatmapTracker';
import { GameState } from '../types/state';
import { bridge } from '../utils/bridge';
import { BOARD_WIDTH, BOARD_HEIGHT } from '../utils/constants';
import { LACQUER, MIST, OCHRE, VERMILION } from '../art/palette';
import { isDialogOpen } from '../ui/InfoDialog';
import layoutData from '../layouts/default.json';

export class BoardScene extends Phaser.Scene {
  private field!: PlayField;
  private launcherDial!: LauncherDial;
  private boardGraphics!: Phaser.GameObjects.Graphics;

  // Phase 2 systems
  private lotteryEngine!: LotteryEngine;
  private lotteryDisplay!: LotteryDisplay;
  private spinCoordinator!: SpinCoordinator;
  private stateMachine!: GameStateMachine;
  private economy!: BallEconomy;
  private heatmapTracker!: HeatmapTracker;

  // Payout tracking
  private payoutRoundTimer = 0;
  private payoutType: JackpotType = 'full';

  // Mode visuals
  private modeOverlay!: Phaser.GameObjects.Graphics;

  // FPS
  private fpsCounter = 0;
  private fpsTimer = 0;

  constructor() {
    super({ key: 'BoardScene' });
  }

  create(): void {
    // Core systems
    this.economy = new BallEconomy();
    this.lotteryEngine = new LotteryEngine();
    this.stateMachine = new GameStateMachine();

    // Board background
    this.add.image(0, 0, 'board').setOrigin(0);
    this.boardGraphics = this.add.graphics();
    this.drawBoard();

    // --- Rendering order (back to front): ---
    // 1. LCD display (behind everything — it's a screen behind the glass)
    const lcd = layoutData.lcdDisplay;
    this.lotteryDisplay = new LotteryDisplay(this, lcd.x, lcd.y, lcd.width, lcd.height);

    // 2. Pins, pockets, gates and balls
    this.field = new PlayField(this, this.economy, () => {
      // The ball draws its number now; the coordinator animates the spin when
      // the display is free and the mode allows (never during payout)
      this.spinCoordinator.queueSpin();
    });

    this.matter.world.on('collisionstart', ({ pairs }: Phaser.Physics.Matter.Events.CollisionStartEvent) => {
      if (pairs.some(({ bodyA, bodyB }) => bodyA.label === 'pin' || bodyB.label === 'pin')) {
        bridge.emit({ type: 'ball:pin' });
      }
    });

    // 3. Launcher dial (UI overlay, topmost)
    const keys = new HeldKeys(['Space', 'ArrowLeft', 'ArrowRight'],
      () => this.game.canvas.offsetParent !== null && !isDialogOpen()); // off screen on the other views
    this.launcherDial = new LauncherDial(this, this.field.ballPool, this.economy, keys);

    // 4. Mode overlay (border glow for fever/jitan)
    this.modeOverlay = this.add.graphics();

    // 5. Heatmap tracker (Phaser overlay for ball paths)
    this.heatmapTracker = new HeatmapTracker(this);

    // Spin lifecycle: queue on chakker entry, animate when allowed,
    // record + resolve on animation completion
    this.spinCoordinator = new SpinCoordinator(
      this.lotteryEngine,
      this.stateMachine,
      this.lotteryDisplay,
      this.economy,
      (jackpotType) => this.startPayoutMode(jackpotType),
    );

    // Start the game
    this.stateMachine.start();

    // Listen for DOM events
    bridge.on('settings:speed', (d) => {
      setTuning({ gravityY: d.gravity });
    });

    bridge.on('economy:purchase', () => {
      this.economy.purchaseBalls();
    });

    bridge.on('economy:cashout', () => {
      const value = this.economy.cashOut();
      bridge.emit({ type: 'economy:cashout:result', data: { value } });
    });

    bridge.on('toggle:heatmap', () => {
      this.heatmapTracker.toggle();
    });

    bridge.on('ball:lost', () => {
      this.economy.lose();
    });

    bridge.on('economy:addMoney', () => this.economy.addMoney());

    bridge.on('session:leaving', ({ leaving }) => {
      this.launcherDial.locked = leaving;
    });

    this.economy.announce();
  }

  // ---- Payout mode ----

  private startPayoutMode(type: JackpotType): void {
    this.payoutType = type;
    this.payoutRoundTimer = 0;
    this.field.payoutGate.open();

    bridge.emit({
      type: 'payout:round',
      data: { round: 1, total: this.stateMachine.getPayoutRoundsTotal() },
    });
  }

  private updatePayoutMode(delta: number): void {
    if (this.stateMachine.getState() !== GameState.PAYOUT) return;

    this.payoutRoundTimer += delta;
    if (this.payoutRoundTimer >= roundDurationMs(this.payoutType)) {
      this.payoutRoundTimer = 0;
      if (!this.stateMachine.completePayoutRound()) {
        this.field.payoutGate.close();
        return;
      }
    }

    const round = this.stateMachine.getPayoutRoundsTotal() - this.stateMachine.getPayoutRoundsRemaining() + 1;
    if (isGateOpenAt(this.payoutType, round, this.payoutRoundTimer)) this.field.payoutGate.open();
    else this.field.payoutGate.close();
  }

  // ---- Drawing ----

  private drawBoard(): void {
    // The print, with lacquered wood down both sides where the walls are
    const g = this.boardGraphics;
    g.fillStyle(LACQUER, 1);
    g.fillRect(0, 0, 32, BOARD_HEIGHT);
    g.fillRect(728, 0, BOARD_WIDTH - 728, BOARD_HEIGHT);
    g.lineStyle(2, OCHRE, 0.7);
    g.lineBetween(31, 0, 31, BOARD_HEIGHT);
    g.lineBetween(729, 0, 729, BOARD_HEIGHT);
  }

  // ---- Mode visuals ----

  private updateModeOverlay(): void {
    this.modeOverlay.clear();
    const state = this.stateMachine.getDisplayMode();

    if (state === GameState.KAKUHEN) {
      // Fever mode — pulsing red/gold border glow
      const pulse = 0.3 + Math.sin(Date.now() * 0.005) * 0.15;
      this.modeOverlay.lineStyle(4, VERMILION, pulse);
      this.modeOverlay.strokeRect(30, 2, 700, 996);
      this.modeOverlay.lineStyle(2, OCHRE, pulse * 0.7);
      this.modeOverlay.strokeRect(32, 4, 696, 992);
    } else if (state === GameState.JITAN) {
      // Jitan mode — subtle grey-blue border pulse
      const pulse = 0.2 + Math.sin(Date.now() * 0.004) * 0.1;
      this.modeOverlay.lineStyle(3, MIST, pulse);
      this.modeOverlay.strokeRect(30, 2, 700, 996);
    } else if (state === GameState.PAYOUT) {
      // Payout — gold border
      const pulse = 0.3 + Math.sin(Date.now() * 0.006) * 0.2;
      this.modeOverlay.lineStyle(3, OCHRE, pulse);
      this.modeOverlay.strokeRect(30, 2, 700, 996);
    }
  }

  // ---- Update loop ----

  update(time: number, delta: number): void {
    this.field.update(delta);
    if (this.launcherDial.locked && this.economy.getState().ballsInPlay === 0) {
      // Going home: the machine stops here, for good. A new session is a new page.
      this.scene.pause();
      bridge.emit({ type: 'session:ended', data: this.economy.summary() });
      return;
    }
    this.launcherDial.update(time);
    this.lotteryDisplay.update(delta);

    // Mode visual overlay
    this.updateModeOverlay();

    // Heatmap ball position sampling
    this.heatmapTracker.sample(this.field.ballPool.getActiveBalls());

    // Payout round timer
    this.updatePayoutMode(delta);

    // Drain the spin reserve queue when a spin may start
    this.spinCoordinator.update();

    // FPS tracking + stats push (once per second)
    this.fpsCounter++;
    this.fpsTimer += delta;
    if (this.fpsTimer >= 1000) {
      const fps = Math.round((this.fpsCounter / this.fpsTimer) * 1000);
      bridge.emit({ type: 'fps:updated', data: { fps } });
      // Push session stats to DOM, enriched with mode info
      bridge.emit({ type: 'economy:updated', data: this.economy.getState() });
      const stats = this.economy.getStats();
      const kakuhen = this.stateMachine.getKakuhenController();
      const jitan = this.stateMachine.getJitanController();
      stats.kakuhenOddsMultiplier = kakuhen.getOddsMultiplier();
      stats.kakuhenSpinsRemaining = kakuhen.getSpinsRemaining();
      stats.kakuhenChainDepth = kakuhen.getChainDepth();
      stats.jitanSpinsRemaining = jitan.getSpinsRemaining();
      stats.jitanSpeedMultiplier = jitan.getAnimationSpeedMultiplier();
      bridge.emit({ type: 'stats:updated', data: stats });
      this.fpsCounter = 0;
      this.fpsTimer = 0;
    }
  }
}
