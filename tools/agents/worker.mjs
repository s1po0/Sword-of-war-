// Worker: one real agent. Loads persona, runs real tools (bespoke deep scan or generic lens), writes real report.
import { parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import * as T from './tools.mjs';

const { def, repoRoot } = workerData;
const log = msg => parentPort.postMessage({ type: 'log', id: def.id, text: msg });

function loadPersona(file) {
  try {
    const raw = fs.readFileSync(path.join(repoRoot, file), 'utf8');
    const fm = raw.match(/^---\n([\s\S]*?)\n---/);
    const meta = {};
    if (fm) for (const m of fm[1].matchAll(/^(\w[\w-]*):\s*(.+)$/gm)) meta[m[1]] = m[2].trim();
    return { meta, bytes: raw.length };
  } catch { return { meta: {}, bytes: 0 }; }
}

function renderReport(def, persona, sections) {
  const L = [];
  L.push(`# ${def.emoji} ${persona.meta.name ?? def.id} — ڕاپۆرتی agent`);
  L.push('');
  L.push(`> **Persona:** ${persona.meta.description ?? '—'}`);
  L.push(`> **Task:** ${def.task}`);
  L.push(`> **Persona source:** \`${def.personaFile}\` (${persona.bytes.toLocaleString()} bytes) · **Mode:** real tools, deterministic brain`);
  L.push('');
  for (const s of sections) { L.push(`## ${s.title}`); L.push(''); for (const l of s.lines) L.push(l); L.push(''); }
  L.push('---');
  L.push(`*Agent \`${def.id}\` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*`);
  return L.join('\n');
}

function runBespoke(def) {
  const sections = [];
  if (def.id === 'code-reviewer') {
    const p = T.scanPerf(repoRoot);
    log(`loop files: ${p.loopFiles.join(', ')}; allocations: ${p.allocHits.length}`);
    sections.push(T.section('🔴 Per-frame allocation hotspots (GC churn risk)', p.allocRank.slice(0, 8).map(([f, n]) => `- \`${f}\` — **${n}** allocations`)));
    sections.push(T.section('🟡 Render loop files', p.loopFiles.map(f => `- \`${f}\``)));
    const todos = T.grepRepo(repoRoot, /TODO|FIXME|HACK/, { cap: 40 });
    sections.push(T.section('🟠 Technical debt', todos.length ? todos.slice(0, 12).map(h => `- \`${h.file}:${h.line}\` — ${h.text}`) : ['- none']));
    const logs = T.grepRepo(repoRoot, /console\.log\(/, { cap: 40 });
    sections.push(T.section('🟠 Leftover console.log', logs.length ? logs.slice(0, 8).map(h => `- \`${h.file}:${h.line}\``) : ['- clean']));
  }
  if (def.id === 'performance-benchmarker') {
    log('running real `npm run build` …');
    const b = T.buildMeasure(repoRoot);
    if (!b.ok) sections.push(T.section('🔴 Build failed', ['```', b.error, '```']));
    else {
      log(`build ok in ${(b.buildMs / 1000).toFixed(1)}s, ${b.count} files, ${(b.total / 1048576).toFixed(1)} MB`);
      sections.push(T.section('✅ Real production build', [`- Time: **${(b.buildMs / 1000).toFixed(1)} s**`, `- Files: **${b.count}** · Total: **${(b.total / 1048576).toFixed(1)} MB**`]));
      sections.push(T.section('📦 Heaviest outputs (mobile budget: <4 MB first load)', b.top.map(f => `- \`${f.file}\` — **${(f.size / 1024).toFixed(0)} KB**${f.file.endsWith('.wasm') ? ' ← wasm' : ''}`)));
    }
  }
  if (def.id === 'test-automation-engineer') {
    const s = T.syntaxCheck(repoRoot);
    log(`${s.checked} modules, ${s.failures.length} failures`);
    sections.push(T.section(s.failures.length ? '🔴 Syntax failures (real node --check)' : '✅ All modules parse (real node --check)', [`- Checked: **${s.checked}**`, `- Failures: **${s.failures.length}**`, ...s.failures.slice(0, 8).map(f => `- \`${f.file}\``)]));
    sections.push(T.section('📋 Suggested first unit-test targets', ['- `src/sever.js` (limb severing)', '- `src/wounds.js` (wound model)', '- `src/career.js` (save/tournament)', '- `src/gear.js` (shop economy)']));
  }
  if (def.id === 'accessibility-auditor') {
    sections.push(T.section('♿ Accessibility audit', T.scanA11y(repoRoot).map(x => `- **${x.severity.toUpperCase()}** — ${x.title}`)));
  }
  if (def.id === 'i18n-engineer') {
    const r = T.scanI18n(repoRoot);
    const total = r.reduce((s, f) => s + f.count, 0);
    log(`${total} strings in ${r.length} files`);
    sections.push(T.section('🌐 Hardcoded Kurdish strings (need locale extraction)', [`- Total: **${total}** in **${r.length}** files`, '', ...r.slice(0, 10).flatMap(x => [`### \`${x.file}\` (${x.count})`, ...x.samples.map(s => `- \`${s.line}\`: ${s.text}`), ''])]));
  }
  if (def.id === 'codebase-archaeologist') {
    const g = T.importGraph(repoRoot);
    log(`${g.total} modules, ${g.edgeCount} edges`);
    sections.push(T.section('🗺️ Repo map', [`- Modules: **${g.total}**`, `- Edges: **${g.edgeCount}**`, `- External: ${g.externalDeps.map(d => `\`${d}\``).join(', ')}`]));
    sections.push(T.section('🪦 Never imported', g.neverImported.length ? g.neverImported.map(f => `- \`${f}\``) : ['- none — every module reachable']));
  }
  if (def.id === 'security-auditor') {
    const res = T.scanSecurity(repoRoot);
    log(`${res.length} pattern kinds scanned`);
    sections.push(T.section('🛡️ Static security scan', res.flatMap(p => p.hits.length
      ? [`- **${p.sev.toUpperCase()}** — ${p.label}: **${p.hits.length}**`, ...p.hits.slice(0, 4).map(h => `  - \`${h.file}:${h.line}\` — ${h.text}`)]
      : [`- ✅ ${p.label}: پاک`])));
  }
  if (def.id === 'plan-architect') {
    const p = T.planProgress(repoRoot);
    log(`plan: ${p.done}/${p.total} (${p.pct}%)`);
    sections.push(T.section('🗺️ Real plan progress', [`- تەواو: **${p.done}/${p.total}** (${p.pct}%)`, `- ماوە: **${p.todo}**`, '', '**٨ هەنگاوی داهاتوو:**', ...p.next.map((n, i) => `- ${i + 1}. ${n}`)]));
    sections.push(T.section('🎯 Critical path', ['- **تاقیکردنەوەی مۆبایل** (بەند 0) — `castle_fort.glb` بە 16 MB داواکارییەکە دەشکێنێت', '- پاشان پردی دەلال (بەند 1-2)', '- دوژمن و دەنگ لە کۆتایی']));
  }
  if (def.id === 'git-hygiene') {
    const h = T.repoHygiene(repoRoot);
    log(`tracked ${h.trackedCount}, dirty ${h.dirtyCount}`);
    sections.push(T.section('🌿 Repo hygiene', [`- Tracked: **${h.trackedCount}**`, `- Uncommitted: **${h.dirtyCount}**`, `- Binary tracked: **${h.binCount}**`]));
    sections.push(T.section('🐘 Files over 1 MB', h.big.length ? h.big.map(b => `- \`${b.file}\` — **${b.mb} MB**`) : ['- none']));
  }
  return sections;
}

