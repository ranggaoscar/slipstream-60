"""Whitepass: exercise the shipped build, no mocks, isolated browser storage. Use --look for a short visual check."""
import argparse
import json
import os
import time
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser();parser.add_argument('--look',action='store_true');parser.add_argument('--native',action='store_true');parser.add_argument('--film',action='store_true');args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
out=root/'qa-output'/'whitepass';out.mkdir(exist_ok=True,parents=True)
url=os.environ.get('BOOTH_URL','http://127.0.0.1:4191/').rstrip('/')+'/'
origin=urlsplit(url).netloc; scheme=urlsplit(url).scheme
chrome=os.environ.get('BOOTH_CHROME',r'C:\Program Files\Google\Chrome\Application\chrome.exe')
errors=[];foreign=[];seen=set();marks={}
ECHO='slipstream60:whitepass:echo:v2'; LEGACY='slipstream60:scores:v1'

def route(r):
    p=urlsplit(r.request.url)
    if p.scheme in ('blob','data') or (p.netloc==origin and p.scheme==scheme):r.continue_()
    else:foreign.append(r.request.url);r.abort()

def watch(pg,label):
    pg.on('pageerror',lambda e:errors.append([label,str(e)]))
    pg.on('console',lambda m:errors.append([label,m.text]) if m.type=='error' else None)
    pg.on('response',lambda r:errors.append([label,r.url,r.status]) if r.status>=400 else None)
    pg.on('request',lambda r:seen.add(urlsplit(r.url).path))
    pg.on('requestfailed',lambda r:errors.append([label,r.url,r.failure]))

def layout(pg):
    assert pg.evaluate('document.documentElement.scrollWidth===innerWidth'), 'horizontal overflow'
    for sel in ['#start','#again','#steering button','#navigator','#score-form button']:
        el=pg.locator(sel).first
        if el.is_visible():
            b=el.bounding_box(); v=pg.viewport_size
            assert b['x']>=-1 and b['x']+b['width']<=v['width']+1 and b['y']>=-1 and b['y']+b['height']<=v['height']+1, (sel,b,v)

def shot(pg,name):pg.screenshot(path=str(out/name),timeout=20000,animations='disabled')

def ready(pg):
    pg.goto(url,wait_until='load');pg.wait_for_function("document.querySelector('#track').dataset.ready==='true' || !document.querySelector('#fatal').hidden",timeout=40000)
    assert pg.locator('#track').get_attribute('data-ready')=='true',(pg.locator('#fatal').inner_text(),errors)
    assert pg.evaluate("document.querySelector('canvas').getContext('webgl2').getError()") == 0
    pg.evaluate('document.fonts.ready');assert pg.evaluate('''document.fonts.check('800 72px "Barlow Condensed"') && document.fonts.check('400 16px "Space Grotesk Variable"')''');layout(pg)

def local(pg,key):return pg.evaluate('(key)=>localStorage.getItem(key)',key)

def number(pg,sel):return int(pg.locator(sel).inner_text().replace(',',''))

def mobile_check(browser):
    ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,reduced_motion='reduce');ctx.route('**/*',route);pg=ctx.new_page();watch(pg,'touch');ready(pg);shot(pg,'05-touch-lobby.png');pg.locator('#start').tap()
    pg.locator('[data-step="-1"]').tap();assert pg.locator('#arcade').get_attribute('data-lane')=='-1';before=float(pg.locator('#time').inner_text());pg.set_viewport_size({'width':844,'height':390});layout(pg)
    pg.locator('[data-step="1"]').tap();assert pg.locator('#arcade').get_attribute('data-lane')=='0';assert float(pg.locator('#time').inner_text())<=before
    pg.set_viewport_size({'width':390,'height':844});pg.wait_for_timeout(250);layout(pg);assert pg.locator('[data-step="1"]').bounding_box()['height']>=44;shot(pg,'06-touch-flight.png');ctx.close()

