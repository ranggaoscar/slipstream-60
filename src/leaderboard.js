// Whitepass uses a different scoring model. The old board remains untouched.
export const BOARD_KEY = 'slipstream60:whitepass:scores:v2';
const MAX_RECORDS = 60;
export function dayKey(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
export function nickname(value) {
  return String(value ?? '').trim().toUpperCase().replace(/[^A-Z0-9 _-]/g, '').trim().slice(0, 16) || 'GUEST';
}
const whole = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
function valid(r) {
  return r && typeof r.name === 'string' && r.name === nickname(r.name) && whole(r.score, 60000)
    && whole(r.gates, 120) && whole(r.streak, 120) && Number.isSafeInteger(r.at) && r.at > 0
    && typeof r.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.day);
}
export function readScores(storage) {
  try {
    const list = JSON.parse(storage?.getItem(BOARD_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter(valid).slice(0, MAX_RECORDS) : [];
  } catch { return []; }
}
export function rankToday(list, day = dayKey()) {
  return list.filter(r => r.day === day).sort((a, b) => b.score - a.score || b.gates - a.gates || a.at - b.at).slice(0, 10);
}
export function saveScore(storage, { name, score, gates, streak }, now = new Date()) {
  const row = { name: nickname(name), score, gates, streak, at: now.getTime(), day: dayKey(now) };
  if (!valid(row) || !storage) return false;
  try {
    const previous = readScores(storage);
    const current = [...rankToday([...previous, row], row.day)];
    const older = previous.filter(r => r.day !== row.day);
    storage.setItem(BOARD_KEY, JSON.stringify([...current, ...older].slice(0, MAX_RECORDS)));
    // Keep only top 10 per day; a valid run below the cutoff is not a storage failure.
    return current.includes(row) ? 'ranked' : 'outside-top-ten';
  } catch { return false; }
}
