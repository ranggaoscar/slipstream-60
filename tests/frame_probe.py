"""Sample real Chromium animation frames without forcing a software GPU. Separate from correctness QA."""
import argparse,json,os,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--software',action='store_true');p.add_argument('--lite',action='store_true');p.add_argument('--width',type=int,default=1920);p.add_argument('--height',type=int,default=1080);arg=p.parse_args()
root=Path(__file__).resolve().parents[1];out=root/'qa-output'/'whitepass';out.mkdir(exist_ok=True,parents=True)
url=os.environ.get('BOOTH_URL','http://127.0.0.1:4191/').rstrip('/')+'/';chrome=os.environ.get('BOOTH_CHROME',r'C:\Program Files\Google\Chrome\Application\chrome.exe')
with sync_playwright() as pw:
    opts=['--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']; opts+=(['--use-angle=swiftshader','--enable-unsafe-swiftshader'] if arg.software else ['--enable-gpu','--use-angle=d3d11'] if os.name=='nt' else ['--enable-gpu'])
    browser=pw.chromium.launch(headless=True,executable_path=chrome if Path(chrome).is_file() else None,args=opts)
    pg=browser.new_page(viewport={'width':arg.width,'height':arg.height});pg.goto(url+('?quality=lite' if arg.lite else ''));pg.wait_for_selector('#track[data-ready="true"]',state='attached',timeout=40000)
    gpu=pg.evaluate("""()=>{const gl=document.querySelector('canvas').getContext('webgl2');const ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}""")
    pg.locator('#start').click();pg.wait_for_timeout(8500)
    sample=pg.evaluate("""()=>new Promise(resolve=>{let first,last;const out=[];const f=now=>{if(first==null)first=now;if(last!=null)out.push(now-last);last=now;if(now-first<8500)requestAnimationFrame(f);else resolve(out);};requestAnimationFrame(f)})""");sample=sorted(sample)
    report={'renderer':gpu,'viewport':[arg.width,arg.height],'frames':len(sample),'median_ms':round(statistics.median(sample),2),'p95_ms':round(sample[int(.95*(len(sample)-1))],2),'sample_seconds':round(sum(sample)/1000,2),'observed_fps':round(len(sample)*1000/sum(sample),1),'scale':pg.locator('#track').get_attribute('data-scale'),'profile':pg.locator('#track').get_attribute('data-quality')};browser.close()
    (out/('frames-'+('software' if arg.software else 'native')+('-lite' if arg.lite else '')+'.json')).write_text(json.dumps(report,indent=2),encoding='utf8');print(json.dumps(report))
