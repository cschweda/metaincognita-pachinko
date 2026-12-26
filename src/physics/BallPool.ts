import {
  BALL_RADIUS, MAX_BALLS, EXIT_ZONE_Y,
  CATEGORY_BALL, CATEGORY_PIN, CATEGORY_WALL, CATEGORY_GATE, CATEGORY_SENSOR,
} from '../utils/constants';
import { INK } from '../art/palette';
import { getTuning } from './PhysicsConfig';
import { bridge } from '../utils/bridge';
import type { GameEventMap } from '../utils/bridge';

const MAX_BALL_LIFETIME_MS = 30000;  // Safety net: balls should drain long before this
const STUCK_SPEED_THRESHOLD = 0.15;  // Below this speed, ball is considered stuck
const STUCK_CHECK_INTERVAL_MS = 2000; // Check every 2 seconds
const NUDGE_FORCE = 0.0005;           // Gentle nudge to dislodge

interface PooledBall {
  body: MatterJS.BodyType;
  active: boolean;
  captured: boolean;       // Swallowed by a pocket, removed on the next update
  spawnTime: number;
  lastMovingTime: number;  // Last time the ball was moving at reasonable speed
}

function ballMask(): number {
  const mask = CATEGORY_PIN | CATEGORY_WALL | CATEGORY_GATE | CATEGORY_SENSOR;
  return getTuning().ballToBallCollisions ? mask | CATEGORY_BALL : mask;
}

export class BallPool {
  private scene: Phaser.Scene;
  private pool: PooledBall[] = [];
  private graphics: Phaser.GameObjects.Graphics;
  private clock = 0;  // ms of play, so a hidden tab does not age the balls

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.graphics = scene.add.graphics();
    this.initPool();
  }

  private initPool(): void {
    for (let i = 0; i < MAX_BALLS; i++) {
      const body = this.scene.matter.add.circle(-100, -100, BALL_RADIUS, {
        collisionFilter: {
          category: CATEGORY_BALL,
          mask: ballMask(),
        },
        label: 'ball',
      });

      // Start inactive (off-screen, sleeping)
      this.scene.matter.body.setStatic(body, true);
      this.pool.push({ body, active: false, captured: false, spawnTime: 0, lastMovingTime: 0 });
    }
  }

  hasCapacity(): boolean {
    return this.pool.some(b => !b.active);
  }

  spawn(x: number, y: number, velocityX: number, velocityY: number): MatterJS.BodyType | null {
    const slot = this.pool.find(b => !b.active);
    if (!slot) return null;

    slot.active = true;
    slot.captured = false;
    slot.spawnTime = this.clock;
    slot.lastMovingTime = this.clock;
    this.scene.matter.body.setStatic(slot.body, false);
    this.tuneBall(slot.body);
    this.scene.matter.body.setPosition(slot.body, { x, y });
    this.scene.matter.body.setVelocity(slot.body, { x: velocityX, y: velocityY });
    this.scene.matter.body.setAngularVelocity(slot.body, 0);

    bridge.emit({ type: 'ball:launched' });
    return slot.body;
  }

  /**
   * A pocket swallows this ball. Returns false if it is already gone, so two
   * sensors touched in the same step cannot both pay. The body leaves the board
   * on the next update, because this runs inside Matter's collision pass.
   */
  capture(body: MatterJS.BodyType): boolean {
    const slot = this.pool.find(b => b.body === body);
    if (!slot || !slot.active || slot.captured) return false;
    slot.captured = true;
    return true;
  }

  private despawn(slot: PooledBall, reason: GameEventMap['ball:lost']['reason']): void {
    slot.active = false;
    this.scene.matter.body.setStatic(slot.body, true);
    this.scene.matter.body.setPosition(slot.body, { x: -100, y: -100 });
    this.scene.matter.body.setVelocity(slot.body, { x: 0, y: 0 });

    bridge.emit({ type: 'ball:lost', data: { reason } });
  }

  update(deltaMs: number): void {
    this.clock += deltaMs;
    const now = this.clock;

    for (const slot of this.pool) {
      if (!slot.active) continue;

      if (slot.captured) {
        this.despawn(slot, 'captured');
        continue;
      }
      if (slot.body.position.y > EXIT_ZONE_Y) {
        this.despawn(slot, 'drained');
        continue;
      }
      // Escaped through a wall
      if (slot.body.position.x < -50 || slot.body.position.x > 850) {
        this.despawn(slot, 'rescued');
        continue;
      }
      // Track ball movement — if moving, update lastMovingTime
      const speed = Math.sqrt(
        slot.body.velocity.x * slot.body.velocity.x +
        slot.body.velocity.y * slot.body.velocity.y
      );
      if (speed > STUCK_SPEED_THRESHOLD) {
        slot.lastMovingTime = now;
      }

      // If ball has been nearly stationary for 2+ seconds, nudge it
      const stuckDuration = now - slot.lastMovingTime;
      if (stuckDuration > STUCK_CHECK_INTERVAL_MS) {
        // Random nudge direction, biased downward
        const nudgeX = (Math.random() - 0.5) * NUDGE_FORCE * 2;
        const nudgeY = NUDGE_FORCE + Math.random() * NUDGE_FORCE;
        this.scene.matter.body.applyForce(slot.body, slot.body.position, { x: nudgeX, y: nudgeY });
        slot.lastMovingTime = now; // Reset so we don't nudge every frame
      }

      // Despawn balls stuck too long (prevents pool exhaustion)
      if (now - slot.spawnTime > MAX_BALL_LIFETIME_MS) {
        this.despawn(slot, 'rescued');
        continue;
      }
    }

    // Render all active balls
    this.graphics.clear();
    for (const slot of this.pool) {
      if (!slot.active) continue;
      const { x, y } = slot.body.position;

      // Chrome/silver ball with highlight
      this.graphics.fillStyle(INK, 1);
      this.graphics.fillCircle(x, y, BALL_RADIUS + 1.2);
      this.graphics.fillStyle(0xDDDCD4, 1);
      this.graphics.fillCircle(x, y, BALL_RADIUS);
      // Specular highlight
      this.graphics.fillStyle(0xFFFFFF, 0.6);
      this.graphics.fillCircle(x - 1.5, y - 1.5, BALL_RADIUS * 0.4);
    }
  }

  getActiveBalls(): MatterJS.BodyType[] {
    return this.pool.filter(b => b.active).map(b => b.body);
  }

  getActiveCount(): number {
    return this.pool.filter(b => b.active).length;
  }

  /** Apply the current tuning to balls in play. Idle ones pick it up when launched. */
  applyTuning(): void {
    for (const slot of this.pool) {
      if (slot.active) this.tuneBall(slot.body);
    }
  }

  private tuneBall(body: MatterJS.BodyType): void {
    const tuning = getTuning();
    body.restitution = tuning.ballRestitution;
    body.friction = tuning.ballFriction;
    body.frictionAir = tuning.ballFrictionAir;
    this.scene.matter.body.setDensity(body, tuning.ballDensity);
    body.collisionFilter.mask = ballMask();
  }

  destroy(): void {
    for (const slot of this.pool) {
      this.scene.matter.world.remove(slot.body);
    }
    this.pool = [];
    this.graphics.destroy();
  }
}
