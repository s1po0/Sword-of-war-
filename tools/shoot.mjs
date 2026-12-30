// Screenshots of the game: menu, night Delal gameplay, swing, boss banner area.
import puppeteer from 'puppeteer';
import chromium from '@sparticuz/chromium';
import fs from 'fs';

const URL = process.env.URL || 'http://127.0.0.1:5173/';
const OUT = 'tools/shots';
fs.mkdirSync(OUT, { recursive: true });

const exe = await chromium.executablePath();
console.log('chromium at', exe);
const browser = await puppeteer.launch({
  executablePath: exe,
  headless: 'shell',
  args: [...chromium.args, '--enable-unsafe-swiftshader', '--window-size=720,405'],
});
const page = await browser.newPage();
await page.setViewport({ width: 720, height: 405 });
const errors = [];
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message.slice(0, 160)));

await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForSelector('#menu', { visible: true, timeout: 90000 });
await new Promise((r) => setTimeout(r, 5000));
await page.screenshot({ timeout: 120000, path: `${OUT}/01_menu.png` });
console.log('01 menu');

// pick Delal bridge (night map) — click the card whose title matches
const clicked = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('.castle-card')];
  const el = cards.find((c) => c.textContent.includes('دەلال'));
  if (el) { el.click(); return 'selected: ' + el.className; }
  return 'NOT FOUND';
});
console.log('zakho card clicked:', clicked);
await new Promise((r) => setTimeout(r, 800));

await page.click('#start-btn');
console.log('start clicked — loading models + castle…');
// night fade takes ~1.5s; loading big castle skip (zakho is procedural, fast)
await new Promise((r) => setTimeout(r, 12000));
await page.screenshot({ timeout: 120000, path: `${OUT}/02_night_delal.png` });
console.log('02 night delal');

// walk forward + swing the sword a few times
await page.keyboard.down('KeyW');
await new Promise((r) => setTimeout(r, 1500));
await page.keyboard.up('KeyW');
for (let i = 0; i < 16; i++) {
  await page.mouse.move(640 + Math.sin(i * 0.9) * 380, 360 + Math.cos(i * 1.2) * 200, { steps: 4 });
  await new Promise((r) => setTimeout(r, 80));
}
await new Promise((r) => setTimeout(r, 700));
await page.screenshot({ timeout: 120000, path: `${OUT}/03_fight_rain.png` });
console.log('03 fight with rain');

// hold a bit for the HUD + minimap clarity, then a wider pause shot
await page.keyboard.down('KeyA');
await new Promise((r) => setTimeout(r, 600));
await page.keyboard.up('KeyA');
await new Promise((r) => setTimeout(r, 900));
await page.screenshot({ timeout: 120000, path: `${OUT}/04_hud.png` });
console.log('04 hud + minimap');

console.log('errors:', errors.length ? errors.slice(0, 6) : 'none');
await browser.close();
