// Screenshot runner: serves game/ locally, renders each ?shot= scene
// in headless Chromium at 1280x720 and writes the JPEGs listed in
// shots.json into screenshots/. Real renders of the game's own code
// in its deterministic staged states; nothing edited afterwards.
//
// Usage: node shots.mjs   (playwright resolved from the makefun folder)

import { createReadStream, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const gameRoot = resolve(join(here, 'game'));
const shotsDir = join(here, 'screenshots');
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  let pathname = decodeURIComponent(url.pathname);
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = resolve(join(gameRoot, normalize(pathname)));
  if (file !== gameRoot && !file.startsWith(gameRoot + sep)) {
    response.writeHead(403).end('forbidden');
    return;
  }
  try {
    const stats = statSync(file);
    if (!stats.isFile()) throw new Error('not a file');
    response.writeHead(200, {
      'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'content-length': stats.size,
      'cache-control': 'no-store',
    });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end('not found');
  }
});

await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const { port } = server.address();

const require = createRequire(import.meta.url);
const { chromium } = require('../../node_modules/playwright');
const browser = await chromium.launch();
try {
  mkdirSync(shotsDir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (message) => {
    if (message.type() === 'error') console.error('page error:', message.text());
  });
  page.on('pageerror', (error) => console.error('page error:', error.message));
  for (const shot of shots) {
    await page.goto(`http://127.0.0.1:${port}/${shot.query}`, { waitUntil: 'load' });
    await page.waitForTimeout(650);
    const path = join(shotsDir, shot.name);
    await page.screenshot({ path, type: 'jpeg', quality: 84 });
    console.log(shot.name, statSync(path).size, 'bytes');
  }
} finally {
  await browser.close();
  server.close();
}
