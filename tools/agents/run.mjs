#!/usr/bin/env node
// Orchestrator: spawns ALL 100 agents as real worker threads (pooled), streams logs, writes fleet report.
import { Worker } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// 9 agents with deep bespoke scans (persona file → runtime id)
const BESPOKE = {
  'engineering-code-reviewer.md': { id: 'code-reviewer', report: 'code-reviewer', emoji: '👁️', timeoutMs: 90000, task: 'Scan src/ for per-frame allocations, debt markers, console.log' },
  'testing-performance-benchmarker.md': { id: 'performance-benchmarker', report: 'performance-benchmarker', emoji: '⚡', timeoutMs: 240000, task: 'Real vite build + bundle size audit' },
  'testing-test-automation-engineer.md': { id: 'test-automation-engineer', report: 'test-automation-engineer', emoji: '🧪', timeoutMs: 120000, task: 'node --check every src module' },
  'testing-accessibility-auditor.md': { id: 'accessibility-auditor', report: 'accessibility-auditor', emoji: '♿', timeoutMs: 60000, task: 'Audit index.html + UI for a11y' },
  'engineering-i18n-engineer.md': { id: 'i18n-engineer', report: 'i18n-engineer', emoji: '🌐', timeoutMs: 60000, task: 'Extract hardcoded Kurdish strings' },
  'specialized-codebase-archaeologist.md': { id: 'codebase-archaeologist', report: 'codebase-archaeologist', emoji: '🏺', timeoutMs: 60000, task: 'Import graph + dead code' },
  'security-ai-generated-code-auditor.md': { id: 'security-auditor', report: 'security-auditor', emoji: '🛡️', timeoutMs: 60000, task: 'Static security scan' },
  'specialized-master-plan-architect.md': { id: 'plan-architect', report: 'plan-architect', emoji: '🗺️', timeoutMs: 60000, task: 'PLAN.md progress + critical path' },
  'engineering-git-workflow-master.md': { id: 'git-hygiene', report: 'git-hygiene', emoji: '🌿', timeoutMs: 60000, task: 'Real git hygiene data' },
};

const GROUP_EMOJI = { design: '🎨', engineering: '⚙️', game: '🎮', testing: '🧪', product: '📦', 'project-management': '📅', specialized: '🎯', marketing: '📢', support: '🤝', research: '🔬', security: '🛡️', gis: '🗺️', academic: '📚', blender: '🗿', economy: '💰', technical: '🎭', xr: '🥽', visionos: '🥽', language: '🌍', agents: '🎼', data: '🔐', operations: '🗂️', report: '📤', lsp: '🔎' };
const emojiFor = f => GROUP_EMOJI[f.split('-')[0]] ?? '🤖';

const taskmap = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tools', 'agents', 'taskmap.json'), 'utf8'));
const personaDir = path.join(repoRoot, '.claude', 'agents');
const files = fs.readdirSync(personaDir).filter(f => f.endsWith('.md')).sort();

const defs = files.map(f => {
  const b = BESPOKE[f];
  if (b) return { id: b.id, report: b.report, personaFile: `.claude/agents/${f}`, emoji: b.emoji, task: b.task, timeoutMs: b.timeoutMs, bespoke: true };
  const t = taskmap[f] ?? { focus: 'پشکنینی گشتی ریپۆ', prims: ['stats', 'plan', 'todos'] };
  return { id: f.replace(/\.md$/, ''), report: f.replace(/\.md$/, ''), personaFile: `.claude/agents/${f}`, emoji: emojiFor(f), task: t.focus, timeoutMs: 60000, bespoke: false, taskDef: t };
});

const CONCURRENCY = 12;
const logsDir = path.join(repoRoot, 'tools', 'agents', 'logs');
fs.mkdirSync(logsDir, { recursive: true });
const bus = fs.createWriteStream(path.join(logsDir, 'bus.jsonl'), { flags: 'w' });
const busWrite = o => bus.write(JSON.stringify({ ts: new Date().toISOString(), ...o }) + '\n');

