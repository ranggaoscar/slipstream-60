export const DURATION = 60;
export const BEAT = 0.84;
export const ACTS = ['WARMUP', 'CROSSWIND', 'FINAL SPRINT'];
const LEAD = 1.55;
const LANES = [-1, 0, 1];
const PATTERNS = [
  [0, 1, 1, 0, -1, -1, 0, 1, 0, -1, 0, 0],
  [0, -1, 0, 1, 0, 1, 1, 0, -1, 0, -1, -1],
  [0, 1, 0, -1, 0, -1, 0, 1, 1, 0, 1, 0],
  [0, -1, -1, 0, 1, 0, -1, 0, 1, 1, 0, 0],
];
export function makeCourse(seed = 0) {
  // All variants are mirrored/reordered lane phrases, with no inaccessible two-lane jumps.
  const normalized = Math.abs(Math.trunc(Number(seed) || 0));
  const invert = normalized % 2 ? -1 : 1;
  const offset = Math.floor(normalized / 2) % PATTERNS.length;
  const events = [];
  let i = 0;
  for (let at = LEAD; at < DURATION - 0.3; i++) {
    const act = actAt(at);
    const phrase = PATTERNS[(Math.floor(i / 12) + offset) % PATTERNS.length];
    const lane = phrase[i % phrase.length] * invert || 0;
    let blocked = [];
    if (i > 3 && (act > 0 || i % 3 !== 0)) {
      const others = LANES.filter(x => x !== lane);
      blocked = act === 2 && i % 4 === 2 ? others : [others[(i + offset) % others.length]];
    }
    events.push({ id: i, at, lane, blocked });
    at += [BEAT, 0.73, 0.61][act];
  }
  return events;
}
export const actAt = elapsed => Math.min(2, Math.floor(Math.max(0, elapsed) / 20));
export const multiplier = streak => Math.min(5, 1 + Math.floor(streak / 4));
export class Run {
  constructor(now, seed) {
    this.started = now;
    this.course = makeCourse(seed);
    this.lane = 0;
    this.index = 0;
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.gates = 0;
    this.blockers = 0;
    this.elapsed = 0;
    this.done = false;
  }
  step(direction) {
    if (!this.done && (direction === -1 || direction === 1)) this.lane = Math.max(-1, Math.min(1, this.lane + direction));
  }
  advance(now) {
    if (this.done) return [];
    this.elapsed = Math.max(this.elapsed, Math.min(DURATION, (now - this.started) / 1000));
    const updates = [];
    while (this.course[this.index]?.at <= this.elapsed) {
      const event = this.course[this.index++];
      if (event.lane === this.lane) {
        this.gates++;
        this.streak++;
        this.bestStreak = Math.max(this.streak, this.bestStreak);
        const points = 100 * multiplier(this.streak);
        this.score += points;
        updates.push({ kind: 'hit', points });
      } else {
        this.streak = 0;
        if (event.blocked.includes(this.lane)) {
          this.blockers++;
          this.score = Math.max(0, this.score - 75);
          updates.push({ kind: 'block' });
        } else updates.push({ kind: 'miss' });
      }
    }
    this.done = this.elapsed >= DURATION;
    return updates;
  }
}
