import fs from 'fs';
import path from 'path';

const src = 'assets_b64';
const dst = 'public/game';
fs.mkdirSync(dst, { recursive: true });
for (const f of fs.readdirSync(src)) {
  if (!f.endsWith('.b64')) continue;
  const name = f.replace(/\.b64$/, '');
  const data = Buffer.from(fs.readFileSync(path.join(src, f), 'utf8'), 'base64');
  fs.writeFileSync(path.join(dst, name), data);
  console.log(`decoded ${name} (${(data.length / 1e6).toFixed(2)} MB)`);
}
console.log('Assets ready in public/game/');
