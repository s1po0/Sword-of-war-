#!/usr/bin/env node
// Orchestrator: spawns each agent as its own worker thread, streams logs, enforces timeouts.
// Usage: node tools/agents/run.mjs [--only id1,id2]
import { Worker } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const defs = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tools', 'agents', 'agents.def.json'), 'utf8')).agents;

const argIdx = process.argv.indexOf('--only');
const only = argIdx > -1 ? process.argv[argIdx + 1].split(',') : null;
const chosen = only ? defs.filter(d => only.includes(d.id)) : defs;

const logsDir = path.join(repoRoot, 'tools', 'agents', 'logs');
fs.mkdirSync(logsDir, { recursive: true });
const bus = fs.createWriteStream(path.join(logsDir, 'bus.jsonl'), { flags: 'w' });
const busWrite = obj => bus.write(JSON.stringify({ ts: new Date().toISOString(), ...obj }) + '\n');

console.log(`╔══════════════════════════════════════════════════╗`);
console.log(`║  Agency runtime — ${chosen.length} real agents spawning…`);
console.log(`╚══════════════════════════════════════════════════╝`);

busWrite({ event: 'boot', agents: chosen.map(d => d.id) });
const t0 = Date.now();

const results = await Promise.allSettled(chosen.map(def => new Promise((resolve, reject) => {
  const worker = new Worker(new URL('./worker.mjs', import.meta.url), { workerData: { def, repoRoot } });
  const timer = setTimeout(() => {
    worker.terminate();
    reject(new Error(`timeout after ${def.timeoutMs}ms`));
  }, def.timeoutMs);

  worker.on('message', msg => {
    if (msg.type === 'log') {
      console.log(`  [${def.id}] ${msg.text}`);
      busWrite({ event: 'log', agent: msg.id, text: msg.text });
    } else if (msg.type === 'finding') {
      busWrite({ event: 'finding', agent: msg.id, finding: msg.finding });
    } else if (msg.type === 'done') {
      clearTimeout(timer);
      console.log(`  ✔ [${msg.id}] report → ${msg.reportPath} (${(msg.ms / 1000).toFixed(1)}s)`);
      busWrite({ event: 'done', agent: msg.id, report: msg.reportPath, ms: msg.ms });
      resolve(msg);
    } else if (msg.type === 'error') {
      clearTimeout(timer);
      busWrite({ event: 'error', agent: msg.id, error: msg.error });
      reject(new Error(msg.error));
    }
  });
  worker.on('error', e => { clearTimeout(timer); reject(e); });
  worker.on('exit', code => { if (code !== 0) { clearTimeout(timer); reject(new Error(`exit ${code}`)); } });
})));

bus.end();
const wall = ((Date.now() - t0) / 1000).toFixed(1);
console.log('');
console.log('════════ SUMMARY ════════');
let ok = 0;
for (let i = 0; i < chosen.length; i++) {
  const r = results[i];
  const def = chosen[i];
  if (r.status === 'fulfilled') { ok++; console.log(`  ✔ ${def.id.padEnd(26)} ${(r.value.ms / 1000).toFixed(1)}s`); }
  else console.log(`  ✘ ${def.id.padEnd(26)} ${String(r.reason?.message || r.reason).slice(0, 60)}`);
}
console.log(`  → ${ok}/${chosen.length} agents completed in ${wall}s · reports: tools/agents/reports/ · bus: tools/agents/logs/bus.jsonl`);
process.exit(ok === chosen.length ? 0 : 1);
