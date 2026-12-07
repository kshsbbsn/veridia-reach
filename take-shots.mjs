// Take the game's screenshots with headless Chrome, per shots.json.
// Usage: node take-shots.mjs [port]  (serves game/ on that port if not already up)
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';

const shots = JSON.parse(readFileSync(new URL('./shots.json', import.meta.url), 'utf8'));
const port = process.argv[2] ?? '8123';
const chrome = '/usr/bin/google-chrome'; // /opt/meta-chromium/chrome refuses to start here (Hatch WebGL domain policy); system Google Chrome renders fine.

for (const shot of shots) {
  const url = `http://localhost:${port}/index.html${shot.query}`;
  const out = `screenshots/${shot.name}`;
  console.log(`shot ${shot.name} <- ${url}`);
  execFileSync(chrome, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    '--force-device-scale-factor=1', '--window-size=1280,720',
    '--virtual-time-budget=30000', `--screenshot=${out}`, url,
  ], { stdio: 'inherit', timeout: 180000 });
  const size = statSync(out).size;
  console.log(`  ${out}: ${size} bytes`);
}
console.log('done');
