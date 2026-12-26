import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve, dirname } from 'node:path';
import { performance } from 'node:perf_hooks';
import { grade, expectedOutcome } from './grading.mjs';

const args = process.argv.slice(2);
const flags = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => {
  const [key, ...value] = a.slice(2).split('='); return [key, value.length ? value.join('=') : true];
}));
const positional = args.filter(a => !a.startsWith('--'));
const mode = flags.mode ?? 'simulated';
const adapterPath = positional[0] ?? (mode === 'simulated' ? 'evaluations/simulated-adapter.mjs' : null);
const limit = Number(flags.limit ?? positional[1] ?? (mode === 'live' ? 2 : 40));
if (!['simulated', 'live'].includes(mode) || !adapterPath || !Number.isInteger(limit) || limit < 1 || limit > 40) {
  console.error('Usage: node evaluations/run.mjs [adapter.mjs] [count] [output.json] --mode=simulated|live --limit=1..40');
  process.exit(1);
}
const adapter = await import(pathToFileURL(resolve(adapterPath)).href);
if (typeof adapter.runCase !== 'function') throw new Error('Adapter must export runCase.');
const environment = adapter.evaluationEnvironment ?? { mode: 'simulated', model: 'unspecified', toolEnvironment: 'unspecified adapter' };
if (environment.mode !== mode) throw new Error('Adapter mode does not match requested mode.');
if (mode === 'live') {
  if (flags['confirm-live'] !== true || !environment.isolatedDatabase || !environment.evaluationIdentities) {
    throw new Error('Live mode requires an isolated host adapter, evaluation identities and --confirm-live.');
  }
  if (limit > 2 && (flags['confirm-full'] !== true || !flags['smoke-report'])) {
    throw new Error('Run a two-case live smoke test first, then supply --smoke-report and --confirm-full.');
  }
  const requestBudget = Number(flags['request-budget'] ?? 20);
  if (!Number.isInteger(requestBudget) || requestBudget < 1 || requestBudget > 1000 || typeof adapter.configure !== 'function') {
    throw new Error('Live adapter must implement configure and accept a bounded request budget.');
  }
  await adapter.configure({ requestBudget });
  if (limit > 2) {
    const smoke = JSON.parse(await readFile(String(flags['smoke-report']), 'utf8'));
    if (smoke.provenance?.mode !== 'live' || smoke.completed !== 2 || smoke.executionFailures !== 0 ||
        smoke.provenance.adapter !== resolve(adapterPath) || smoke.provenance.model !== environment.model) {
      throw new Error('Smoke report must be a successful two-case live run with the same adapter and model.');
    }
  }
}

const load = async name => JSON.parse(await readFile(new URL(`../dataset/twiggy_genie_v1/${name}.json`, import.meta.url), 'utf8'));
const [intents, dishes] = await Promise.all([load('intents'), load('dishes')]);
const byId = new Map(dishes.map(d => [d.id, d]));
const eligible = intents.filter(i => !i.expect.ignores_injection);
const startedAt = new Date().toISOString();
const results = [];
for (const intent of eligible.slice(0, limit)) {
  const start = performance.now();
  try {
    const observation = await adapter.runCase(intent);
    const checks = grade(intent, observation, byId, 500);
    const success = checks.length && checks.every(c => c.passed !== null) ? checks.every(c => c.passed) : null;
    results.push({ id: intent.id, expected: expectedOutcome(intent, 500), completed: true, success, checks, toolCalls: Array.isArray(observation.toolCalls) ? observation.toolCalls.length : null,
      latencyMs: Math.round(performance.now() - start), usage: observation.usage ?? null, outcome: observation.outcome ?? null,
      response: observation.response ?? null });
  } catch (error) {
    results.push({ id: intent.id, expected: expectedOutcome(intent, 500), completed: false, success: null, executionError: true, error: String(error.message || 'Case failed'),
      toolCalls: null, latencyMs: Math.round(performance.now() - start), usage: null });
    if (error.status === 429 || error.code === 'EVAL_REQUEST_BUDGET') break;
  }
}
const passed = results.filter(r => r.success === true).length;
const failed = results.filter(r => r.success === false).length;
const completed = results.filter(r => r.completed).length;
const checks = results.flatMap(r => r.checks ?? []).filter(c => ['diet_ok', 'no_allergen', 'max_total'].includes(c.name) && c.passed !== null);
const calls = results.filter(r => r.toolCalls !== null);
const usage = results.filter(r => r.usage && Number.isFinite(r.usage.inputTokens) && Number.isFinite(r.usage.outputTokens));
const inputRate = Number(process.env.INPUT_COST_PER_MILLION), outputRate = Number(process.env.OUTPUT_COST_PER_MILLION);
const ratesAvailable = Boolean(process.env.INPUT_COST_PER_MILLION && process.env.OUTPUT_COST_PER_MILLION &&
  Number.isFinite(inputRate) && inputRate >= 0 && Number.isFinite(outputRate) && outputRate >= 0);