function runGeneric(def) {
  const sections = [];
  for (const prim of def.taskDef.prims) {
    const fn = T.PRIMS[prim];
    if (!fn) { sections.push(T.section(`⚠️ ${prim}`, ['- prim نەدۆزرایەوە'])); continue; }
    try { sections.push(...fn(repoRoot)); } catch (e) { sections.push(T.section(`⚠️ ${prim}`, ['- error: ' + e.message])); }
  }
  return sections;
}

async function main() {
  const persona = loadPersona(def.personaFile);
  log(`persona: "${persona.meta.name ?? def.id}" (${persona.bytes} bytes) — task: ${def.task}`);
  const t0 = Date.now();
  const sections = def.bespoke ? runBespoke(def) : runGeneric(def);
  const report = renderReport(def, persona, sections);
  const reportsDir = path.join(repoRoot, 'tools', 'agents', 'reports');
  fs.mkdirSync(reportsDir, { recursive: true });
  fs.writeFileSync(path.join(reportsDir, `${def.report}.md`), report);
  parentPort.postMessage({ type: 'done', id: def.id, report: `${def.report}.md`, ms: Date.now() - t0, sections: sections.length });
}

main().catch(e => parentPort.postMessage({ type: 'error', id: def.id, error: String(e.stack || e) }));
