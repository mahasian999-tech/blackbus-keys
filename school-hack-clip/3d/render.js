// node render.js out.mp4            -> full 60 s
// node render.js still.png t1,t2,.. -> stills (seconds) for preview
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { spawn, execFileSync } = require('child_process');

const ROOT = __dirname, FPS = 30, TOTAL = 60 * FPS, WORKERS = 4;
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const server = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
});

async function open(browser) {
  const page = await browser.newPage({ viewport: { width: 720, height: 1280 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('PAGEERR', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('CONSOLE', m.text()));
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction('window.ready === true', null, { timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  return page;
}
let PORT;
(async () => {
  await new Promise((r) => server.listen(0, r)); PORT = server.address().port;
  const out = process.argv[2];
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  if (process.argv[3]) {
    const page = await open(browser);
    for (const s of process.argv[3].split(',')) {
      await page.evaluate((n) => window.frame(n), Math.round(parseFloat(s) * FPS));
      await page.screenshot({ path: out.replace('.png', `_${s}.png`) });
    }
    await browser.close(); server.close(); return;
  }
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'seg-'));
  const per = Math.ceil(TOTAL / WORKERS);
  await Promise.all([...Array(WORKERS)].map(async (_, w) => {
    const a = w * per, b = Math.min(TOTAL, a + per);
    const page = await open(browser);
    const seg = path.join(tmp, `s${w}.mp4`);
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', seg], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let n = a; n < b; n++) {
      await page.evaluate((k) => window.frame(k), n);
      const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (n % 100 === 0) console.log('worker', w, n);
    }
    ff.stdin.end(); await new Promise((r) => ff.on('close', r));
  }));
  fs.writeFileSync(path.join(tmp, 'list.txt'), [...Array(WORKERS)].map((_, w) => `file 's${w}.mp4'`).join('\n'));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), '-c', 'copy', out]);
  await browser.close(); server.close();
})();
