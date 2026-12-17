import { PinField } from '../physics/PinField';
import { BallPool } from '../physics/BallPool';
import { getTuning, onTuningChange } from '../physics/PhysicsConfig';
import { StartChakker } from '../gates/StartChakker';
import { PayoutGate } from '../gates/PayoutGate';
import { TulipGate } from '../gates/TulipGate';
import { SidePocket } from '../gates/SidePocket';
import type { CaptureBall } from '../gates/onBallEnter';
import type { BallEconomy } from '../economy/BallEconomy';
import type { PinLayout } from '../types/layout';
import layoutData from '../layouts/default.json';

const TULIP_PAYOUT = 1;
const MINOR_POCKET_PAYOUT = 3;

/**
 * Everything a ball can touch: pins, walls, pockets, gates and the balls.
 * Kept apart from BoardScene so tests can run the real board without a canvas;
 * tests/board/houseEdge.test.ts measures the odds it gives the player.
 */
export class PlayField {
  readonly ballPool: BallPool;
  readonly payoutGate: PayoutGate;
  private readonly pinField: PinField;
  private readonly startChakker: StartChakker;
  private readonly tulipGates: TulipGate[];
  private readonly stopListening: () => void;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly economy: BallEconomy,
    onChakkerEntry: () => void,
  ) {
    const capture: CaptureBall = (ball) => this.ballPool.capture(ball);

    this.pinField = new PinField(scene);
    this.pinField.create(layoutData as PinLayout);

    const c = layoutData.startChakker;
    this.startChakker = new StartChakker(scene, c.x, c.y, c.width, c.height, capture, () => {
      economy.awardChakkerPayout();
      onChakkerEntry();
    });
    this.payoutGate = new PayoutGate(scene, 300, 940, 160, capture, () => economy.awardPayoutGateEntry());
    this.tulipGates = this.createTulipGates(capture);
    this.createSidePockets(capture);

    // Last, so balls are drawn in front of everything on the board
    this.ballPool = new BallPool(scene);

    this.applyTuning();
    this.stopListening = onTuningChange(() => this.applyTuning());
  }

  update(deltaMs: number): void {
    this.ballPool.update(deltaMs);
    this.startChakker.update();
    this.payoutGate.update();
    for (const tulip of this.tulipGates) tulip.update();
  }

  destroy(): void {
    this.stopListening();
    this.ballPool.destroy();
    this.pinField.destroy();
  }

  private applyTuning(): void {
    this.scene.matter.world.setGravity(0, getTuning().gravityY);
    this.ballPool.applyTuning();
    this.pinField.applyTuning();
  }

  private createTulipGates(capture: CaptureBall): TulipGate[] {
    const onToggle = (isOpen: boolean) => {
      if (isOpen) this.economy.awardBalls(TULIP_PAYOUT);
    };
    const upperLeft = new TulipGate(this.scene, 320, 610, capture, onToggle);
    const upperRight = new TulipGate(this.scene, 450, 610, capture, onToggle);
    const lowerLeft = new TulipGate(this.scene, 250, 700, capture, onToggle);
    const lowerRight = new TulipGate(this.scene, 510, 700, capture, onToggle);

    // A ball in an upper tulip also toggles the lower one on its side
    upperLeft.setLinkedTulip(lowerLeft);
    upperRight.setLinkedTulip(lowerRight);
    return [upperLeft, upperRight, lowerLeft, lowerRight];
  }

  private createSidePockets(capture: CaptureBall): void {
    for (const x of [120, 626]) {
      new SidePocket(this.scene, x, 755, 14, 20, 'minor', capture,
        () => this.economy.awardBalls(MINOR_POCKET_PAYOUT));
    }
    // The gutters along both walls only lead to dead pockets
    for (const x of [32, 708]) {
      for (const y of [650, 750, 850]) {
        new SidePocket(this.scene, x, y, 20, 30, 'dead', capture, () => { /* no reward */ });
      }
    }
  }
}
