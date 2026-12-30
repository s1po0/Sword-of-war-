// Real tools used by runtime agents. Every function touches the actual repo.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export function walk(root, opts = {}) {
  const out = [];
  const skip = new Set(opts.skip ?? ['node_modules', 'dist', '.git', '.claude', 'tools']);
  const exts = opts.exts ?? ['.js', '.mjs', '.css', '.html'];
  if (!fs.existsSync(root)) return out;
  (function rec(dir) {
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (e.name.startsWith('.')) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!skip.has(e.name)) rec(p); continue; }
      if (exts.length && !exts.some(x => e.name.endsWith(x))) continue;
      let size = 0; try { size = fs.statSync(p).size; } catch {}
      out.push({ path: p, size });
    }
  })(root);
  return out;
}

export function grepRepo(repoRoot, pattern, opts = {}) {
  const rx = pattern instanceof RegExp ? pattern : new RegExp(pattern, opts.flags ?? '');
  const files = walk(repoRoot, { exts: opts.exts ?? ['.js', '.html'] })
    .filter(f => !f.path.includes(`${path.sep}agents${path.sep}`));
  const hits = [];
  for (const f of files) {
    let lines = [];
    try { lines = fs.readFileSync(f.path, 'utf8').split('\n'); } catch { continue; }
    for (let i = 0; i < lines.length; i++) {
      if (rx.test(lines[i])) {
        hits.push({ file: path.relative(repoRoot, f.path), line: i + 1, text: lines[i].trim().slice(0, 140) });
        if (hits.length >= (opts.cap ?? 120)) return hits;
      }
    }
  }
  return hits;
}

const readRel = (repoRoot, rel) => { try { return fs.readFileSync(path.join(repoRoot, rel), 'utf8'); } catch { return ''; } };
const lineCount = s => s ? s.split('\n').length : 0;
export const section = (title, lines) => ({ title, lines });

// ── bespoke deep scans (used by the 9 specialist runtime agents) ──────────
export function syntaxCheck(repoRoot) {
  const files = walk(path.join(repoRoot, 'src'), { exts: ['.js'] });
  const failures = [];
  for (const f of files) {
    let src = '';
    try { src = fs.readFileSync(f.path, 'utf8'); } catch { continue; }
    const r = spawnSync(process.execPath, ['--input-type=module', '--check', '-'], { input: src, encoding: 'utf8' });
    if (r.status !== 0) failures.push({ file: path.relative(repoRoot, f.path), error: (r.stderr || 'unknown').split('\n').slice(0, 6).join('\n') });
  }
  return { checked: files.length, failures };
}

