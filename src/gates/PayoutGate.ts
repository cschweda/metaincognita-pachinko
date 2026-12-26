import { CATEGORY_SENSOR, CATEGORY_BALL } from '../utils/constants';
import { LACQUER, MOSS, OCHRE } from '../art/palette';
import { onBallEnter } from './onBallEnter';
import type { CaptureBall } from './onBallEnter';

export class PayoutGate {
  private graphics: Phaser.GameObjects.Graphics;
  private isOpen = false;
  private x: number;
  private y: number;
  private width: number;
  private pulseAlpha = 0;

  constructor(
    scene: Phaser.Scene,
    x: number, y: number, width: number,
    capture: CaptureBall,
    onBallEntry: () => void,
  ) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.graphics = scene.add.graphics();

    // Catches balls only while open. Closed, balls fall past it to the drain:
    // a solid lid would be a flat shelf for them to come to rest on.
    scene.matter.add.rectangle(x + width / 2, y + 10, width, 20, {
      isStatic: true,
      isSensor: true,
      collisionFilter: {
        category: CATEGORY_SENSOR,
        mask: CATEGORY_BALL,
      },
      label: 'payoutGateSensor',
    });

    onBallEnter(scene, 'payoutGateSensor', () => this.isOpen, capture, () => {
      this.pulseAlpha = 1;
      onBallEntry();
    });
  }

  open(): void {
    this.isOpen = true;
  }

  close(): void {
    this.isOpen = false;
  }

  getIsOpen(): boolean {
    return this.isOpen;
  }

  update(): void {
    this.graphics.clear();

    if (this.isOpen) {
      // Open gate — green
      this.graphics.fillStyle(MOSS, 0.4);
      this.graphics.fillRect(this.x, this.y - 3, this.width, 8);
      this.graphics.lineStyle(2, MOSS, 0.9);
      this.graphics.strokeRect(this.x, this.y - 3, this.width, 8);

      // Pulse on ball entry
      if (this.pulseAlpha > 0) {
        this.graphics.fillStyle(MOSS, this.pulseAlpha * 0.5);
        this.graphics.fillRect(this.x - 5, this.y - 8, this.width + 10, 18);
        this.pulseAlpha = Math.max(0, this.pulseAlpha - 0.03);
      }
    } else {
      // Closed gate — dim bar
      this.graphics.fillStyle(LACQUER, 0.9);
      this.graphics.fillRect(this.x, this.y - 3, this.width, 6);
      this.graphics.lineStyle(1, OCHRE, 0.6);
      this.graphics.strokeRect(this.x, this.y - 3, this.width, 6);
    }
  }
}
