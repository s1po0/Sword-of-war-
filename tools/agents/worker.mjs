// Worker: one real agent process. Loads its persona, runs real tools, writes a real report.
import { parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import * as T from './tools.mjs';

const { def, repoRoot } = workerData;
const log = msg => parentPort.postMessage({ type: 'log', id: def.id, text: msg });
const finding = f => parentPort.postMessage({ type: 'finding', id: def.id, finding: f });

function loadPersona(file) {
  try {
    const raw = fs.readFileSync(path.join(repoRoot, file), 'utf8');
    const fm = raw.match(/^---\n([\s\S]*?)\n---/);
    const meta = {};
    if (fm) {
      for (const m of fm[1].matchAll(/^(\w[\w-]*):\s*(.+)$/gm)) meta[m[1]] = m[2].trim();
    }
    return { meta, body: raw.length };
  } catch (e) {
    return { meta: {}, body: 0 };
  }
}

function renderReport(def, persona, sections) {
  const L = [];
  L.push(`# ${def.emoji?.replace(/\u001b\[\d+m/, '') ?? ''} ${persona.meta.name ?? def.id} — ڕاپۆرتی agent`);
  L.push('');
  L.push(`> **پەیوەندیکردن:** ${persona.meta.description ?? def.task}`);
  L.push(`> **Task:** ${def.task}`);
  L.push(`> **Persona source:** \`${def.personaFile}\` (${persona.body.toLocaleString()} bytes) · **Mode:** real tools, rule brain`);
  L.push('');
  for (const s of sections) {
    L.push(`## ${s.title}`);
    L.push('');
    for (const line of s.lines) L.push(line);
    L.push('');
  }
  L.push('---');
  L.push(`*Agent \`${def.id}\` — خۆکار، worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*`);
  return L.join('\n');
}

async function main() {
  const persona = loadPersona(def.personaFile);
  log(`persona loaded: "${persona.meta.name ?? def.id}" (${persona.body} bytes) — starting task: ${def.task}`);
  const sections = [];
  const t0 = Date.now();

  if (def.id === 'code-reviewer') {
    const p = T.scanPerf(repoRoot);
    log(`loop files: ${p.loopFiles.join(', ') || 'none'}; per-frame allocations: ${p.allocHits.length}`);
    sections.push({
      title: '🔴 Per-frame allocation hotspots (GC churn risk)',
      lines: p.allocRank.slice(0, 8).map(([f, n]) => `- \`${f}\` — **${n}** \`new THREE.*\` allocations (review: hoist to module-scope temporaries)`)
    });
    sections.push({
      title: '🟡 Render loop files found',
      lines: p.loopFiles.map(f => `- \`${f}\``)
    });
    const todos = T.grepRepo(repoRoot, /TODO|FIXME|HACK/, { cap: 40 });
    sections.push({ title: '🟠 Technical debt markers', lines: todos.length ? todos.slice(0, 12).map(h => `- \`${h.file}:${h.line}\` — ${h.text}`) : ['- none found'] });
    const logs = T.grepRepo(repoRoot, /console\.log\(/, { cap: 40 });
    sections.push({ title: '🟠 Leftover console.log', lines: logs.length ? `${logs.length} call sites — first 8:` && logs.slice(0, 8).map(h => `- \`${h.file}:${h.line}\``) : ['- clean'] });
  }

  if (def.id === 'performance-benchmarker') {
    log('running real `npm run build` …');
    const b = T.buildMeasure(repoRoot);
    if (!b.ok) {
      sections.push({ title: '🔴 Build failed', lines: ['```', b.error, '```'] });
    } else {
      log(`build ok in ${(b.buildMs / 1000).toFixed(1)}s, ${b.count} files, ${(b.total / 1024).toFixed(0)} KB`);
      sections.push({
        title: '✅ Real production build',
        lines: [
          `- Time: **${(b.buildMs / 1000).toFixed(1)} s**`,
          `- Output files: **${b.count}** · Total: **${(b.total / 1024).toFixed(0)} KB**`,
          ''
        ]
      });
      sections.push({
        title: '📦 Heaviest outputs (mobile budget: first load < 4 MB on 3G)',
        lines: b.top.map(f => `- \`${f.file}\` — **${(f.size / 1024).toFixed(0)} KB**${f.file.endsWith('.wasm') ? ' ← physics wasm' : ''}`)
      });
    }
  }

  if (def.id === 'test-automation-engineer') {
    log('syntax-checking every src module with node --check …');
    const s = T.syntaxCheck(repoRoot);
    log(`${s.checked} modules checked, ${s.failures.length} failures`);
    sections.push({
      title: s.failures.length ? '🔴 Syntax failures (real node --check)' : '✅ All modules parse (real node --check)',
      lines: [
        `- Modules checked: **${s.checked}**`,
        `- Failures: **${s.failures.length}**`,
        ...s.failures.slice(0, 8).map(f => `- \`${f.file}\``)
      ]
    });
    sections.push({
      title: '📋 Suggested first test targets (untested combat-critical modules)',
      lines: ['- `src/sever.js` (limb severing — pure logic candidate for unit tests)', '- `src/wounds.js` (wound model)', '- `src/career.js` (save/tournament state)', '- `src/gear.js` (shop economy math)']
    });
  }

  if (def.id === 'accessibility-auditor') {
    const f = T.scanA11y(repoRoot);
    log(`a11y findings: ${f.length}`);
    sections.push({
      title: '♿ Accessibility audit (index.html + UI code)',
      lines: f.map(x => `- **${x.severity.toUpperCase()}** — ${x.title}`)
    });
  }

  if (def.id === 'i18n-engineer') {
    const r = T.scanI18n(repoRoot);
    const total = r.reduce((s, f) => s + f.count, 0);
    log(`hardcoded Arabic-script strings: ${total} across ${r.length} files`);
    sections.push({
      title: '🌐 Hardcoded Kurdish/Arabic-script UI strings (need locale extraction)',
      lines: [
        `- Total: **${total}** strings in **${r.length}** files`,
        '',
        ...r.slice(0, 10).flatMap(x => [`### \`${x.file}\` (${x.count})`, ...x.samples.map(s => `- \`${s.line}\`: ${s.text}`), ''])
      ]
    });
  }

  if (def.id === 'codebase-archaeologist') {
    const g = T.importGraph(repoRoot);
    log(`import graph: ${g.total} modules, ${g.edgeCount} internal edges, ${g.externalDeps.length} external deps`);
    sections.push({
      title: '🗺️ Repo map',
      lines: [
        `- Modules in src/: **${g.total}**`,
        `- Internal import edges: **${g.edgeCount}**`,
        `- External dependencies: **${g.externalDeps.length}** → ${g.externalDeps.map(d => '`' + d + '`').join(', ')}`
      ]
    });
    sections.push({
      title: '🪦 Files nothing imports (entry points excluded)',
      lines: g.neverImported.length ? g.neverImported.map(f => `- \`${f}\` — candidate dead code or loaded only via index.html`) : ['- none — every module is reachable']
    });
  }

  if (def.id === 'security-auditor') {
    const res = T.scanSecurity(repoRoot);
    log(`security patterns scanned: ${res.length} kinds`);
    sections.push({
      title: '🛡️ Static security scan (src/ + index.html)',
      lines: res.flatMap(p => p.hits.length
        ? [`- **${p.sev.toUpperCase()}** — ${p.label}: **${p.hits.length}** hits`, ...p.hits.slice(0, 4).map(h => `  - \`${h.file}:${h.line}\` — ${h.text}`)]
        : [`- ✅ ${p.label}: clean`])
    });
    sections.push({
      title: '📋 Persona checklist (AI-generated code audit)',
      lines: ['- خۆپشکنین: داتای دەرەکی هەرگیز ڕاستەوخۆ بۆ DOM نەکرێت', '- WASM فایلەکان تەنها لە CDN فەرمی یان node_modules', '- کۆدی AI دووبارە بپشکنە بۆ لوگیکێکی لەبەرگیراو (hallucinated API calls)']
    });
  }

  if (def.id === 'plan-architect') {
    const p = T.planProgress(repoRoot);
    if (!p) sections.push({ title: '🗺️ PLAN.md', lines: ['- not found'] });
    else {
      log(`plan progress: ${p.done}/${p.total} (${p.pct}%)`);
      sections.push({
        title: '🗺️ Real plan progress (parsed from PLAN.md)',
        lines: [
          `- تەواوکراو: **${p.done}/${p.total}** (${p.pct}%)`,
          `- ماوە: **${p.todo}**`,
          '',
          '**٨ هەنگاوی داهاتوو:**',
          ...p.next.map((n, i) => `- ${i + 1}. ${n}`)
        ]
      });
      sections.push({
        title: '🎯 Critical path (persona judgment)',
        lines: [
          '- **تاقیکردنەوەی خێرایی لە مۆبایل** (بەند 0) پێش هەموو شتێک — `castle_fort.glb` بە 16 MB خۆی داواکاری 3D ـەکە دەشکێنێت',
          '- پاشان پردی دەلال (بەند 1-2)، چونکە هەموو بەندەکانی تر لەسەر ئەو دیمەنە بینا دەبن',
          '- دوژمنەکان و دەنگ لە کۆتایی — بەبێ ئەدای باش، هیچ مانایەکنیان'
        ]
      });
    }
  }

  if (def.id === 'git-hygiene') {
    const h = T.repoHygiene(repoRoot);
    log(`tracked files: ${h.trackedCount}, oversized: ${h.big.length}, dirty: ${h.dirtyCount}`);
    sections.push({
      title: '🌿 Repo hygiene (real git data)',
      lines: [
        `- Tracked files: **${h.trackedCount}**`,
        `- Uncommitted changes right now: **${h.dirtyCount}**`,
        `- Binary/asset files tracked: **${h.binCount}**`,
        ''
      ]
    });
    sections.push({
      title: '🐘 Tracked files over 1 MB (git bloat risk)',
      lines: h.big.length ? h.big.map(b => `- \`${b.file}\` — **${b.mb} MB**`) : ['- none — clean']
    });
  }

  const report = renderReport(def, persona, sections);
  const reportsDir = path.join(repoRoot, 'tools', 'agents', 'reports');
  fs.mkdirSync(reportsDir, { recursive: true });
  const outPath = path.join(reportsDir, `${def.id}.md`);
  fs.writeFileSync(outPath, report);
  const ms = Date.now() - t0;
  parentPort.postMessage({ type: 'done', id: def.id, reportPath: path.relative(repoRoot, outPath), ms, findings: sections.length });
}

main().catch(e => parentPort.postMessage({ type: 'error', id: def.id, error: String(e.stack || e) }));