export function scanPerf(repoRoot) {
  const loopFiles = [...new Set(grepRepo(repoRoot, /setAnimationLoop|requestAnimationFrame/).map(h => h.file))];
  const allocHits = grepRepo(repoRoot, /new THREE\.(Vector3|Vector2|Quaternion|Euler|Color|Matrix4|Raycaster)\b/);
  const perFile = {};
  for (const h of allocHits) perFile[h.file] = (perFile[h.file] ?? 0) + 1;
  const allocRank = Object.entries(perFile).sort((a, b) => b[1] - a[1]);
  const disposables = grepRepo(repoRoot, /\.dispose\(\)/).length;
  const addHits = grepRepo(repoRoot, /\.add\(/);
  return { loopFiles, allocHits, allocRank, disposables, addCount: addHits.length };
}

export function scanI18n(repoRoot) {
  const arabicScript = /[\u0600-\u06FF\u0750-\u077F]/;
  const files = walk(path.join(repoRoot, 'src'), { exts: ['.js'] });
  const result = [];
  for (const f of files) {
    let lines = [];
    try { lines = fs.readFileSync(f.path, 'utf8').split('\n'); } catch { continue; }
    const hits = [];
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (arabicScript.test(l) && /['"`]/.test(l) && !/^\s*(\/\/|\*)/.test(l)) {
        hits.push({ line: i + 1, text: l.trim().slice(0, 120) });
      }
    }
    if (hits.length) result.push({ file: path.relative(repoRoot, f.path), count: hits.length, samples: hits.slice(0, 5) });
  }
  return result.sort((a, b) => b.count - a.count);
}

export function scanA11y(repoRoot) {
  const findings = [];
  const htmlPath = path.join(repoRoot, 'index.html');
  let html = '';
  try { html = fs.readFileSync(htmlPath, 'utf8'); } catch { return [{ severity: 'high', title: 'index.html unreadable' }]; }
  const lang = html.match(/<html[^>]*\slang=["']([^"']+)["']/i);
  if (!lang) findings.push({ severity: 'high', title: 'Missing lang attribute on <html>' });
  else findings.push({ severity: 'info', title: `lang="${lang[1]}" declared` });
  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)];
  const noAlt = imgs.filter(m => !/\balt=/.test(m[0]));
  if (noAlt.length) findings.push({ severity: 'medium', title: `${noAlt.length} <img> without alt` });
  const ariaCount = (html.match(/aria-/g) ?? []).length;
  findings.push({ severity: 'info', title: `${ariaCount} aria-* attributes in index.html` });
  const canvas = html.match(/<canvas\b[^>]*>/i);
  if (canvas && !canvas[0].includes('aria') && !html.includes('role="img"')) {
    findings.push({ severity: 'medium', title: 'Game <canvas> has no accessible role/label or fallback text' });
  }
  const kbFiles = grepRepo(repoRoot, /addEventListener\(['"]keydown|keyboard|key ===/, { exts: ['.js'], cap: 40 });
  findings.push({ severity: 'info', title: `Keyboard input handlers: ${kbFiles.length} locations (${[...new Set(kbFiles.map(h => h.file))].join(', ') || 'none'})` });
  const touchFiles = grepRepo(repoRoot, /touchstart|pointerdown/, { exts: ['.js'], cap: 40 });
  const kbOnly = kbFiles.length > 0 && touchFiles.length === 0;
  if (kbOnly) findings.push({ severity: 'high', title: 'Keyboard-only controls detected — no pointer/touch equivalents' });
  return findings;
}

export function importGraph(repoRoot) {
  const srcDir = path.join(repoRoot, 'src');
  const files = walk(srcDir, { exts: ['.js'] });
  const rel = f => path.relative(srcDir, f.path);
  const imported = new Set();
  const externals = new Set();
  const edges = [];
  for (const f of files) {
    let src = '';
    try { src = fs.readFileSync(f.path, 'utf8'); } catch { continue; }
    for (const m of src.matchAll(/(?:import|from)\s*['"]([^'"]+)['"]/g)) {
      const spec = m[1];
      if (spec.startsWith('.')) {
        const resolved = path.relative(srcDir, path.resolve(path.dirname(f.path), spec));
        imported.add(resolved);
        edges.push([rel(f), resolved]);
      } else if (!spec.startsWith('node:')) {
        externals.add(spec.split('/')[0]);
      }
    }
  }
  const entries = new Set(['main.js', 'jolt-demo.js']);
  const neverImported = files.map(rel).filter(f => !imported.has(f) && !entries.has(f));
  return { total: files.length, externalDeps: [...externals].sort(), edgeCount: edges.length, neverImported };
}

export function scanSecurity(repoRoot) {
  const patterns = [
    { rx: /eval\s*\(/, sev: 'high', label: 'eval() use' },
    { rx: /innerHTML\s*=/, sev: 'medium', label: 'innerHTML assignment (XSS risk)' },
    { rx: /document\.write/, sev: 'medium', label: 'document.write' },
    { rx: /http:\/\/(?!localhost|127\.0\.0\.1|www\.w3\.org)/, sev: 'low', label: 'insecure http:// URL' },
    { rx: /(api[_-]?key|secret|password|token)\s*[:=]\s*['"][A-Za-z0-9_\-]{12,}['"]/i, sev: 'high', label: 'possible hardcoded credential' },
    { rx: /localStorage\.setItem\(/, sev: 'info', label: 'localStorage write (check for sensitive data)' },
  ];
  return patterns.map(p => ({ ...p, hits: grepRepo(repoRoot, p.rx, { cap: 30 }) }));
}

export function planProgress(repoRoot) {
  let text = '';
  try { text = fs.readFileSync(path.join(repoRoot, 'PLAN.md'), 'utf8'); } catch { return null; }
  const done = (text.match(/^\s*[-*] \[x\]/gim) ?? []).length;
  const todo = (text.match(/^\s*[-*] \[ \]/gim) ?? []).length;
  const next = [];
  for (const m of text.matchAll(/^\s*[-*] \[ \] (.+)$/gm)) { next.push(m[1].trim()); if (next.length >= 8) break; }
  const total = done + todo;
  return { done, todo, total, pct: total ? Math.round((done / total) * 100) : 0, next };
}

export function repoHygiene(repoRoot) {
  const run = (cmd, opts = {}) => spawnSync(cmd[0], cmd.slice(1), { cwd: repoRoot, encoding: 'utf8', ...opts });
  const tracked = run(['git', 'ls-files']).stdout.split('\n').filter(Boolean);
  const big = [];
  for (const f of tracked) {
    try { const s = fs.statSync(path.join(repoRoot, f)); if (s.size > 1024 * 1024) big.push({ file: f, mb: +(s.size / 1048576).toFixed(1) }); } catch {}
  }
  big.sort((a, b) => b.mb - a.mb);
  const dirty = run(['git', 'status', '--porcelain']).stdout.trim().split('\n').filter(Boolean);
  const binHint = tracked.filter(f => /\.(zip|png|jpg|mp3|ogg|wav)$/i.test(f)).length;
  return { trackedCount: tracked.length, big: big.slice(0, 8), dirtyCount: dirty.length, dirtySample: dirty.slice(0, 6), binCount: binHint };
}

export function buildMeasure(repoRoot) {
  const t0 = Date.now();
  const r = spawnSync('npm', ['run', 'build'], { cwd: repoRoot, encoding: 'utf8', timeout: 180000, env: { ...process.env, CI: '1' } });
  const buildMs = Date.now() - t0;
  if (r.status !== 0) {
    return { ok: false, buildMs, error: (r.stderr || r.stdout || '').split('\n').slice(-12).join('\n') };
  }
  const distDir = path.join(repoRoot, 'dist');
  const files = walk(distDir, { exts: [] });
  const sized = files.map(f => ({ file: path.relative(distDir, f.path), size: f.size })).sort((a, b) => b.size - a.size);
  const total = sized.reduce((s, f) => s + f.size, 0);
  return { ok: true, buildMs, total, top: sized.slice(0, 12), count: sized.length };
}

// ── generic analysis primitives (shared lens library for the 100-agent fleet) ──
export function primStats(repoRoot) {
  const out = [];
  for (const dir of ['src', 'tools']) {
    const files = walk(path.join(repoRoot, dir), { exts: ['.js', '.mjs', '.css'] });
    const lines = files.reduce((s, f) => s + lineCount(readRel(repoRoot, path.relative(repoRoot, f.path))), 0);
    const top = files.map(f => ({ f: path.relative(repoRoot, f.path), kb: +(f.size / 1024).toFixed(1) })).sort((a, b) => b.kb - a.kb).slice(0, 4);
    out.push(section(`📊 ${dir}/ — ${files.length} فایل، ${lines} دێر`, top.map(t => `- \`${t.f}\` — ${t.kb} KB`)));
  }
  return out;
}

export function primDeps(repoRoot) {
  let pkg = {};
  try { pkg = JSON.parse(readRel(repoRoot, 'package.json')); } catch {}
  const deps = pkg.dependencies ?? {};
  const dev = pkg.devDependencies ?? {};
  const g = importGraph(repoRoot);
  return [
    section('📦 Dependencies (package.json — real)', [
      `- Runtime: **${Object.keys(deps).length}** → ${Object.entries(deps).map(([k, v]) => `\`${k}@${v}\``).join(', ')}`,
      `- Dev: **${Object.keys(dev).length}** → ${Object.entries(dev).map(([k, v]) => `\`${k}\``).join(', ')}`,
      `- Imports actually used from src/: **${g.externalDeps.length}** external packages`
    ])
  ];
}

export function primGit(repoRoot) {
  const run = c => spawnSync(c[0], c.slice(1), { cwd: repoRoot, encoding: 'utf8' });
  const log = run(['git', 'log', '--oneline']).stdout.split('\n').filter(Boolean);
  const authors = {};
  for (const a of run(['git', 'log', '--format=%an']).stdout.split('\n').filter(Boolean)) authors[a] = (authors[a] ?? 0) + 1;
  const churn = {};
  for (const f of run(['git', 'log', '--name-only', '--pretty=format:']).stdout.split('\n').filter(Boolean)) churn[f] = (churn[f] ?? 0) + 1;
  const topChurn = Object.entries(churn).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return [
    section('🌿 Git reality', [
      `- کۆی کۆمیت: **${log.length}** · نوسەران: ${Object.entries(authors).map(([a, n]) => `${a} (${n})`).join(', ')}`,
      `- دوایین کۆمیت: \`${log[0] ?? '—'}\``
    ]),
    section('🔥 زۆرترین گۆڕانکاری (churn)', topChurn.map(([f, n]) => `- \`${f}\` — ${n} جار دەستکاری کراوە`))
  ];
}

export function primTodos(repoRoot) {
  const hits = grepRepo(repoRoot, /TODO|FIXME|HACK\b/, { cap: 40 });
  return [section('🟠 Technical debt markers (real scan)', hits.length
    ? hits.slice(0, 10).map(h => `- \`${h.file}:${h.line}\` — ${h.text}`)
    : ['- هیچ — پاکە'])];
}

export function primCss(repoRoot) {
  const css = readRel(repoRoot, 'src/style.css');
  if (!css) return [section('🎨 CSS', ['- src/style.css نەدۆزرایەوە'])];
  const rules = (css.match(/\{/g) ?? []).length;
  const media = (css.match(/@media/g) ?? []).length;
  const vars = new Set([...css.matchAll(/--[\w-]+/g)].map(m => m[0]));
  const fonts = [...new Set([...css.matchAll(/font-family:\s*([^;]+);/g)].map(m => m[1].trim()))];
  const kb = +(css.length / 1024).toFixed(1);
  return [
    section('🎨 style.css — ڕاستەوخۆ', [
      `- قەبارە: **${kb} KB** · ڕول: **${rules}** · media query: **${media}**`,
      `- CSS variables: **${vars.size}**`,
      `- فۆنتەکان: ${fonts.map(f => `\`${f}\``).join(' · ') || '—'}`
    ])
  ];
}

export function primHtml(repoRoot) {
  const html = readRel(repoRoot, 'index.html');
  if (!html) return [section('🌐 index.html', ['- نەدۆزرایەوە'])];
  const count = rx => (html.match(rx) ?? []).length;
  const ids = [...html.matchAll(/id=["']([^"']+)["']/g)].map(m => m[1]);
  return [
    section('🌐 index.html — پێکهاتەی ڕاستەقینە', [
      `- <div>: ${count(/<div\b/gi)} · <button>: ${count(/<button\b/gi)} · <canvas>: ${count(/<canvas\b/gi)} · <script>: ${count(/<script\b/gi)}`,
      `- ID ـەکان (${ids.length}): ${ids.slice(0, 12).map(i => `\`#${i}\``).join(', ')}${ids.length > 12 ? ' …' : ''}`
    ])
  ];
}

export function primGameData(repoRoot) {
  const cfg = readRel(repoRoot, 'src/config.js');
  const arenas = [...cfg.matchAll(/id:\s*'([^']+)',\s*name:\s*'([^']*)',\s*nameEn:\s*'([^']*)'/g)];
  const gear = readRel(repoRoot, 'src/gear.js');
  const gearItems = [...gear.matchAll(/id:\s*'([a-z_\-]+)'/g)].map(m => m[1]);
  const career = readRel(repoRoot, 'src/career.js');
  const saveKey = (career.match(/KEY\s*=\s*['"]([^'"]+)['"]/) ?? [])[1];
  return [
    section('⚔️ داتای یاری (parse ـی ڕاستەقینەی کۆد)', [
      `- گۆڕەپانەکان: **${arenas.length}** → ${arenas.map(a => `${a[2] || a[1]}`).join(' · ') || '—'}`,
      `- ئایتمی gear: **${gearItems.length}** → ${gearItems.slice(0, 10).map(i => `\`${i}\``).join(', ')}${gearItems.length > 10 ? ' …' : ''}`,
      `- کلیلی پاشەکەوت: \`${saveKey ?? '—'}\` (localStorage)`
    ])
  ];
}

export function primAudioScan(repoRoot) {
  const audio = readRel(repoRoot, 'src/audio.js');
  const music = readRel(repoRoot, 'src/music.js');
  const apiHits = [...new Set([...(audio + music).matchAll(/create\w+|AudioContext|ConvolverNode/g)].map(m => m[0]))];
  const assets = walk(path.join(repoRoot, 'public'), { exts: ['.mp3', '.ogg', '.wav', '.m4a'], skip: [] });
  return [
    section('🔊 دەنگ (کۆدی ڕاستەقینە)', [
      `- audio.js: ${lineCount(audio)} دێر · music.js: ${lineCount(music)} دێر`,
      `- WebAudio API: ${apiHits.map(a => `\`${a}\``).join(', ') || '—'}`,
      `- فایلی دەنگ لە public/: **${assets.length}**`
    ])
  ];
}

export function primAnimScan(repoRoot) {
  const anims = readRel(repoRoot, 'src/anims.js');
  const poses = readRel(repoRoot, 'src/poses.js');
  const clips = [...new Set([...(anims + poses).matchAll(/['"]([A-Za-z][\w_]{3,})['"](?=\s*[,)])/g)].map(m => m[1]))].slice(0, 14);
  return [
    section('🕺 ئەنیمەیشن', [
      `- anims.js: ${lineCount(anims)} دێر · poses.js: ${lineCount(poses)} دێر`,
      `- ناوی clip/pose ـە دۆزراوەکان: ${clips.map(c => `\`${c}\``).join(', ') || '—'}`
    ])
  ];
}

export function primEnemyScan(repoRoot) {
  const enemy = readRel(repoRoot, 'src/enemy.js');
  const nav = readRel(repoRoot, 'src/nav.js');
  const terms = {};
  for (const t of ['feint', 'stamina', 'parry', 'block', 'retreat', 'aggressive', 'combo', 'telegraph']) {
    const n = ((enemy + nav).match(new RegExp(t, 'gi')) ?? []).length;
    if (n) terms[t] = n;
  }
  return [
    section('🧠 AI ـی دوژمن', [
      `- enemy.js: ${lineCount(enemy)} دێر · nav.js: ${lineCount(nav)} دێر`,
      `- behaviors: ${Object.entries(terms).map(([t, n]) => `\`${t}\`×${n}`).join(', ') || '—'}`,
      `- Recast navmesh: ${/recast|navmesh/i.test(nav) ? '✅ بەکارهاتووە' : '❌'}`
    ])
  ];
}

export function primEffectScan(repoRoot) {
  const fx = readRel(repoRoot, 'src/effects.js');
  const atmo = readRel(repoRoot, 'src/atmosphere.js');
  const terms = {};
  for (const t of ['spark', 'blood', 'dust', 'smoke', 'fire', 'particle', 'quarks', 'fog', 'rain', 'bloom', 'torch']) {
    const n = ((fx + atmo).match(new RegExp(t, 'gi')) ?? []).length;
    if (n) terms[t] = n;
  }
  return [
    section('✨ ئێفێکت و ئەتمۆسفێر', [
      `- effects.js: ${lineCount(fx)} دێر · atmosphere.js: ${lineCount(atmo)} دێر`,
      `- terms: ${Object.entries(terms).map(([t, n]) => `\`${t}\`×${n}`).join(', ') || '—'}`
    ])
  ];
}

export function primCameraScan(repoRoot) {
  const cam = readRel(repoRoot, 'src/camera.js');
  const fov = (cam.match(/fov\s*[:=]\s*([\d.]+)/) ?? [])[1];
  const terms = {};
  for (const t of ['shake', 'lerp', 'damp', 'zoom', 'target', 'offset']) {
    const n = (cam.match(new RegExp(t, 'gi')) ?? []).length;
    if (n) terms[t] = n;
  }
  return [
    section('🎥 کامێرا', [
      `- camera.js: ${lineCount(cam)} دێر · FOV: \`${fov ?? '—'}\``,
      `- تەکنیکەکان: ${Object.entries(terms).map(([t, n]) => `\`${t}\`×${n}`).join(', ') || '—'}`
    ])
  ];
}

export function primMobileScan(repoRoot) {
  const touch = readRel(repoRoot, 'src/touch.js');
  const mobile = readRel(repoRoot, 'src/mobile.js');
  const btns = [...(touch + mobile).matchAll(/id="t-([\w-]+)"/g)].map(m => m[1]);
  const handlers = ((touch + mobile).match(/touchstart|touchmove|pointerdown|pointermove/gi) ?? []).length;
  return [
    section('📱 مۆبایل', [
      `- touch.js: ${lineCount(touch)} دێر · mobile.js: ${lineCount(mobile)} دێر`,
      `- دوگمە نەرمەکان: ${btns.map(b => `\`${b}\``).join(', ') || '—'}`,
      `- touch/pointer handlers: **${handlers}**`
    ])
  ];
}

export function primSaveScan(repoRoot) {
  const career = readRel(repoRoot, 'src/career.js');
  const fields = [...new Set([...career.matchAll(/\bcareer\.(\w+)/g)].map(m => m[1]))];
  const quality = readRel(repoRoot, 'src/quality.js');
  const qKey = (quality.match(/KEY\s*=\s*['"]([^'"]+)['"]/) ?? [])[1];
  return [
    section('💾 پاشەکەوتکردن', [
      `- career.js: ${lineCount(career)} دێر · key: \`${(career.match(/KEY\s*=\s*['"]([^'"]+)['"]/) ?? [])[1] ?? '—'}\``,
      `- خانەکانی career: ${fields.map(f => `\`${f}\``).join(', ') || '—'}`,
      `- quality.js key: \`${qKey ?? '—'}\``
    ])
  ];
}

