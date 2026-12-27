import {
  DIAL_MAX_ROTATION, DIAL_RADIUS, DEAD_ZONE_THRESHOLD,
  MIN_LAUNCH_VELOCITY, MAX_LAUNCH_VELOCITY,
} from '../utils/constants';
import { LACQUER, MIST, OCHRE, VERMILION } from '../art/palette';
import { getTuning } from '../physics/PhysicsConfig';
import type { BallPool } from '../physics/BallPool';
import type { BallEconomy } from '../economy/BallEconomy';
import { longRunReturn } from '../economy/boardReturns';
import { bridge } from '../utils/bridge';

/** The part of HeldKeys the launcher needs. */
export interface KeyState {
  isHeld(code: string): boolean;
}

export class LauncherDial {
  private scene: Phaser.Scene;
  private ballPool: BallPool;
  private economy: BallEconomy;
  private keys: KeyState;
  private graphics: Phaser.GameObjects.Graphics;

  private power = 0;           // 0..1
  private dragPointer: Phaser.Input.Pointer | null = null;
  private panelFireHeld = false;
  /** Set while the player is leaving: the balls in play finish, no more are fired. */
  locked = false;
  private dialCenterX: number;
  private dialCenterY: number;

  private lastFireTime = 0;
  private lastDialAdjustTime = 0;
  private static readonly DIAL_STEP = 0.004;
  private static readonly DIAL_THROTTLE_MS = 30;
  private static readonly WHEEL_STEP = 0.02;

  /** Wheel scroll → dial power step. Scroll up (deltaY < 0) increases power. */
  static wheelPowerStep(deltaY: number): number {
    if (deltaY === 0) return 0;
    return deltaY > 0 ? -LauncherDial.WHEEL_STEP : LauncherDial.WHEEL_STEP;
  }

  constructor(scene: Phaser.Scene, ballPool: BallPool, economy: BallEconomy, keys: KeyState) {
    this.scene = scene;
    this.ballPool = ballPool;
    this.economy = economy;
    this.keys = keys;
    this.graphics = scene.add.graphics();

    this.dialCenterX = 680;
    this.dialCenterY = 920;

    this.setupInput();
  }

