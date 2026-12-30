// Real tools used by runtime agents. Every function touches the actual repo.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export function walk(root, opts = {}) {
  const out = [];
  const skip = new Set(['node_modules', 'dist', '.git', '.claude', 'tools', 'public']);
  const exts = opts.exts ?? ['.js', '.mjs', '.css', '.html'];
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
        imported.add(resolved.replace(/\.js$/, '.js'));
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
  const files = walk(distDir, { exts: [], }).length ? walk(distDir, { exts: [] }) : [];
  const sized = files.map(f => ({ file: path.relative(distDir, f.path), size: f.size })).sort((a, b) => b.size - a.size);
  const total = sized.reduce((s, f) => s + f.size, 0);
  return { ok: true, buildMs, total, top: sized.slice(0, 12), count: sized.length };
}