export function primReadme(repoRoot) {
  const md = readRel(repoRoot, 'README.md');
  const words = md.split(/\s+/).filter(Boolean).length;
  const links = (md.match(/\[[^\]]+\]\([^)]+\)/g) ?? []).length;
  const hasInstall = /npm install|```/.test(md);
  const hasControls = /کۆنترۆڵ|controls|WASD/i.test(md);
  return [
    section('📖 README — پێداچوونەوەی ڕاستەقینە', [
      `- ${words} وشە · ${links} لینک · code fence: ${hasInstall ? '✅' : '❌'} · بەشی کۆنترۆڵ: ${hasControls ? '✅' : '❌'}`,
      `- زمان: ${/[\u0600-\u06FF]/.test(md) ? 'کوردی ✅' : 'ئینگلیزی'}`
    ])
  ];
}

export function primCi(repoRoot) {
  const dir = path.join(repoRoot, '.github', 'workflows');
  let files = [];
  try { files = fs.readdirSync(dir).filter(f => f.endsWith('.yml') || f.endsWith('.yaml')); } catch {}
  if (!files.length) return [section('⚙️ CI', ['- هیچ workflow ـێک نییە لە .github/workflows/'])];
  const out = [];
  for (const f of files) {
    const y = readRel(repoRoot, path.join('.github', 'workflows', f));
    const jobs = (y.match(/^\s{2}[\w-]+:$/gm) ?? []).length;
    const steps = (y.match(/^\s+- /gm) ?? []).length;
    out.push(`- \`${f}\` — ~${jobs} job · ~${steps} step`);
  }
  return [section('⚙️ CI workflows (ڕاستەقینە)', out)];
}

