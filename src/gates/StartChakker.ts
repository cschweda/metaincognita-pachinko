import { CATEGORY_SENSOR, CATEGORY_BALL } from '../utils/constants';
import { bridge } from '../utils/bridge';
import { css, INK, LACQUER, PAPER, VERMILION } from '../art/palette';
import { onBallEnter } from './onBallEnter';
import type { CaptureBall } from './onBallEnter';

export class StartChakker {
  private scene: Phaser.Scene;
  private graphics: Phaser.GameObjects.Graphics;
  private x: number;
  private y: number;
  private width: number;
  private height: number;
  private pulseAlpha = 0;
  private floatingTexts: { text: Phaser.GameObjects.Text; startTime: number }[] = [];

  constructor(
    scene: Phaser.Scene,
    x: number, y: number, width: number, height: number,
    capture: CaptureBall,
    onBallEntry: () => void,
  ) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.graphics = scene.add.graphics();
    this.createSensor();
    onBallEnter(scene, 'startChakker', () => true, capture, () => {
      this.pulseAlpha = 1.0;
      bridge.emit({ type: 'ball:chakker' });
      onBallEntry();
      this.showFloatingText();
    });
  }

  private createSensor(): void {
    this.scene.matter.add.rectangle(
      this.x + this.width / 2,
      this.y + this.height / 2,
      this.width,
      this.height,
      {
        isStatic: true,
        isSensor: true,
        collisionFilter: {
          category: CATEGORY_SENSOR,
          mask: CATEGORY_BALL,
        },
        label: 'startChakker',
      },
    );
  }

  private showFloatingText(): void {
    const text = this.scene.add.text(
      this.x + this.width / 2,
      this.y - 5,
      '+3  SPIN!',
      {
        fontSize: '14px',
        fontFamily: '-apple-system, sans-serif',
        fontStyle: 'bold',
        color: css(PAPER),
        align: 'center',
      },
    );
    text.setOrigin(0.5, 1);
    text.setStroke(css(INK), 4);
    this.floatingTexts.push({ text, startTime: this.scene.time.now });
  }

  update(): void {
    this.graphics.clear();
    const cx = this.x + this.width / 2;
    const cy = this.y + this.height / 2;

    // The pocket, under a torii: two posts, a tie beam and a lintel. The posts are
    // paint, not bodies; the ball falls between them into the sensor.
    const g = this.graphics;
    g.fillStyle(PAPER, 0.18 + Math.sin(this.scene.time.now * 0.003) * 0.08);
    g.fillRect(this.x, this.y, this.width, this.height);
    const beam = (dx: number, y: number, h: number, color: number): void => {
      g.fillStyle(INK, 1);
      g.fillRect(cx - dx - 1, y - 1, dx * 2 + 2, h + 2);
      g.fillStyle(color, 1);
      g.fillRect(cx - dx, y, dx * 2, h);
    };
    for (const x of [this.x - 5, this.x + this.width]) {
      g.fillStyle(INK, 1);
      g.fillRect(x - 1, this.y - 9, 7, this.height + 10);
      g.fillStyle(VERMILION, 1);
      g.fillRect(x, this.y - 8, 5, this.height + 8);
    }
    beam(20, this.y - 3, 2, VERMILION);
    beam(26, this.y - 10, 4, VERMILION);
    beam(28, this.y - 12, 2, LACQUER);

    // Bright flash on hit
    if (this.pulseAlpha > 0) {
      // Bright center flash
      this.graphics.fillStyle(PAPER, this.pulseAlpha * 0.7);
      this.graphics.fillRect(this.x - 8, this.y - 8, this.width + 16, this.height + 16);

      // Expanding ring
      const ringRadius = 20 + (1 - this.pulseAlpha) * 30;
      this.graphics.lineStyle(2, PAPER, this.pulseAlpha * 0.5);
      this.graphics.strokeCircle(cx, cy, ringRadius);

      this.pulseAlpha = Math.max(0, this.pulseAlpha - 0.025);
    }

    // Animate floating texts (rise + fade)
    const now = this.scene.time.now;
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i]!;
      const elapsed = now - ft.startTime;
      if (elapsed > 1200) {
        ft.text.destroy();
        this.floatingTexts.splice(i, 1);
      } else {
        const t = elapsed / 1200;
        ft.text.y = this.y - 5 - t * 35;
        ft.text.alpha = 1 - t;
      }
    }
  }
}
