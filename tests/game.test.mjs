import test from 'node:test';
import assert from 'node:assert/strict';
import { actAt, DURATION, makeCourse, multiplier, Run } from '../src/game.js';
import { BOARD_KEY, dayKey, nickname, rankToday, readScores, saveScore } from '../src/leaderboard.js';
const store = () => { const entries = new Map(); return { getItem: k => entries.get(k), setItem: (k, v) => entries.set(k, v) }; };
const score = (value, name = 'Pilot', gates = 4) => ({ name, score: value, gates, streak: 4 });
test('all eight course variants remain navigable and do not obstruct the gate', () => {
  const variants = new Set();
  for (let seed = 0; seed < 8; seed++) {
    const course = makeCourse(seed);
    variants.add(course.map(x => x.lane).join(','));
    assert.ok(course.length >= 42);
    assert.ok(course.at(-1).at < DURATION);
    course.forEach((e, i) => {
      assert.ok(e.blocked.every(l => l !== e.lane));
      if (i) assert.ok(Math.abs(e.lane - course[i - 1].lane) <= 1, `seed ${seed} event ${i}`);
    });
  }
  assert.equal(variants.size, 8);
});
test('timer is monotonic, completes at exactly 60 s, and blocks late steering', () => {
  const run = new Run(1000, 2);
  run.advance(60999); assert.equal(run.done, false);
  run.advance(1005); assert.equal(run.elapsed, 59.999);
  run.advance(61000); assert.equal(run.done, true); assert.equal(run.elapsed, 60);
  run.step(1); assert.equal(run.lane, 0);
  assert.deepEqual([actAt(0), actAt(20), actAt(40), actAt(60)], [0, 1, 2, 2]);
});
test('streak gates increase score and multiplier is capped', () => {
  const run = new Run(0, 0);
  for (const e of run.course.slice(0, 20)) {
    run.step(Math.sign(e.lane - run.lane));
    assert.equal(run.advance(e.ms)[0].kind, e.type === 'in' ? 'charge' : 'hit');
  }
  assert.equal(run.gates, 10); assert.equal(run.bestStreak, 10); assert.equal(multiplier(20), 5);
  assert.ok(run.score > 2000);
});
test('blocker resets streak and never creates a negative score', () => {
  const run = new Run(0, 0);
  const e = run.course.find(x => x.blocked.length);
  run.advance((e.at - 0.05) * 1000);
  while (run.lane !== e.blocked[0]) run.step(Math.sign(e.blocked[0] - run.lane));
  run.score = 10; run.streak = 3;
  assert.deepEqual(run.advance(e.at * 1000 + 0.01), [{kind:'block'}]);
  assert.equal(run.streak, 0); assert.equal(run.score, 0); assert.equal(run.blockers, 1);
});
test('new run resets lane, stats, progress, and clock', () => {
  const one = new Run(0, 0); one.step(1); one.advance(60000);
  const two = new Run(65000, 1); two.advance(65000);
  assert.deepEqual([two.lane,two.score,two.gates,two.elapsed,two.index,two.done], [0,0,0,0,0,false]);
});
test('local board stores ten ranks for today; same score breaks by gates then time', () => {
  const storage = store();
  const now = new Date(2026, 11, 2, 11);
  assert.equal(saveScore(storage, score(900, 'Yesterday'), new Date(2026, 11, 1, 11)), 'ranked');
  for (let i = 0; i < 12; i++) saveScore(storage, score(i * 10, `P${i}`), new Date(now.getTime() + i));
  saveScore(storage, score(110, 'Higher gates', 5), new Date(now.getTime()+50));
  const today = rankToday(readScores(storage), dayKey(now));
  assert.equal(today.length, 10); assert.equal(today[0].name, 'HIGHER GATES'); assert.equal(today[1].name, 'P11');
  assert.equal(saveScore(storage, score(0), now), 'outside-top-ten');
});
test('malformed records, unavailable storage, and unsafe nicknames are handled', () => {
  const storage = store(); storage.setItem(BOARD_KEY, '{'); assert.deepEqual(readScores(storage), []);
  storage.setItem(BOARD_KEY, JSON.stringify([{name:'<bad>', score:2}])); assert.deepEqual(readScores(storage), []);
  assert.equal(nickname('  <nóva> '), 'NVA'); assert.equal(nickname('**'), 'GUEST');
  assert.equal(saveScore({getItem(){ throw new Error(); },setItem(){ throw new Error(); }}, score(100)), false);
});