export function primLicense(repoRoot) {
  const lic = readRel(repoRoot, 'LICENSE');
  let pkg = {};
  try { pkg = JSON.parse(readRel(repoRoot, 'package.json')); } catch {}
  const type = /MIT/i.test(lic) ? 'MIT' : /GPL/i.test(lic) ? 'GPL' : lic ? 'other' : 'none';
  return [
    section('⚖️ لایسنس', [
      `- LICENSE: **${type}** (${(lic.length / 1024).toFixed(1)} KB) · package.json: \`${pkg.license ?? 'none'}\``
    ])
  ];
}

export function primGraph(repoRoot) {
  const g = importGraph(repoRoot);
  return [
    section('🗺️ Import graph', [
      `- مۆدول: **${g.total}** · پەیوەندی ناوخۆیی: **${g.edgeCount}** · dep ـی دەرەکی: **${g.externalDeps.length}**`,
      `- فایلی بێ import (کاندیدی dead code): ${g.neverImported.length ? g.neverImported.map(f => `\`${f}\``).join(', ') : '— none —'}`
    ])
  ];
}

export function primStrings(repoRoot) {
  const r = scanI18n(repoRoot);
  const total = r.reduce((s, f) => s + f.count, 0);
  return [
    section('🌐 ڕیشاڵە کوردییەکان', [
      `- کۆی ڕیشاڵ: **${total}** لە **${r.length}** فایلدا`,
      ...r.slice(0, 5).map(x => `- \`${x.file}\` — ${x.count}`)
    ])
  ];
}

