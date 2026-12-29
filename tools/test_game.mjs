import puppeteer from 'puppeteer';
import fs from 'fs';

const URL = process.env.URL || 'http://localhost:4173/';
const OUT = 'tools/shots';
fs.mkdirSync(OUT, { recursive: true });

const errors = [];
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--enable-unsafe-swiftshader', '--window-size=1280,720'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('[console] ' + m.text());
});
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));

await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForSelector('#menu', { visible: true, timeout: 60000 });
await new Promise((r) => setTimeout(r, 4000));
await page.screenshot({ path: `${OUT}/01_menu.png` });
console.log('menu captured');

await page.click('#start-btn');
await new Promise((r) => setTimeout(r, 3500));
await page.screenshot({ path: `${OUT}/02_gameplay.png` });
console.log('gameplay captured');

for (let i = 0; i < 14; i++) {
  await page.mouse.move(400 + Math.sin(i * 1.1) * 320, 300 + Math.cos(i * 0.9) * 180, { steps: 4 });
  await new Promise((r) => setTimeout(r, 90));
}
await new Promise((r) => setTimeout(r, 800));
await page.screenshot({ path: `${OUT}/03_swing.png` });
console.log('swing captured');

await page.keyboard.down('KeyW');
await new Promise((r) => setTimeout(r, 1600));
await page.keyboard.up('KeyW');
for (let i = 0; i < 20; i++) {
  await page.mouse.move(640 + Math.sin(i * 0.8) * 380, 360 + Math.cos(i * 1.3) * 200, { steps: 3 });
  await new Promise((r) => setTimeout(r, 70));
}
await new Promise((r) => setTimeout(r, 1200));
await page.screenshot({ path: `${OUT}/04_fight.png` });
console.log('fight captured');

const fps = await page.$eval('#fps', (el) => el.textContent).catch(() => '?');
const hud = await page.evaluate(() => ({
  hpPlayer: document.getElementById('hp-player')?.style.width,
  hpEnemy: document.getElementById('hp-enemy')?.style.width,
  state: document.getElementById('end')?.style.display,
}));
console.log('FPS:', fps, 'HUD:', JSON.stringify(hud));
console.log('ERRORS:', errors.length ? '\n' + errors.slice(0, 12).join('\n') : 'none');
await browser.close();
