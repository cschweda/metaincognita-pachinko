import boardArt from '../art/board.svg?url';
import { BOARD_WIDTH, BOARD_HEIGHT } from '../utils/constants';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload(): void {
    this.load.svg('board', boardArt, { width: BOARD_WIDTH, height: BOARD_HEIGHT });
  }

  create(): void {
    this.scene.start('BoardScene');
  }
}
