import test from 'node:test';
import assert from 'node:assert/strict';
import { isResultActivationReady, readSteer } from '../src/gamepad.js';

test('left stick values within the deadzone do not steer', () => {
  const { dir } = readSteer(null, [0.49], []);
  assert.equal(dir, 0);
});

test('holding a steering input does not auto-repeat', () => {
  let result = readSteer(null, [0.8], []);
  assert.equal(result.dir, 1);
  result = readSteer(result.state, [0.8], []);
  assert.equal(result.dir, 0);
});

test('returning to centre re-arms steering for one more step', () => {
  let result = readSteer(null, [-0.8], []);
  assert.equal(result.dir, -1);
  result = readSteer(result.state, [0], []);
  assert.equal(result.dir, 0);
  result = readSteer(result.state, [-0.8], []);
  assert.equal(result.dir, -1);
});

test('D-pad and stick held together count as one steering press', () => {
  let result = readSteer(null, [0.8], Array.from({ length: 16 }, (_, i) => i === 15));
  assert.equal(result.dir, 1);
  result = readSteer(result.state, [0.8], Array.from({ length: 16 }, (_, i) => i === 15));
  assert.equal(result.dir, 0);
});

test('activation buttons are represented in state for rising-edge handling', () => {
  const buttons = Array.from({ length: 10 }, (_, i) => i === 0 || i === 9);
  const first = readSteer(null, [], buttons);
  assert.equal(first.state.a, true);
  assert.equal(first.state.start, true);
  const held = readSteer(first.state, [], buttons);
  assert.equal(held.state.a, true);
  assert.equal(held.state.start, true);
});

test('result activation stays blocked for the first 1.5 seconds', () => {
  assert.equal(isResultActivationReady(1000, 2499), false);
  assert.equal(isResultActivationReady(1000, 2500), true);
});