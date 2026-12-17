/** Removes the ball from play. False if it has already been taken. */
export type CaptureBall = (ball: MatterJS.BodyType) => boolean;

/**
 * Call `onCaptured` when a ball falls into the sensor with this label.
 *
 * A pocket swallows its ball, so each ball is paid at most once. Without that,
 * one ball can pay again and again as it bounces through several sensors.
 * Labels must be unique per sensor: every gate listens on the same event.
 */
export function onBallEnter(
  scene: Phaser.Scene,
  label: string,
  isActive: () => boolean,
  capture: CaptureBall,
  onCaptured: () => void,
): void {
  scene.matter.world.on('collisionstart', (event: Phaser.Physics.Matter.Events.CollisionStartEvent) => {
    for (const { bodyA, bodyB } of event.pairs) {
      const ball = bodyA.label === 'ball' ? bodyA : bodyB;
      const sensor = ball === bodyA ? bodyB : bodyA;
      if (ball.label !== 'ball' || sensor.label !== label) continue;
      if (isActive() && capture(ball as MatterJS.BodyType)) onCaptured();
    }
  });
}