console.log('╔══════════════════════════════════════════════════╗');
console.log(`║  Agency fleet — ${defs.length} real agents · pool ×${CONCURRENCY}`);
console.log('╚══════════════════════════════════════════════════╝');
busWrite({ event: 'boot', agents: defs.length });

const t0 = Date.now();
const queue = [...defs];
const outcomes = new Map();

function runOne(def) {
  return new Promise(resolve => {
    const worker = new Worker(new URL('./worker.mjs', import.meta.url), { workerData: { def, repoRoot } });
    const timer = setTimeout(() => { worker.terminate(); resolve({ ok: false, ms: def.timeoutMs, err: `timeout` }); }, def.timeoutMs);
    worker.on('message', msg => {
      if (msg.type === 'log') { console.log(`  [${def.id}] ${msg.text}`); busWrite({ event: 'log', agent: def.id, text: msg.text }); }
      else if (msg.type === 'done') {
        clearTimeout(timer);
        busWrite({ event: 'done', agent: def.id, ms: msg.ms, sections: msg.sections });
        resolve({ ok: true, ms: msg.ms, sections: msg.sections, report: msg.report });
      } else if (msg.type === 'error') {
        clearTimeout(timer);
        busWrite({ event: 'error', agent: def.id, error: msg.error });
        resolve({ ok: false, ms: 0, err: msg.error.slice(0, 120) });
      }
    });
    worker.on('error', e => { clearTimeout(timer); resolve({ ok: false, ms: 0, err: String(e).slice(0, 120) }); });
  });
}

async function poolWorker() {
  while (queue.length) {
    const def = queue.shift();
    const r = await runOne(def);
    outcomes.set(def.id, { def, r });
    console.log(r.ok
      ? `  ✔ [${def.id}] ${(r.ms / 1000).toFixed(1)}s · ${r.sections} sections → reports/${r.report}`
      : `  ✘ [${def.id}] ${r.err}`);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, poolWorker));
bus.end();

// fleet report
const wall = ((Date.now() - t0) / 1000).toFixed(1);
const okCount = defs.filter(d => outcomes.get(d.id)?.r?.ok).length;
const F = [];
F.push('# 🎭 Agency Fleet — ڕاپۆرتی تەواوی ١٠٠ agent');
F.push('');
F.push(`- بەروار: ${new Date().toISOString()}`);
F.push(`- ئەنجام: **${okCount}/${defs.length}** تەواوبوون لە **${wall}** چرکەدا (pool ×${CONCURRENCY})`);
F.push('- هەر agent ـێک: worker thread ـی جیا + persona ـی ڕاستەقینە لە `.claude/agents/` + ئامرازی ڕاستەقینە');
F.push('');
F.push('| Agent | Persona | کات | بەشەکان | ڕاپۆرت |');
F.push('|---|---|---|---|---|');
for (const d of defs) {
  const o = outcomes.get(d.id);
  const ms = o ? (o.r.ms / 1000).toFixed(1) + 's' : '—';
  const sec = o?.r.ok ? o.r.sections : (o ? 'ERROR: ' + o.r.err : '—');
  F.push(`| ${d.emoji} \`${d.id}\` | ${d.task} | ${ms} | ${sec} | [${d.report}.md](./${d.report}.md) |`);
}
F.push('');
F.push('---');
F.push('*هەموو ژمارەکان لە ئامرازی ڕاستەقینەوە هاتوون (کۆد، git، build) — مێشک: deterministic rules.*');
fs.writeFileSync(path.join(repoRoot, 'tools', 'agents', 'reports', 'fleet.md'), F.join('\n'));

console.log('');
console.log('════════ FLEET SUMMARY ════════');
console.log(`  → ${okCount}/${defs.length} agents completed in ${wall}s · fleet report: tools/agents/reports/fleet.md`);
process.exit(okCount === defs.length ? 0 : 1);
