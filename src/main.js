import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource-variable/space-grotesk/wght.css';
import './style.css';
import { ACTS, DURATION, Run, actAt, multiplier } from './game.js';
import { BOARD_KEY, readScores, rankToday, saveScore } from './leaderboard.js';
import { AudioFeedback } from './audio.js';

const $ = id => document.getElementById(id);
const number = new Intl.NumberFormat('en-US');
const format = n => number.format(n);
const storage = (() => { try { return localStorage; } catch { return null; } })();
const audio = new AudioFeedback();
const mode = new URLSearchParams(location.search).get('view');
if (mode === 'board') showBoard();
else startArcade();

function showBoard() {
  $('arcade').hidden = true;
  $('board').hidden = false;
  document.title = 'Track records — Slipstream 60';
  function render() {
    const rows = rankToday(readScores(storage));
    $('board-note').textContent = `${new Intl.DateTimeFormat('en-US',{month:'long',day:'numeric',year:'numeric'}).format(new Date())} / Local top ten`;
    $('ranks').replaceChildren();
    if (!rows.length) {
      const empty = document.createElement('li');
      empty.className = 'empty';
      empty.textContent = 'No scores yet. Claim the first run.';
      $('ranks').append(empty);
      return;
    }
    rows.forEach((record, i) => {
      const li = document.createElement('li');
      for (const [value, style] of [[i+1,'rank'],[record.name,'pilot'],[`${record.gates} gates`,'gates'],[format(record.score),'points']]) {
        const span = document.createElement('span'); span.textContent = value; span.className = style; li.append(span);
      }
      $('ranks').append(li);
    });
  }
  window.addEventListener('storage', e => { if (e.key === BOARD_KEY || e.key === null) render(); });
  window.addEventListener('focus',render);
  setInterval(render,60000);
  $('fullscreen').addEventListener('click', async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await $('board').requestFullscreen(); } catch { /* Browser may disallow it. */ }
  });
  $('fullscreen').hidden = !document.fullscreenEnabled;
  document.addEventListener('fullscreenchange', () => { $('fullscreen').textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen'; });
  render();
}

async function startArcade() {
  const arcade = $('arcade');
  let phase = 'lobby', run = null, seed = 0, feedbackAt = 0, track;
  function view(next) {
    phase = next;
    arcade.dataset.phase = phase;
    $('lobby').hidden = phase !== 'lobby';
    $('hud').hidden = phase !== 'run';
    $('steering').hidden = phase !== 'run';
    $('result').hidden = phase !== 'result';
  }
  view('lobby');
  $('sound').addEventListener('click', () => {
    const enabled = audio.toggle();
    $('sound').textContent = enabled ? 'Sound on' : 'Sound off';
    $('sound').setAttribute('aria-pressed', String(enabled));
  });
  function setText(el, content) { if (el.textContent !== content) el.textContent = content; }
  function paintStats() {
    setText($('time'), Math.max(0,DURATION-run.elapsed).toFixed(1));
    setText($('score'),format(run.score));
    setText($('combo'),`×${multiplier(run.streak)}`);
    setText($('act'),ACTS[actAt(run.elapsed)]);
    $('elapsed').style.transform = `scaleX(${run.elapsed / DURATION})`;
    arcade.dataset.lane = String(run.lane);
    arcade.dataset.gates = String(run.gates);
  }
  function launch() {
    run = new Run(performance.now(), seed++);
    $('pilot').value = '';
    $('score-form').hidden = false;
    $('save-status').hidden = true;
    $('feedback').textContent = '';
    arcade.dataset.feedback = '';
    paintStats(); view('run'); audio.play('start');
  }
  function complete() {
    $('final-score').textContent = format(run.score);
    $('stats').textContent = `${run.gates} gates cleared  /  ${run.bestStreak} best streak  /  ${run.blockers} blockers hit`;
    view('result'); audio.play('end'); $('finish-title').focus();
  }
  function step(d) {
    if (phase !== 'run') return;
    update(performance.now()); // Resolve deadlines before changing lanes.
    if (phase === 'run') { run.step(d); arcade.dataset.lane = String(run.lane); }
  }
  function update(now) {
    if (phase !== 'run') return;
    for (const event of run.advance(now)) {
      arcade.dataset.feedback = event.kind;
      $('feedback').textContent = event.kind === 'hit' ? `+${event.points}` : event.kind === 'block' ? 'BLOCKED −75' : 'MISSED GATE';
      feedbackAt = now;
      audio.play(event.kind);
    }
    if(now - feedbackAt > 280 && arcade.dataset.feedback) { arcade.dataset.feedback=''; $('feedback').textContent=''; }
    paintStats();
    if(run.done) complete();
  }
  document.addEventListener('keydown', e => {
    if (phase !== 'run' || e.altKey || e.ctrlKey || e.metaKey) return;
    const d = ['ArrowLeft','a','A'].includes(e.key) ? -1 : ['ArrowRight','d','D'].includes(e.key) ? 1 : 0;
    if (!d) return;
    e.preventDefault();
    if (!e.repeat) step(d);
  });
  $('steering').addEventListener('click', e => { const key = e.target.closest('[data-step]'); if (key) step(Number(key.dataset.step)); });
  $('score-form').addEventListener('submit', e => {
    e.preventDefault();
    if (phase !== 'result' || $('score-form').hidden) return;
    const saved = saveScore(storage,{name:$('pilot').value,score:run.score,gates:run.gates,streak:run.bestStreak});
    $('save-status').textContent = saved === 'ranked' ? 'Saved to today’s leaderboard.' : saved === 'outside-top-ten' ? 'Run complete. This score is outside today’s top ten.' : 'Unable to save: browser storage is unavailable.';
    $('save-status').hidden = false;
    $('score-form').hidden = Boolean(saved);
    if(saved) $('again').focus();
  });
  $('start').addEventListener('click', launch);
  $('again').addEventListener('click', launch);
  try {
    const { createTrack } = await import('./scene.js');
    track = await createTrack($('track'));
    track.draw(performance.now(),null,'lobby');
  } catch (error) {
    console.error('Track could not start:',error);
    $('track').replaceChildren();
    $('fatal').textContent = 'The 3D track could not load. Try a current browser with WebGL 2 enabled and reload.';
    $('fatal').hidden = false;
    $('start').textContent = 'Track unavailable';
    return;
  }
  $('track').dataset.ready = 'true';
  $('start').disabled = false;
  $('start').textContent = 'Start 60-second run';
  function frame(now) {
    update(now);
    if (!document.hidden) track.draw(now,run,phase);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
