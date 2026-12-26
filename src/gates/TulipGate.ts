import { CATEGORY_SENSOR, CATEGORY_BALL } from '../utils/constants';
import { INK, OCHRE, PAPER } from '../art/palette';
import { onBallEnter } from './onBallEnter';
import type { CaptureBall } from './onBallEnter';

// Spread wings catch more balls than folded ones
const CLOSED_WIDTH = 4;
const OPEN_WIDTH = 18;

export class TulipGate {
  private graphics: Phaser.GameObjects.Graphics;
  private isOpen = false;
  private x: number;
  private y: number;
  private onToggle: (isOpen: boolean) => void;
  private linkedTulip: TulipGate | null = null;

  constructor(
    scene: Phaser.Scene,
    x: number, y: number,
    capture: CaptureBall,
    onToggle: (isOpen: boolean) => void,
  ) {
    this.x = x;
    this.y = y;
    this.onToggle = onToggle;
    this.graphics = scene.add.graphics();

    this.addSensor(scene, 'closed', CLOSED_WIDTH, capture);
    this.addSensor(scene, 'open', OPEN_WIDTH, capture);
  }

  private addSensor(scene: Phaser.Scene, state: 'open' | 'closed', width: number, capture: CaptureBall): void {
    const label = `tulip_${state}_${this.x}_${this.y}`;
    scene.matter.add.rectangle(this.x, this.y, width, 14, {
      isStatic: true,
      isSensor: true,
      collisionFilter: {
        category: CATEGORY_SENSOR,
        mask: CATEGORY_BALL,
      },
      label,
    });
    onBallEnter(scene, label, () => this.isOpen === (state === 'open'), capture, () => {
      this.forceToggle();
      this.linkedTulip?.forceToggle();
    });
  }

  /** Link this tulip to another — when this one toggles, the linked one also toggles. */
  setLinkedTulip(tulip: TulipGate): void {
    this.linkedTulip = tulip;
  }

  /** Force toggle without ball collision (used by linked tulips). */
  forceToggle(): void {
    this.isOpen = !this.isOpen;
    this.onToggle(this.isOpen);
  }

  getIsOpen(): boolean {
    return this.isOpen;
  }

  update(): void {
    this.graphics.clear();

    if (this.isOpen) {
      // Open tulip — spread wings catching balls, bright gold
      const g = this.graphics;

      // Left wing (angled out)
      g.fillStyle(OCHRE, 0.7);
      g.beginPath();
      g.moveTo(this.x - 2, this.y - 4);
      g.lineTo(this.x - 14, this.y - 10);
      g.lineTo(this.x - 14, this.y + 2);
      g.lineTo(this.x - 2, this.y + 4);
      g.closePath();
      g.fillPath();

      // Right wing (angled out)
      g.beginPath();
      g.moveTo(this.x + 2, this.y - 4);
      g.lineTo(this.x + 14, this.y - 10);
      g.lineTo(this.x + 14, this.y + 2);
      g.lineTo(this.x + 2, this.y + 4);
      g.closePath();
      g.fillPath();

      // Center catch area
      g.fillStyle(OCHRE, 0.9);
      g.fillRect(this.x - 3, this.y - 5, 6, 10);

      // Glow outline
      g.lineStyle(1, OCHRE, 0.4);
      g.strokeCircle(this.x, this.y, 16);
    } else {
      // Closed tulip — narrow vertical bar
      const g = this.graphics;
      g.fillStyle(PAPER, 0.8);
      g.fillRect(this.x - 2, this.y - 7, 4, 14);
      g.lineStyle(1, INK, 1);
      g.strokeRect(this.x - 2, this.y - 7, 4, 14);
    }
  }
}
