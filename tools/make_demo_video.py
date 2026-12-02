"""Cut the public demo video from a real `tests/whitepass_qa.py --native --film` recording.

Usage: python tools/make_demo_video.py [--ide path/to/ide-clip.mp4] [--ide-caption "..."]
Needs ffmpeg on PATH. Reads qa-output/whitepass/raw/marks.json, writes qa-output/video/.
Nothing here is staged: every gameplay shot is the recorded pilot/board page at its real timestamps.
"""
import argparse, json, shutil, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / 'qa-output/whitepass/raw'
OUT = ROOT / 'qa-output/video'
W, H, GW, GH, BAND = 1920, 1080, 1664, 936, '0x0d1a24'
FONT_B, FONT_R = 'C:/Windows/Fonts/segoeuib.ttf', 'C:/Windows/Fonts/segoeui.ttf'

ap = argparse.ArgumentParser()
ap.add_argument('--ide', help='optional real JetBrains screen recording to insert before the end card')
ap.add_argument('--ide-caption', default='Built and debugged in WebStorm with Junie.')
ap.add_argument('--ide-cuts', help='"start-end=caption|..." cuts from the IDE recording')
args = ap.parse_args()

marks = json.loads((RAW / 'marks.json').read_text())
pilot, board = Path(marks['pilot_file']).name, Path(marks['board_file']).name
board_lag = marks['duel'] - marks['board_duel']  # board page opened this much after the pilot page

OUT.mkdir(parents=True, exist_ok=True)
work = OUT / 'work'
shutil.rmtree(work, ignore_errors=True); work.mkdir()
for src, name in ((FONT_B, 'b.ttf'), (FONT_R, 'r.ttf')):
    shutil.copy(src, work / name)
shutil.copy(RAW / pilot, work / 'pilot.webm'); shutil.copy(RAW / board, work / 'board.webm')


def text(idx, s):
    p = work / f't{idx}.txt'; p.write_text(s, encoding='utf-8'); return p.name


n = 0
def draw(s, size, y, font='b.ttf', color='0xe7edf7'):
    global n; n += 1
    return f"drawtext=fontfile={font}:textfile={text(n, s)}:fontsize={size}:fontcolor={color}:x=(w-text_w)/2:y={y}"


def ff(*a):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], cwd=work, check=True)


ENC = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', '30', '-an']
clips = []


def card(lines, dur):
    name = f'c{len(clips)}.mp4'
    f = ','.join(draw(*l) for l in lines) + f",fade=in:0:12,fade=out:st={dur - 0.4}:d=0.4"
    ff('-f', 'lavfi', '-i', f'color=c=0x122640:s={W}x{H}:d={dur}:r=30', '-vf', f, *ENC, name)
    clips.append(name)


def shot(start, end, caption, src='pilot.webm'):
    name = f'c{len(clips)}.mp4'
    f = ("crop='min(iw,ih*16/9)':'min(ih,iw*9/16)'," if src == 'ide.mp4' else '') + (f"scale={GW}:{GH}:flags=lanczos,pad={W}:{H}:(ow-iw)/2:14:color={BAND},"
         + draw(caption, 40, H - 98) + ",fade=in:0:6")
    ff('-ss', str(start), '-to', str(end), '-i', src, '-vf', f, *ENC, name)
    clips.append(name)


def duel(start, end, caption):
    name = f'c{len(clips)}.mp4'
    half = (W - 48) // 2; hh = half * 9 // 16
    f = (f"[0]scale={half}:{hh}[a];[1]scale={half}:{hh}[b];[a][b]hstack=2:shortest=1,"
         f"pad={W}:{H}:(ow-iw)/2:170:color={BAND},"
         + draw('PILOT SCREEN', 30, 120, color='0xdafa67').replace('x=(w-text_w)/2', f'x=16+({half}-text_w)/2') + ','
         + draw('SECOND MONITOR  ·  LIVE TIMING', 30, 120, color='0xdafa67').replace('x=(w-text_w)/2', f'x={half + 32}+({half}-text_w)/2') + ','
         + draw(caption, 40, H - 210) + ",fade=in:0:6")
    ff('-ss', str(start), '-to', str(end), '-i', 'pilot.webm',
       '-ss', str(start - board_lag), '-to', str(end - board_lag), '-i', 'board.webm',
       '-filter_complex', f, *ENC, name)
    clips.append(name)


fl, db, du = marks['flight'], marks['debrief'], marks['duel']
card([('SLIPSTREAM 60', 150, 330), ('WHITEPASS RELAY', 54, 500, 'b.ttf', '0xdafa67'),
      ('A 60-second booth arcade flyer that leaves a rival for the next person in line', 38, 620, 'r.ttf'),
      ('Cloud9 × JetBrains Hackathon  ·  Event Mini Game', 34, 700, 'r.ttf', '0x9fb4d3')], 5.5)
shot(marks['lobby'] + 0.2, fl, 'One button to start. Arrow keys, A / D, or touch.')
shot(fl, fl + 14, 'Catch the blue ring, cross ONE lane, deliver through the lime frame.')
shot(fl + 20, fl + 32, 'A clean single crossing earns a bonus. Streaks multiply up to 5×. Barriers cost points.')
shot(fl + 44, db, 'Three sectors, each faster. Everyone at the booth flies the same daily route.')
shot(db + 0.1, du + 0.4, 'Sector splits, optional nickname, one tap for the next pilot.')
duel(du + 0.5, du + 18.5, 'The echo replays the previous flight’s real inputs. Live timing runs offline on the same PC.')
shot(du + 37, du + 47, 'No passive points: an idle run scores 0 and never replaces the echo.')
if args.ide:
    shutil.copy(args.ide, work / 'ide.mp4')
    if args.ide_cuts:  # "start-end=caption|start-end=caption", seconds into the real IDE recording
        for cut in args.ide_cuts.split('|'):
            span, caption = cut.split('=', 1); a, b = span.split('-')
            shot(float(a), float(b), caption, 'ide.mp4')
    else:
        shot(0, float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of',
                                                'csv=p=0', 'ide.mp4'], cwd=work)), args.ide_caption, 'ide.mp4')
card([('PLAY IT IN THE BROWSER', 40, 300, 'b.ttf', '0xdafa67'), ('ranggaoscar.github.io/slipstream-60', 64, 360),
      ('OPEN SOURCE  ·  MIT', 40, 520, 'b.ttf', '0xdafa67'), ('github.com/ranggaoscar/slipstream-60', 64, 580),
      ('Three.js  ·  original Blender aircraft  ·  no accounts, no network at runtime', 34, 760, 'r.ttf', '0x9fb4d3')], 7)

(work / 'list.txt').write_text(''.join(f"file '{c}'\n" for c in clips))
ff('-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c', 'copy', '-movflags', '+faststart', '../slipstream60-demo.mp4')
dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0',
                                     str(OUT / 'slipstream60-demo.mp4')]))
print(f'{OUT / "slipstream60-demo.mp4"}  {dur:.1f} s')
sys.exit(0 if dur < 180 else 1)
