// Debug: what state does the game reach? console + pageerror capture.
import puppeteer from 'puppeteer';
import chromium from '@sparticuz/chromium';

const URL = process.env.URL || 'http://127.0.0.1:5173/';
const exe = await chromium.executablePath();
const browser = await puppeteer.launch({
  executablePath: exe,
  headless: 'shell',
  args: [...chromium.args, '--enable-unsafe-swiftshader', '--window-size=960,600'],
});
const page = await browser.newPage();
await page.setViewport({ width: 960, height: 600 });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text().slice(0, 220)}`));
page.on('pageerror', (e) => logs.push('[PAGEERROR] ' + e.message.slice(0, 300)));
page.on('requestfailed', (r) => logs.push('[REQFAIL] ' + r.url().slice(-70) + ' ' + (r.failure()?.errorText ?? '')));

await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
for (let i = 0; i < 7; i++) {
  await new Promise((r) => setTimeout(r, 5000));
  const state = await page.evaluate(() => {
    const vis = (id) => {
      const el = document.getElementById(id);
      return el ? (getComputedStyle(el).display !== 'none' && el.offsetParent !== null ? 'VISIBLE' : 'hidden') : 'no-el';
    };
    return {
      loading: vis('loading'), menu: vis('menu'), hud: vis('hud'),
      loadText: document.getElementById('load-text')?.textContent ?? '',
      canvas: !!document.querySelector('#app canvas'),
    };
  });
  console.log(JSON.stringify(state));
}
console.log('---- console/page log ----');
for (const l of logs) console.log(l);
await browser.close();