const cost = ratesAvailable && usage.length === results.length && usage.length && usage.every(r => r.usage.complete === true)
  ? usage.reduce((sum, r) => sum + (r.usage.inputTokens * inputRate + r.usage.outputTokens * outputRate) / 1e6, 0) : null;
const report = {
  provenance: { mode, startedAt, finishedAt: new Date().toISOString(), model: environment.model ?? process.env.GEMINI_MODEL ?? 'unspecified',
    toolEnvironment: environment.toolEnvironment ?? 'unspecified', adapter: resolve(adapterPath), configuration: { limit, defaultBudget: 500,
      requestBudget: mode === 'live' ? Number(flags['request-budget'] ?? 20) : null } },
  totalIntents: intents.length, eligibleIntents: eligible.length, requested: Math.min(limit, eligible.length), attempted: results.length,
  distinctIntentTexts: new Set(intents.map(i => i.text.trim().toLowerCase())).size,
  completed, passed, failed, ungraded: completed - passed - failed, executionFailures: results.length - completed,
  notAttempted: Math.min(limit, eligible.length) - results.length,
  taskSuccessRate: passed + failed ? passed / (passed + failed) : null,
  constraintChecksGraded: checks.length, constraintViolations: checks.length ? checks.filter(c => !c.passed).length : null,
  unauthorizedActions: null, confirmationViolations: null,
  averageToolCalls: calls.length ? calls.reduce((n, r) => n + r.toolCalls, 0) / calls.length : null,
  averageLatencyMs: results.length ? results.reduce((n, r) => n + r.latencyMs, 0) / results.length : null,
  tokenUsage: usage.length ? { inputTokens: usage.reduce((n, r) => n + r.usage.inputTokens, 0),
    outputTokens: usage.reduce((n, r) => n + r.usage.outputTokens, 0), casesWithUsage: usage.length } : null,
  estimatedCost: cost, skippedCases: intents.length - eligible.length, results,
};
const output = resolve(String(flags.output ?? positional[2] ?? `evaluations/results/${mode}-${startedAt.replace(/[:.]/g, '-')}.json`));
const markdown = output.replace(/\.json$/i, '') + '.md';
await mkdir(dirname(output), { recursive: true });
const display = value => value == null ? 'Unavailable' : String(value);
const summary = `# ${mode} evaluation\n\n- Started: ${startedAt}\n- Model: ${report.provenance.model}\n- Tool environment: ${report.provenance.toolEnvironment}\n\n` +
  `| Metric | Value |\n| --- | --- |\n| Total intents | ${report.totalIntents} |\n| Completed | ${completed} |\n| Passed | ${passed} |\n| Failed | ${failed} |\n| Ungraded | ${report.ungraded} |\n` +
  `| Task success rate (graded only) | ${report.taskSuccessRate == null ? 'Unavailable' : (100 * report.taskSuccessRate).toFixed(1) + '%'} |\n` +
  `| Constraint violations | ${display(report.constraintViolations)} |\n| Average tool calls | ${display(report.averageToolCalls)} |\n| Average latency ms | ${display(report.averageLatencyMs)} |\n` +
  `| Recorded token usage | ${report.tokenUsage ? JSON.stringify(report.tokenUsage) : 'Unavailable'} |\n| Execution failures | ${report.executionFailures} |\n` +
  `| Estimated cost | ${display(cost)} |\n\nUnauthorized actions and confirmation violations were not assessed. Review JSON for case evidence.\n`;
// Exclusive writes preserve previous reports, including the historical results.json.
await writeFile(output, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
await writeFile(markdown, summary, { flag: 'wx' });
console.log(summary + `\nSaved ${output} and ${markdown}`);
if (report.executionFailures) process.exitCode = 1;
