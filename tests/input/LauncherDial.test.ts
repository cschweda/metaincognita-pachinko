import { describe, it, expect } from 'vitest';
import { DEAD_ZONE_THRESHOLD, DIAL_MAX_ROTATION } from '../../src/utils/constants';
import { LauncherDial } from '../../src/input/LauncherDial';
import { BallPool } from '../../src/physics/BallPool';
import { BallEconomy } from '../../src/economy/BallEconomy';
import { bridge } from '../../src/utils/bridge';
import { createHeadlessScene } from '../helpers/headlessScene';

describe('LauncherDial constants', () => {
  it('dead zone threshold is 20%', () => {
    expect(DEAD_ZONE_THRESHOLD).toBe(0.20);
  });

  it('dial max rotation is 270 degrees', () => {
    expect(DIAL_MAX_ROTATION).toBe(270);
  });

  it('0% power maps to 0 degrees rotation', () => {
    const power = 0;
    const rotation = power * DIAL_MAX_ROTATION;
    expect(rotation).toBe(0);
  });

  it('100% power maps to 270 degrees rotation', () => {
    const power = 1;
    const rotation = power * DIAL_MAX_ROTATION;
    expect(rotation).toBe(270);
  });

  it('power below dead zone should not fire', () => {
    const power = 0.15;
    expect(power > DEAD_ZONE_THRESHOLD).toBe(false);
  });

  it('power above dead zone should fire', () => {
    const power = 0.25;
    expect(power > DEAD_ZONE_THRESHOLD).toBe(true);
  });
});

describe('LauncherDial wheel direction', () => {
  it('scroll down (positive deltaY) decreases power', () => {
    expect(LauncherDial.wheelPowerStep(100)).toBeLessThan(0);
  });

  it('scroll up (negative deltaY) increases power', () => {
    expect(LauncherDial.wheelPowerStep(-100)).toBeGreaterThan(0);
  });

  it('no vertical scroll means no power change', () => {
    expect(LauncherDial.wheelPowerStep(0)).toBe(0);
  });
});

describe('LauncherDial angle to power', () => {
  // The dial sweeps 270 degrees clockwise from lower-left (135°) to lower-right (45°)
  const at = (deg: number) => {
    const rad = deg * Math.PI / 180;
    return LauncherDial.powerFromOffset(Math.cos(rad) * 30, Math.sin(rad) * 30);
  };

  it('maps the ends and middle of the sweep', () => {
    expect(at(135)).toBeCloseTo(0);
    expect(at(270)).toBeCloseTo(0.5);
    expect(at(45)).toBeCloseTo(1);
  });

  it('snaps to the nearer end inside the gap (regression: nudging below 0% jumped to 100%)', () => {
    expect(at(125)).toBe(0);
    expect(at(55)).toBe(1);
  });
});

describe('LauncherDial firing', () => {
  function setup() {
    const { scene, input } = createHeadlessScene();
    const economy = new BallEconomy();
    const held = new Set<string>();
    const dial = new LauncherDial(scene, new BallPool(scene), economy, { isHeld: (c) => held.has(c) });
    dial.setPower(0.5);
    const run = (from: number, to: number) => { for (let t = from; t < to; t += 16) dial.update(t); };
    return { dial, economy, held, input, run, launched: () => economy.getState().ballsLaunched };
  }
  const pointer = { x: 680, y: 880, isDown: true };

  it('stops when the mouse is released outside the canvas (regression: fired forever)', () => {
    const { input, run, launched } = setup();
    input.emit('pointerdown', pointer);
    run(2000, 4500);
    expect(launched()).toBeGreaterThan(0);
    input.emit('pointerupoutside', pointer);
    const before = launched();
    run(4500, 9000);
    expect(launched()).toBe(before);
  });

  it('stops if the pointer is lost without any release event', () => {
    const { input, run, launched } = setup();
    const lost = { ...pointer };
    input.emit('pointerdown', lost);
    lost.isDown = false;
    run(2000, 6000);
    expect(launched()).toBe(0);
  });

  it('keeps firing when a different finger lifts', () => {
    const { input, run, launched } = setup();
    input.emit('pointerdown', pointer);
    input.emit('pointerup', { x: 10, y: 10, isDown: false });
    run(2000, 4500);
    expect(launched()).toBeGreaterThan(0);
  });

  it('announces an empty tray at the firing rate, not every frame', () => {
    const { economy, held, run } = setup();
    economy.cashOut();
    let announcements = 0;
    const listener = () => { announcements++; };
    bridge.on('economy:empty', listener);
    held.add('Space');
    run(2000, 5000);
    bridge.off('economy:empty', listener);
    expect(announcements).toBeLessThanOrEqual(3);
  });

  it('can be aimed and fired from the side panel', () => {
    const { dial, run, launched } = setup();
    bridge.emit({ type: 'launcher:power', data: { power: 0.7 } });
    expect(dial.getPower()).toBe(0.7);
    bridge.emit({ type: 'launcher:hold', data: { held: true } });
    run(2000, 4500);
    const fired = launched();
    expect(fired).toBeGreaterThan(0);
    bridge.emit({ type: 'launcher:hold', data: { held: false } });
    run(4500, 9000);
    expect(launched()).toBe(fired);
    dial.destroy();
  });
});