export function primPlan(repoRoot) {
  const p = planProgress(repoRoot);
  if (!p) return [section('🗺️ PLAN.md', ['- نەدۆزرایەوە'])];
  return [
    section('🗺️ پێشکەوتنی پلان (parse ـی ڕاستەقینە)', [
      `- تەواو: **${p.done}/${p.total}** (${p.pct}%) · ماوە: **${p.todo}**`,
      `- داهاتوو: ${p.next.slice(0, 3).join(' · ')}`
    ])
  ];
}

export function primA11y(repoRoot) {
  const f = scanA11y(repoRoot);
  return [section('♿ A11y', f.map(x => `- **${x.severity.toUpperCase()}** — ${x.title}`))];
}

export function primSecurity(repoRoot) {
  const res = scanSecurity(repoRoot);
  return [section('🛡️ Security', res.map(p => p.hits.length
    ? `- **${p.sev.toUpperCase()}** ${p.label}: ${p.hits.length}`
    : `- ✅ ${p.label}: پاک`))];
}

export function primSyntax(repoRoot) {
  const s = syntaxCheck(repoRoot);
  return [section('🧪 Syntax (node --check ـی ڕاستەقینە)', [
    `- مۆدول: **${s.checked}** · شکست: **${s.failures.length}**`,
    ...s.failures.slice(0, 4).map(f => `- 🔴 \`${f.file}\``)
  ])];
}

