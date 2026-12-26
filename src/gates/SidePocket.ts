import { CATEGORY_SENSOR, CATEGORY_BALL } from '../utils/constants';
import { INK, OCHRE } from '../art/palette';
import { onBallEnter } from './onBallEnter';
import type { CaptureBall } from './onBallEnter';

export type PocketType = 'dead' | 'minor';

export class SidePocket {
  constructor(
    scene: Phaser.Scene,
    x: number, y: number, width: number, height: number,
    pocketType: PocketType,
    capture: CaptureBall,
    onBallEntry: () => void,
  ) {
    // Label must be unique per pocket — every pocket listens on the shared
    // collision event, and a shared label would fire all of them at once
    // (double-paying minor pockets)
    const label = `sidePocket_${pocketType}_${x}_${y}`;

    // Sensor body
    scene.matter.add.rectangle(x + width / 2, y + height / 2, width, height, {
      isStatic: true,
      isSensor: true,
      collisionFilter: {
        category: CATEGORY_SENSOR,
        mask: CATEGORY_BALL,
      },
      label,
    });

    // Draw static appearance
    const graphics = scene.add.graphics();
    const color = pocketType === 'dead' ? INK : OCHRE;
    graphics.fillStyle(color, 0.45);
    graphics.fillRect(x, y, width, height);
    graphics.lineStyle(1, color, 0.9);
    graphics.strokeRect(x, y, width, height);

    onBallEnter(scene, label, () => true, capture, onBallEntry);
  }
}
