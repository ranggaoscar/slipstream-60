import { DURATION, MAX_MOVES, Run } from './game.js';

export const ECHO_KEY = 'slipstream60:whitepass:echo:v2';
const VERSION=2;
const dayFormat=/^\d{4}-\d{2}-\d{2}$/;
export function dailySeed(day) {
  return Math.abs(Math.floor(Date.parse(`${day}T00:00:00Z`)/86400000)) % 8;
}
function valid(record,day) {
  if(!record || record.v!==VERSION || !dayFormat.test(day) || record.day!==day || record.seed!==dailySeed(day)
    || !Array.isArray(record.moves) || !record.moves.length || record.moves.length>MAX_MOVES) return false;
  let prev=-1, lane=0;
  for(const move of record.moves) {
    if(!Array.isArray(move) || move.length!==2) return false;
    const [ms,dir]=move;
    if(!Number.isInteger(ms) || ms<0 || ms>=DURATION*1000 || ms<prev || ![-1,1].includes(dir) || Math.abs(lane+dir)>1) return false;
    lane+=dir;prev=ms;
  }
  return true;
}
export function captureEcho(run,day) {
  if(!run.done || !run.gates || run.overflow || run.seed!==dailySeed(day))return null;
  return {v:VERSION,day,seed:run.seed,moves:run.moves.map(([t,d])=>[t,d])};
}
export function saveEcho(storage,rec) {
  try { if(!storage || !valid(rec,rec?.day))return false;storage.setItem(ECHO_KEY,JSON.stringify(rec));return true; } catch { return false; }
}
export function readEcho(storage,day) {
  try {
    const raw=storage?.getItem(ECHO_KEY);if(!raw || raw.length>65536)return null;
    const rec=JSON.parse(raw);if(!valid(rec,day))return null;
    const check=new EchoRace(rec);check.advance(DURATION*1000);
    return check.run.gates ? rec : null;
  } catch { return null; }
}
// Resolve the course deadline before applying any controls with that timestamp (same as live play).
export class EchoRace {
  constructor(rec) {this.run=new Run(0,rec.seed);this.moves=rec.moves;this.cursor=0;}
  advance(ms) {
    while(this.cursor<this.moves.length && this.moves[this.cursor][0]<=ms) {
      const [time,dir]=this.moves[this.cursor++]; this.run.advance(time);this.run.step(dir);
    }
    this.run.advance(ms);
  }
}