export function primHygiene(repoRoot) {
  const h = repoHygiene(repoRoot);
  return [
    section('🌿 Git hygiene', [
      `- Tracked: **${h.trackedCount}** · گۆڕانکاری نەکۆمیتکراو: **${h.dirtyCount}** · بایناری: **${h.binCount}**`
    ]),
    section('🐘 فایلە گەورەکان (+1MB)', h.big.length ? h.big.map(b => `- \`${b.file}\` — ${b.mb} MB`) : ['- هیچ'])
  ];
}

export function primPerf(repoRoot) {
  const p = scanPerf(repoRoot);
  return [
    section('⚡ ئەدای کۆد (بێ build)', [
      `- Loop files: ${p.loopFiles.map(f => `\`${f}\``).join(', ') || '—'}`,
      `- «new THREE.*» لە کۆددا: **${p.allocHits.length}** · dispose: **${p.disposables}**`,
      ...p.allocRank.slice(0, 4).map(([f, n]) => `- \`${f}\` — ${n} allocation`)
    ])
  ];
}

export function primAssets(repoRoot) {
  const files = walk(path.join(repoRoot, 'public', 'game'), { exts: ['.glb'], skip: [] });
  const total = files.reduce((s, f) => s + f.size, 0);
  const rows = files.map(f => ({ f: path.basename(f.path), kb: +(f.size / 1024).toFixed(0) })).sort((a, b) => b.kb - a.kb);
  return [
    section('🖼️ ئەسێتەکانی public/game (ڕاستەقینە)', [
      `- کۆی **${files.length}** فایل — **${(total / 1048576).toFixed(1)} MB**`,
      ...rows.map(r => `- \`${r.f}\` — ${r.kb} KB${r.f.includes('peshmerga') ? ' ← 🇹🇯 نوێ: مۆدێلی پەشمەرگەی rigged' : ''}`)
    ])
  ];
}

export const PRIMS = {
  assets: primAssets,
  stats: primStats, deps: primDeps, git: primGit, todos: primTodos, css: primCss,
  html: primHtml, gameData: primGameData, audioScan: primAudioScan, animScan: primAnimScan,
  enemyScan: primEnemyScan, effectScan: primEffectScan, cameraScan: primCameraScan,
  mobileScan: primMobileScan, saveScan: primSaveScan, readme: primReadme, ci: primCi,
  license: primLicense, graph: primGraph, strings: primStrings, plan: primPlan,
  a11y: primA11y, security: primSecurity, syntax: primSyntax, hygiene: primHygiene, perf: primPerf
};