with sync_playwright() as p:
    opts=['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']+((['--enable-gpu','--use-angle=d3d11'] if os.name=='nt' else ['--enable-gpu']) if args.native else ['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    browser=p.chromium.launch(headless=True,executable_path=chrome if Path(chrome).is_file() else None,args=opts)
    capture_size={'width':1280,'height':720};vid={'record_video_dir':str(out/'raw'),'record_video_size':capture_size} if args.film else {}
    ctx=browser.new_context(viewport=capture_size if args.film else {'width':1440,'height':900},device_scale_factor=1,**vid);ctx.route('**/*',route)
    pilot_origin=time.monotonic();pg=ctx.new_page();watch(pg,'pilot');board_origin=time.monotonic();board=ctx.new_page();watch(board,'timing');board.goto(url+'?view=board');assert 'No scores yet' in board.locator('#ranks').inner_text()
    board.evaluate('(k)=>localStorage.setItem(k,JSON.stringify([{name:"LEGACY TEST",score:2325}]))',LEGACY)
    pg.bring_to_front();ready(pg);shot(pg,'01-lobby.png')
    if args.film:marks['lobby']=round(time.monotonic()-pilot_origin,2);pg.wait_for_timeout(3200)
    assert 'Whitepass' in pg.title() and not pg.locator('#start').is_disabled()
    assert pg.locator('#sound').get_attribute('aria-pressed')=='false';pg.locator('#sound').click();assert pg.locator('#sound').get_attribute('aria-pressed')=='true'
    pg.locator('#start').click();start=time.monotonic();marks['flight']=round(start-pilot_origin,2);assert pg.locator('#echo-gap').inner_text()=='Solo flight'
    board.wait_for_function("document.querySelector('#timing').dataset.state==='live'")
    pg.wait_for_function("document.querySelector('#arcade').dataset.cargo==='true'",timeout=9000);assert number(pg,'#score')==0;pg.keyboard.press('ArrowRight')
    pg.wait_for_function("Number(document.querySelector('#arcade').dataset.gates)>0",timeout=7000);assert number(pg,'#score')==240
    board.wait_for_function("document.querySelector('#live-points').textContent==='240'");shot(pg,'02-flight.png');layout(pg)
    pg.locator('#sound').click();assert pg.locator('#sound').get_attribute('aria-pressed')=='false'
    render={k:pg.locator('#track').get_attribute('data-'+k) for k in ['calls','triangles','scale','quality']}
    assert int(render['calls'])>0 and int(render['triangles'])>7000
    if args.look:
        ctx.close();mobile_check(browser);browser.close();assert not errors and not foreign,(errors,foreign);print('Visible production model and both views:',render,flush=True)
    else:
        pg.evaluate("""() => {window.qaFrame=[];let t=0;const f=n=>{if(t)qaFrame.push(n-t);t=n;if(document.querySelector('#arcade').dataset.phase==='run')requestAnimationFrame(f)};requestAnimationFrame(f)}""")
        acts=set();capture=False;steps=1
        while pg.locator('#arcade').get_attribute('data-phase')=='run':
            state=pg.evaluate("""()=>{const d=document.querySelector('#arcade').dataset;return [d.lane,document.querySelector('#lane-name').textContent,document.querySelector('#act').textContent]}""")
            lane,word,act=state;acts.add(act);target={'Left':-1,'Centre':0,'Right':1}.get(word)
            if target is not None and target!=int(lane):pg.keyboard.press('ArrowRight' if target>int(lane) else 'ArrowLeft');steps+=1
            if not capture and act=='Ridgeline':shot(pg,'02b-ridgeline.png');capture=True
            assert time.monotonic()-start<70,'desktop round did not finish';pg.wait_for_timeout(70)
        wall=round(time.monotonic()-start,2);assert 59<=wall<65,wall
        frame=pg.evaluate('qaFrame');frame.sort();score=number(pg,'#final-score');assert score>=240
        assert acts=={'Approach','Ridgeline','Summit sprint'} and pg.locator('#time').text_content()=='0.0';assert len(pg.locator('#splits b').all())==3
        assert sum(number(pg,f'#splits div:nth-child({i}) b') for i in (1,2,3))==score
        first=local(pg,ECHO);assert first;rec=json.loads(first);assert set(rec)=={'v','day','seed','moves'} and rec['moves'];layout(pg);shot(pg,'03-flight-log.png')
        pg.locator('#pilot').fill('QA PILOT');pg.get_by_role('button',name='Save score').click();assert 'Saved' in pg.locator('#save-status').inner_text()
        marks['debrief']=round(time.monotonic()-pilot_origin,2)
        if args.film:pg.wait_for_timeout(3800)
        board.wait_for_function("document.querySelector('#ranks .pilot')?.textContent==='QA PILOT'");assert number(board,'#ranks .points')==score
        board.reload();assert board.locator('#ranks .pilot').inner_text()=='QA PILOT';assert number(board,'#ranks .points')==score
        shot(board,'04-board.png');pg.bring_to_front();pg.locator('#again').click();second=time.monotonic()
        marks['duel']=round(second-pilot_origin,2);marks['board_duel']=round(second-board_origin,2)
        assert [number(pg,'#score'),pg.locator('#arcade').get_attribute('data-lane'),pg.locator('#arcade').get_attribute('data-gates'),pg.locator('#pilot').input_value()]==[0,'0','0','']
        assert float(pg.locator('#time').inner_text())>58.8 and pg.locator('#echo-gap').inner_text()=='Level with echo';assert int(pg.locator('#arcade').get_attribute('data-seed'))==rec['seed']
        pg.wait_for_function("document.querySelector('#track').dataset.ghost==='true' && document.querySelector('#arcade').dataset.echoLane==='1'",timeout=6500)
        pg.wait_for_function("Number(document.querySelector('#arcade').dataset.echoScore)>=240",timeout=4500);assert number(pg,'#score')==0
        shot(pg,'07-echo-duel.png');shot(board,'08-live-duel-board.png');pg.wait_for_selector('#result',timeout=66500)
        wall2=round(time.monotonic()-second,2);assert 59<=wall2<65 and number(pg,'#final-score')==0,(wall2,pg.locator('#final-score').inner_text())
        replay=int(pg.locator('#arcade').get_attribute('data-echo-score'));assert replay==score;assert local(pg,ECHO)==first and not pg.locator('#score-form').is_visible()
        assert json.loads(local(pg,LEGACY))[0]['score']==2325
        ready(pg);assert 'echo is waiting' in pg.locator('#lobby-echo').inner_text();pg.locator('#start').click();pg.wait_for_function("document.querySelector('#track').dataset.ghost==='true'");ctx.close()
        if args.film:
            marks.update(pilot_file=str(pg.video.path()),board_file=str(board.video.path()));(out/'raw'/'marks.json').write_text(json.dumps(marks,indent=2),encoding='utf8')
        mobile_check(browser)
        denied=browser.new_context(viewport={'width':1024,'height':720});denied.route('**/*',route);denied.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('Storage unavailable in this test')}})")
        private=denied.new_page();watch(private,'storage denied');private.clock.install();ready(private);private.locator('#start').click();private.clock.fast_forward(1850);private.wait_for_function("document.querySelector('#arcade').dataset.cargo==='true'");private.keyboard.press('ArrowRight');private.clock.fast_forward(1550);private.wait_for_function("document.querySelector('#arcade').dataset.gates==='1'");private.clock.fast_forward(61000);private.wait_for_selector('#result');private.get_by_role('button',name='Save score').click();assert 'unavailable' in private.locator('#save-status').inner_text();private.locator('#again').click();private.wait_for_function("document.querySelector('#track').dataset.ghost==='true'");denied.close()
        browser.close();assert not errors and not foreign,(errors,foreign);assert any(p.endswith('/models/kestrel.glb') for p in seen) and any(p.endswith('/whitepass/alpine-light.jpg') for p in seen)
        report={'build':'Whitepass','browser':('Native Chromium GPU' if args.native else 'Chromium SwiftShader')+', isolated contexts','active_wall_seconds':wall,'idle_duel_wall_seconds':wall2,'active_points':score,'recorded_moves':len(rec['moves']),'echo_final_points':replay,'idle_duel_points':0,'all_three_sectors':True,'split_sum_matches':True,'second_monitor_live_and_saved':True,'next_pilot_reset':True,'leaderboard_and_echo_survive_reload':True,'legacy_data_preserved':True,'storage_denied_in_memory_duel':True,'touch_and_rotation_emulated':True,'production_run_render':render,'qa_frame_median_ms':round(frame[len(frame)//2],1) if frame else None,'remote_requests':len(foreign),'browser_errors':len(errors)}
        (out/'report.json').write_text(json.dumps(report,indent=2),encoding='utf8');print(json.dumps(report),flush=True)
