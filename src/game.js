export const DURATION = 60;
export const ACTS = ['Approach', 'Ridgeline', 'Summit sprint'];
export const MAX_MOVES = 4096;
const LANES = [-1, 0, 1];
export function makeCourse(seed = 0) {
  // Every signal is a pair. Neither crossing alone pays, and their lanes always differ.
  let state = (Math.abs(Math.trunc(seed)) % 8 + 1) * 2654435761 >>> 0;
  const next = () => ((state = (Math.imul(state,1664525) + 1013904223) >>> 0) / 4294967296);
  const pickSide = () => next() < .5 ? -1 : 1;
  const neighbor = lane => lane === 0 ? pickSide() : 0;
  const events = [];
  let last = 0;
  for (let pair=0, ms=1800; ; pair++) {
    const act=actAt(ms/1000), gap=[1490,1120,820][act], rest=[1450,1150,870][act];
    if (ms+gap > DURATION*1000-280) break;
    const entry=pair===0 ? 0 : next()<.38 ? last : neighbor(last);
    const exit=pair===0 ? 1 : neighbor(entry);
    for (const [type,lane,time] of [['in',entry,ms],['out',exit,ms+gap]]) {
      const others=LANES.filter(l=>l!==lane);
      const blocked=pair<2 || next() > [.34,.49,.62][act] ? [] : [others[Math.floor(next()*2)]];
      events.push({id:events.length,pair,type,lane,ms:time,at:time/1000,blocked});
    }
    last=exit; ms+=gap+rest;
  }
  return events;
}
export const actAt = elapsed => Math.min(2, Math.floor(Math.max(0, elapsed) / 20));
export const multiplier = streak => Math.min(5, 1 + Math.floor(streak / 4));
export class Run {
  constructor(now, seed = 0) {
    this.started = now;
    this.seed = seed;
    this.course = makeCourse(seed);
    this.lane = 0;
    this.index = 0;
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.gates = 0;
    this.blockers = 0;
    this.elapsed = 0;
    this.ms = 0;
    this.clean = 0;
    this.cargo = null;
    this.moves = [];
    this.overflow = false;
    this.sectors = [0,0,0];
    this.done = false;
  }
  step(direction) {
    if (this.done || ![-1,1].includes(direction)) return false;
    const lane=Math.max(-1, Math.min(1, this.lane+direction));
    if (lane===this.lane) return false;
    this.lane=lane;
    if (this.moves.length<MAX_MOVES) this.moves.push([this.ms,direction]); else this.overflow=true;
    if (this.cargo) this.cargo.moves++;
    return true;
  }
  advance(now) {
    if (this.done) return [];
    this.ms=Math.max(this.ms, Math.min(DURATION*1000, Math.floor(now-this.started)));
    this.elapsed=this.ms/1000;
    const updates = [];
    while (this.course[this.index]?.ms <= this.ms) {
      const event = this.course[this.index++];
      const before=this.score;
      if (event.type==='in') this.cargo=null;
      if (event.type==='in' && event.lane===this.lane) {
        this.cargo={pair:event.pair,moves:0}; updates.push({kind:'charge'});
      } else if (event.type==='out' && event.lane===this.lane && this.cargo?.pair===event.pair) {
        const clean=this.cargo.moves===1;
        this.gates++;
        this.streak++;
        if(clean)this.clean++;
        this.bestStreak = Math.max(this.streak, this.bestStreak);
        const points = (180 + (clean ? 60 : 0)) * multiplier(this.streak);
        this.score += points;
        updates.push({kind:'hit',points,clean});
      } else {
        this.streak = 0;
        if (event.blocked.includes(this.lane)) {
          this.blockers++;
          this.score = Math.max(0, this.score - 75);
          updates.push({ kind: 'block' });
        } else updates.push({kind:event.type==='in'?'miss':'lost'});
      }
      if(event.type==='out') this.cargo=null;
      this.sectors[actAt(event.at)]+=this.score-before;
    }
    this.done = this.elapsed >= DURATION;
    return updates;
  }
}
