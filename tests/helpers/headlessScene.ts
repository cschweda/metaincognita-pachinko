// Runs the real board on Phaser's own bundled Matter engine, without a canvas.
// Only the rendering calls are inert; bodies, collisions and gravity are real.
// @ts-expect-error Phaser ships no types for its internal Matter modules
import Engine from 'phaser/src/physics/matter-js/lib/core/Engine.js';
// @ts-expect-error Phaser ships no types for its internal Matter modules
import Events from 'phaser/src/physics/matter-js/lib/core/Events.js';
// @ts-expect-error Phaser ships no types for its internal Matter modules
import Bodies from 'phaser/src/physics/matter-js/lib/factory/Bodies.js';
// @ts-expect-error Phaser ships no types for its internal Matter modules
import Body from 'phaser/src/physics/matter-js/lib/body/Body.js';
// @ts-expect-error Phaser ships no types for its internal Matter modules
import Composite from 'phaser/src/physics/matter-js/lib/body/Composite.js';

const STEP_MS = 1000 / 60;

/** Accepts any chain of drawing calls and does nothing. */
const inert: unknown = new Proxy(function () { /* inert */ }, {
  get: () => () => inert,
  set: () => true,
});

type Handler = (...args: unknown[]) => void;

function emitter() {
  const handlers: Record<string, Handler[]> = {};
  return {
    on(name: string, fn: Handler) { (handlers[name] ??= []).push(fn); },
    emit(name: string, ...args: unknown[]) { for (const fn of handlers[name] ?? []) fn(...args); },
  };
}

export interface Headless {
  scene: Phaser.Scene;
  input: ReturnType<typeof emitter>;
  gravityY(): number;
  /** Advance physics by one 60Hz step and return its length in ms. */
  step(): number;
}

export function createHeadlessScene(): Headless {
  const engine = Engine.create({ positionIterations: 6, velocityIterations: 4, constraintIterations: 2 });
  engine.gravity.x = 0;
  const worldEvents = emitter();
  const input = emitter();
  Events.on(engine, 'collisionStart', (event: unknown) => worldEvents.emit('collisionstart', event));

  const addBody = (body: unknown) => { Composite.add(engine.world, body); return body; };
  const time = { now: 0 };
  const scene = {
    time,
    input,
    add: { graphics: () => inert, text: () => inert, container: () => inert },
    matter: {
      body: Body,
      add: {
        circle: (x: number, y: number, r: number, o: object) => addBody(Bodies.circle(x, y, r, o)),
        rectangle: (x: number, y: number, w: number, h: number, o: object) =>
          addBody(Bodies.rectangle(x, y, w, h, o)),
      },
      world: {
        on: worldEvents.on,
        setGravity: (_x: number, y: number) => { engine.gravity.y = y; },
        remove: (body: unknown) => Composite.remove(engine.world, body),
      },
    },
  };

  return {
    scene: scene as unknown as Phaser.Scene,
    input,
    gravityY: () => engine.gravity.y,
    step() {
      Engine.update(engine, STEP_MS);
      time.now += STEP_MS;
      return STEP_MS;
    },
  };
}

/** Seeded Math.random replacement, so physics runs repeat exactly. */
export function seededRandom(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