  private setupInput(): void {
    this.scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      const dx = pointer.x - this.dialCenterX;
      const dy = pointer.y - this.dialCenterY;
      if (Math.sqrt(dx * dx + dy * dy) < DIAL_RADIUS * 2) {
        this.dragPointer = pointer;
      }
    });

    this.scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (pointer !== this.dragPointer) return;
      this.updatePowerFromPointer(pointer);
    });

    // A release outside the canvas arrives as a different event
    const release = (pointer: Phaser.Input.Pointer): void => {
      if (pointer === this.dragPointer) this.dragPointer = null;
    };
    this.scene.input.on('pointerup', release);
    this.scene.input.on('pointerupoutside', release);

    // Phaser wheel event args: (pointer, currentlyOver, deltaX, deltaY, deltaZ)
    this.scene.input.on('wheel', (_pointer: Phaser.Input.Pointer, _over: unknown[], _deltaX: number, deltaY: number) => {
      const step = LauncherDial.wheelPowerStep(deltaY);
      if (step === 0) return;
      this.setPower(this.power + step);
    });

    bridge.on('launcher:power', this.onPanelPower);
    bridge.on('launcher:hold', this.onPanelHold);
  }

  private onPanelPower = (d: { power: number }): void => this.setPower(d.power);
  private onPanelHold = (d: { held: boolean }): void => { this.panelFireHeld = d.held; };

  /** Power 0..1 for a pointer at this offset from the dial's centre. */
  static powerFromOffset(dx: number, dy: number): number {
    const angle = Math.atan2(dy, dx) * (180 / Math.PI);
    const sweep = (angle - 135 + 360) % 360;  // degrees clockwise from the 0% stop
    if (sweep <= DIAL_MAX_ROTATION) return sweep / DIAL_MAX_ROTATION;
    // In the gap below the dial: go to whichever stop is nearer
    return sweep < DIAL_MAX_ROTATION + (360 - DIAL_MAX_ROTATION) / 2 ? 1 : 0;
  }

  private updatePowerFromPointer(pointer: Phaser.Input.Pointer): void {
    this.setPower(LauncherDial.powerFromOffset(pointer.x - this.dialCenterX, pointer.y - this.dialCenterY));
  }

  update(time: number): void {
    // Throttled keyboard input
    const now = performance.now();
    if (now - this.lastDialAdjustTime >= LauncherDial.DIAL_THROTTLE_MS) {
      const direction = (this.keys.isHeld('ArrowRight') ? 1 : 0) - (this.keys.isHeld('ArrowLeft') ? 1 : 0);
      if (direction !== 0) {
        this.setPower(this.power + direction * LauncherDial.DIAL_STEP);
        this.lastDialAdjustTime = now;
      }
    }

    // A cancelled touch or lost mouse may never send a release event
    if (this.dragPointer && !this.dragPointer.isDown) this.dragPointer = null;

    // Fire only when explicitly held: Space, the panel's fire button, or dragging the dial
    const holdingFire = !this.locked && (this.keys.isHeld('Space') || this.panelFireHeld || this.dragPointer !== null) && this.power > DEAD_ZONE_THRESHOLD;

    const interval = getTuning().launchInterval;
    if (holdingFire && (time - this.lastFireTime) > interval) {
      this.lastFireTime = time;
      if (this.economy.canLaunch()) {
        this.fireBall();
      } else {
        bridge.emit({ type: 'economy:empty' });
      }
    }

    this.render();
  }

  private fireBall(): void {
    const speed = MIN_LAUNCH_VELOCITY + this.power * (MAX_LAUNCH_VELOCITY - MIN_LAUNCH_VELOCITY);

    // Power controls where ball enters the pin field from the top
    const powerRange = Math.max(0, this.power - DEAD_ZONE_THRESHOLD) / (1 - DEAD_ZONE_THRESHOLD);
    const spawnXBase = 680 - powerRange * 620;

    // Micro-variance
    const jitterX = (Math.random() - 0.5) * 10;
    const jitterY = (Math.random() - 0.5) * 6;
    const spawnX = spawnXBase + jitterX;
    const spawnY = 20 + jitterY;

    const speedJitter = 1 + (Math.random() - 0.5) * 0.06;
    const angleJitter = (Math.random() - 0.5) * 0.12;

    const vx = (Math.random() - 0.5) * 2 + angleJitter * speed * 0.3;
    const vy = speed * 0.2 * speedJitter;

    // Don't deduct a ball the pool can't physically spawn
    if (!this.ballPool.hasCapacity()) return;
    if (!this.economy.launch(longRunReturn(this.power, getTuning().gravityY))) return;

    this.ballPool.spawn(spawnX, spawnY, vx, vy);
  }

  private render(): void {
    this.graphics.clear();

    const cx = this.dialCenterX;
    const cy = this.dialCenterY;
    const r = DIAL_RADIUS;

    this.graphics.fillStyle(LACQUER, 1);
    this.graphics.fillCircle(cx, cy, r);
    this.graphics.lineStyle(2, OCHRE, 1);
    this.graphics.strokeCircle(cx, cy, r);

    const arcAngle = this.power * DIAL_MAX_ROTATION * (Math.PI / 180);
    if (this.power > 0) {
      const startAngle = Math.PI * 0.75;
      this.graphics.lineStyle(4, this.power > DEAD_ZONE_THRESHOLD ? VERMILION : MIST, 1);
      this.graphics.beginPath();
      this.graphics.arc(cx, cy, r - 6, startAngle, startAngle + arcAngle, false);
      this.graphics.strokePath();
    }

    const notchAngle = Math.PI * 0.75 + arcAngle;
    const nx = cx + Math.cos(notchAngle) * (r - 12);
    const ny = cy + Math.sin(notchAngle) * (r - 12);
    this.graphics.fillStyle(this.power > DEAD_ZONE_THRESHOLD ? VERMILION : MIST, 1);
    this.graphics.fillCircle(nx, ny, 5);
  }

  getPower(): number { return this.power; }

  setPower(value: number): void {
    this.power = Math.max(0, Math.min(1, value));
    bridge.emit({ type: 'dial:changed', data: { power: this.power } });
  }

  destroy(): void {
    bridge.off('launcher:power', this.onPanelPower);
    bridge.off('launcher:hold', this.onPanelHold);
    this.graphics.destroy();
  }
}
