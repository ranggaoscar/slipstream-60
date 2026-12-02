import { createServer } from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
const root = fileURLToPath(new URL('../dist/', import.meta.url));
const resolvedRoot = resolve(root);
const types = { '.css':'text/css', '.js':'text/javascript', '.html':'text/html', '.glb':'model/gltf-binary', '.jpg':'image/jpeg', '.woff':'font/woff', '.woff2':'font/woff2' };
const port = Number(process.env.PORT || 4191);
if (!existsSync(resolve(root,'index.html'))) {
  console.error('No production build found. Run npm ci and npm run build first.');
  process.exit(1);
}
const server = createServer(async (req, res) => {
  try {
    if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405,{Allow:'GET, HEAD'}).end(); return; }
    let name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\/+/, '');
    name ||= 'index.html';
    const file = resolve(root, name);
    if (!file.startsWith(resolvedRoot + sep)) { res.writeHead(404).end('Not found'); return; }
    const info = await stat(file);
    if (!info.isFile()) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Content-Length': info.size, 'X-Content-Type-Options':'nosniff', 'Cache-Control': 'no-cache' });
    if (req.method === 'HEAD') res.end(); else createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch { if (!res.headersSent) res.writeHead(404); res.end('Not found'); }
});
function openIfRequested(url){
  if (process.argv.includes('--open') && process.platform==='win32') {
    const browser = spawn('cmd.exe',['/d','/c','start','',url],{stdio:'ignore',windowsHide:true});
    browser.on('error',() => {});
  }
}
server.on('error', async err => {
  if(err.code==='EADDRINUSE'){
    const url=`http://127.0.0.1:${port}/`;
    try{
      const local=await readFile(resolve(root,'index.html'));
      const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(1500)});
      if(res.ok && Number(res.headers.get('content-length'))===local.length && local.equals(Buffer.from(await res.arrayBuffer()))){
        console.log(`This arcade is already running. Play: ${url}`);openIfRequested(url);return;
      }
    }catch{ /* Do not open a different application on the same port. */ }
  }
  console.error(`Cannot start booth server: ${err.message}`);process.exitCode=1;
});
server.listen(port,'127.0.0.1',() => {
  const url = `http://127.0.0.1:${server.address().port}/`;
  console.log(`Play: ${url}\nLeaderboard: ${url}?view=board\nCtrl+C to stop.`);openIfRequested(url);
});
