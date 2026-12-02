import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource-variable/space-grotesk/wght.css';
import './style.css';
import './whitepass.css';
import { ACTS, DURATION, Run, actAt, multiplier } from './game.js';
import { isResultActivationReady, readSteer } from './gamepad.js';
import { BOARD_KEY, dayKey, readScores, rankToday, saveScore } from './leaderboard.js';
import { captureEcho, dailySeed, EchoRace, readEcho, saveEcho } from './echo.js';
import { uplink, downlink } from './telemetry.js';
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
  document.title = 'Whitepass timing — Slipstream 60';
  downlink(t=>{
    const live=t?.phase==='run', finished=t?.phase==='result';
    $('timing').dataset.state=live?'live':finished?'result':'idle';
    $('onair').textContent=live?'Live on course':finished?'At the finish':'On the apron';
    $('live-points').textContent=live||finished?format(t.score):'—';
    const delta=t?.gap==null?'Solo flight':gapText(t.gap);
    $('live-detail').textContent=live?`${t.left}s left · ${t.gates} delivered · ${delta}`:finished?`${t.gates} delivered · ${delta}`:'Waiting for a pilot to launch.';
    Array.from($('spectator-strip').children).forEach((v,i)=>{v.classList.toggle('here',live&&t.lane===i-1);v.classList.toggle('target',live&&t.target===i-1);});
  });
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
      for (const [value, style] of [[i+1,'rank'],[record.name,'pilot'],[`${record.gates} relays`,'gates'],[format(record.score),'points']]) {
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

function gapText(delta) {return delta===0?'Level with echo':`${format(Math.abs(delta))} ${delta>0?'ahead of':'behind'} echo`;}

async function startArcade() {
  const arcade = $('arcade');
  let phase='lobby',run=null,track,echo=null,feedbackAt=0,startedDate,flightDay,latest=readEcho(storage,dayKey()),memoryOnly=false,lastLink=-Infinity;
  let gamepadState = null;
  let resultEndedAt = null;
  const send=uplink(), strips=Array.from($('navigator').querySelector('.lane-strip').children),names=['Left','Centre','Right'];
  $('lobby-echo').textContent=latest?'The last pilot’s flight echo is waiting.':'Your flight can set the line for the next pilot.';
  function link(){send({phase,score:run?.score??0,gates:run?.gates??0,left:Math.ceil(DURATION-(run?.elapsed??0)),lane:run?.lane??0,target:run?.course[run.index]?.lane??null,gap:echo?run.score-echo.run.score:null});}
  function view(next) {
    phase = next;
    arcade.dataset.phase = phase;
    $('lobby').hidden = phase !== 'lobby';
    $('hud').hidden = phase !== 'run';
    $('navigator').hidden = phase !== 'run';
    $('steering').hidden = phase !== 'run';
    $('result').hidden = phase !== 'result';
    link();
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
    setText($('echo-gap'),echo?gapText(run.score-echo.run.score):'Solo flight');
    const next=run.course[run.index];
    const missed=next?.type==='out'&&!run.cargo;
    const aim=missed?run.course[run.index+1]:next;
    $('navigator').dataset.type=aim?.type??'in';
    setText($('target-name'),aim?.type==='out'?'Deliver frame':aim?'Catch ring':'Finish');
    setText($('lane-name'),aim?names[aim.lane+1]:'');
    strips.forEach((el,i)=>{el.classList.toggle('here',i===run.lane+1);el.classList.toggle('target',aim?.lane===i-1);});
    $('elapsed').style.transform = `scaleX(${run.elapsed / DURATION})`;
    arcade.dataset.lane = String(run.lane);
    arcade.dataset.gates = String(run.gates);
    arcade.dataset.cargo=String(Boolean(run.cargo));arcade.dataset.nextLane=String(aim?.lane??'');
    arcade.dataset.leg=String(aim?.id??'');arcade.dataset.echoLane=echo?String(echo.run.lane):'';
    arcade.dataset.echoScore=echo?String(echo.run.score):'';
  }
  function launch() {
    startedDate=new Date();flightDay=dayKey(startedDate);
    const memory=latest?.day===flightDay?latest:null;
    const rival=(memoryOnly?memory:null)??readEcho(storage,flightDay)??memory;
    echo=rival?new EchoRace(rival):null;
    run = new Run(performance.now(), dailySeed(flightDay));
    resultEndedAt = null;
    arcade.dataset.seed=String(run.seed);feedbackAt=0;lastLink=-Infinity;
    $('pilot').value = '';
    $('score-form').hidden = false;
    $('save-status').hidden = true;
    $('feedback').textContent = '';
    $('save-status').textContent='';$('result-echo').textContent='';$('final-score').textContent='0';$('stats').textContent='';$('splits').replaceChildren();
    arcade.dataset.feedback = '';
    paintStats(); view('run'); audio.play('start');
  }
  function complete(now) {
    resultEndedAt = now;
    $('final-score').textContent = format(run.score);
    $('stats').textContent = `${run.gates} signals delivered · ${run.clean} clean lines · ${run.blockers} barriers hit`;
    $('splits').replaceChildren(...run.sectors.map((n,i)=>{const d=document.createElement('div'),label=document.createElement('span'),value=document.createElement('b');label.textContent=ACTS[i];value.textContent=(n>0?'+':'')+format(n);d.append(label,value);return d;}));
    const rec=captureEcho(run,flightDay);
    if(rec){latest=rec;memoryOnly=!saveEcho(storage,rec);}
    const delta=echo?run.score-echo.run.score:null;
    $('result-echo').textContent=(delta===null?'':delta===0?'Tied the echo. ':delta>0?`Beat the echo by ${format(delta)}. `:`Echo ahead by ${format(-delta)}. `)+(rec?'Your flight is the next pilot’s rival.':run.gates?'Flight complete.':'Catch a ring and deliver a signal to leave an echo.');
    $('score-form').hidden=run.gates===0;
    view('result'); audio.drive(false); audio.play('end'); $('finish-title').focus();
  }
  function step(d) {
    if (phase !== 'run') return;
    update(performance.now()); // Resolve deadlines before changing lanes.
    if (phase === 'run' && run.step(d)) {paintStats();link();}
  }
  function update(now) {
    if (phase !== 'run') return;
    const events=run.advance(now);echo?.advance(run.ms);
    for (const event of events.slice(-1)) {
      arcade.dataset.feedback = event.kind;
      $('feedback').textContent = event.kind==='hit'?`${event.clean?'Clean line':'Delivered'} +${format(event.points)}`:event.kind==='charge'?'Signal aboard':event.kind==='block'?'Barrier hit':event.kind==='miss'?'Ring missed':'No delivery';
      feedbackAt = now;
      audio.play(event.kind);
      track?.pulse(event.kind,now,run.lane);
    }
    if(now - feedbackAt > 600 && arcade.dataset.feedback) { arcade.dataset.feedback=''; $('feedback').textContent=''; }
    paintStats();
    if(now-lastLink>250){link();lastLink=now;}
    audio.drive(!document.hidden,actAt(run.elapsed)*.33+(run.cargo ? .27 : 0));
    if(run.done) complete(now);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.drive(false);else update(performance.now());});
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
    const saved = saveScore(storage,{name:$('pilot').value,score:run.score,gates:run.gates,streak:run.bestStreak},dayKey()===flightDay?new Date():startedDate);
    $('save-status').textContent = saved === 'ranked' ? 'Saved to today’s leaderboard.' : saved === 'outside-top-ten' ? 'Run complete. This score is outside today’s top ten.' : 'Unable to save: browser storage is unavailable.';
    $('save-status').hidden = false;
    $('score-form').hidden = Boolean(saved);
    if(saved) $('again').focus();
  });
  $('start').addEventListener('click', launch);
  $('again').addEventListener('click', launch);
  function pollGamepad(now) {
    if (typeof navigator.getGamepads !== 'function') return;
    const gamepad = Array.from(navigator.getGamepads() ?? []).find(pad => pad?.connected);
    const previous = gamepadState;
    const { dir, state } = readSteer(previous, gamepad?.axes, gamepad?.buttons);
    gamepadState = state;
    if (phase === 'run') {
      if (dir) step(dir);
      return;
    }
    const activation = (state.a && !previous?.a) || (state.start && !previous?.start);
    if (!activation || document.activeElement === $('pilot')) return;
    if (phase === 'lobby') $('start').click();
    else if (phase === 'result' && isResultActivationReady(resultEndedAt, now)) $('again').click();
  }
  try {
    const { createTrack } = await import('./whitepass-scene.js');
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
    pollGamepad(now);
    if (!document.hidden) track.draw(now,run,phase,echo?.run);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
