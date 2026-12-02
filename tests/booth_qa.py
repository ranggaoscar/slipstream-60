"""Historical Chromium QA for baseline a97159e. Current operator entry: whitepass_qa.py."""
import json
import os
from pathlib import Path
import time
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
if (root / 'src' / 'whitepass-scene.js').is_file():
    # Keep the original report and screenshots intact on a Whitepass checkout.
    import runpy
    runpy.run_path(str(root / 'tests' / 'whitepass_qa.py'), run_name='__main__')
    raise SystemExit(0)
evidence = root / 'qa-output'
evidence.mkdir(exist_ok=True)
url = os.environ.get('BOOTH_URL', 'http://127.0.0.1:4191/')
chrome = os.environ.get('BOOTH_CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe')
errors = []
requests = []


def watch(page, label):
    page.on('pageerror', lambda error: errors.append((label, str(error))))
    page.on('console', lambda msg: errors.append((label, msg.text)) if msg.type == 'error' else None)
    page.on('request', lambda req: requests.append(req.url) if not req.url.startswith((url, 'data:', 'blob:')) else None)
    page.on('requestfailed', lambda req: errors.append((label, req.url, req.failure)))
    page.on('response', lambda res: errors.append((label, res.url, res.status)) if res.status >= 400 else None)


def ready(page):
    page.goto(url, wait_until='load')
    page.wait_for_selector('#track[data-ready="true"]', state='attached', timeout=15000)
    assert page.evaluate("document.querySelector('canvas').getContext('webgl2').getError()") == 0
    page.evaluate('document.fonts.ready')
    assert page.evaluate('''document.fonts.check('800 72px "Barlow Condensed"') && document.fonts.check('400 16px "Space Grotesk Variable"')''')


def no_overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path=chrome if Path(chrome).is_file() else None,
        args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
    desktop = browser.new_context(viewport={'width':1440,'height':900}, reduced_motion='reduce')
    desktop.route('**/*', lambda route: route.continue_() if route.request.url.startswith(url) else route.abort())
    page = desktop.new_page()
    board = desktop.new_page()
    watch(page, 'desktop'); watch(board, 'board')
    board.goto(url+'?view=board')
    assert board.locator('#ranks').inner_text() == 'No scores yet. Claim the first run.'
    page.bring_to_front(); ready(page); no_overflow(page)
    page.screenshot(path=str(evidence/'01-lobby.png'))
    assert page.locator('#sound').get_attribute('aria-pressed') == 'false'
    page.locator('#sound').click(); assert page.locator('#sound').get_attribute('aria-pressed') == 'true'
    page.locator('#sound').click(); assert page.locator('#sound').get_attribute('aria-pressed') == 'false'
    page.locator('#start').click()
    started = time.monotonic()
    page.wait_for_function("Number(document.querySelector('#time').innerText)<58.4")
    assert page.locator('#arcade').get_attribute('data-gates') == '1'
    page.keyboard.press('ArrowRight')
    assert page.locator('#arcade').get_attribute('data-lane') == '1'
    page.wait_for_function("Number(document.querySelector('#time').innerText)<57.5")
    assert int(page.locator('#score').inner_text()) >= 200
    page.screenshot(path=str(evidence/'02-run.png'))
    page.wait_for_selector('#result', timeout=75000)
    wall = time.monotonic() - started
    assert 59 <= wall < 64, wall
    assert page.locator('#time').text_content() == '0.0'
    points = page.locator('#final-score').inner_text()
    assert int(points.replace(',','')) > 0
    page.screenshot(path=str(evidence/'03-result.png'))
    page.locator('#pilot').fill('QA PILOT')
    page.get_by_role('button',name='Save score').click()
    assert 'Saved' in page.locator('#save-status').inner_text()
    board.wait_for_function("document.querySelector('#ranks .pilot')?.textContent === 'QA PILOT'")
    assert board.locator('#ranks .points').inner_text() == points
    board.reload(); assert board.locator('#ranks .pilot').inner_text() == 'QA PILOT'
    board.screenshot(path=str(evidence/'04-leaderboard.png'))
    page.bring_to_front()
    page.locator('#again').click()
    assert page.locator('#score').inner_text() == '0'
    assert page.locator('#arcade').get_attribute('data-lane') == '0'
    assert page.locator('#arcade').get_attribute('data-gates') == '0'
    assert page.locator('#pilot').input_value() == ''
    assert float(page.locator('#time').inner_text()) > 59
    render = {k: page.locator('#track').get_attribute('data-'+k) for k in ('calls','triangles')}
    desktop.close()
    mobile = browser.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True, device_scale_factor=1, reduced_motion='reduce')
    mobile.route('**/*', lambda route: route.continue_() if route.request.url.startswith(url) else route.abort())
    phone = mobile.new_page(); watch(phone,'mobile'); ready(phone); no_overflow(phone)
    phone.screenshot(path=str(evidence/'05-mobile.png'))
    phone.locator('#start').tap()
    left = phone.get_by_role('button',name='Steer left'); left.tap()
    assert phone.locator('#arcade').get_attribute('data-lane') == '-1'
    time_before = float(phone.locator('#time').inner_text())
    phone.set_viewport_size({'width':844,'height':390}); no_overflow(phone)
    right = phone.get_by_role('button',name='Steer right'); right.tap()
    assert phone.locator('#arcade').get_attribute('data-lane') == '0'
    assert float(phone.locator('#time').inner_text()) <= time_before
    assert right.bounding_box()['height'] >= 44
    phone.set_viewport_size({'width':390,'height':844}); no_overflow(phone)
    phone.screenshot(path=str(evidence/'06-mobile-run.png'))
    mobile.close(); browser.close()
    assert not errors, errors
    assert not requests, requests
    report = {'wall_clock_seconds':round(wall,2),'result_points':points,'render_snapshot':render,
              'live_board_and_reload':True,'next_pilot_reset':True,'touch_portrait_and_rotation':True,
              'remote_requests':len(requests),'browser_errors':len(errors)}
    (evidence/'report.json').write_text(json.dumps(report, indent=2),encoding='utf-8')
    print(json.dumps(report))
