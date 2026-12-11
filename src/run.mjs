/**
 * Runs Gambit for the action: builds the command from the inputs, keeps the reports in a folder,
 * writes the job summary, an error annotation for each limit that was broken, and the outputs.
 * It always ends with 0 once Gambit has run; action.yml fails the step with Gambit's exit code
 * after the reports are uploaded.
 *
 * Plain Node 22.19 or newer, no dependencies. Inputs come in GAMBIT_* environment variables.
 */
import {spawnSync} from 'node:child_process';
import {appendFileSync, mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const env = name => (process.env[name] ?? '').trim();

/** Labels for the job summary. Gambit's own texts are used for everything else. */
const LABELS = {
  en: {
    title: 'Gambit',
    page: 'Page',
    device: 'Device',
    verdict: 'Verdict',
    share: 'Processor time on apps and tags',
    score: 'Speed score',
    devices: {mobile: 'Mobile', desktop: 'Desktop'},
    verdicts: {light: 'Apps are light', heavy: 'Apps are heavy', 'too-heavy': 'Apps are too heavy'},
    budget: 'Budget',
    details: 'Full summary',
    artifact: name => `The HTML and JSON reports are in the \`${name}\` artifact of this run.`,
    failed: code => `Gambit could not finish (exit code ${code}). The log of this step says why.`,
  },
  es: {
    title: 'Gambit',
    page: 'Página',
    device: 'Dispositivo',
    verdict: 'Veredicto',
    share: 'Tiempo de procesador en apps y etiquetas',
    score: 'Velocidad',
    devices: {mobile: 'Móvil', desktop: 'Escritorio'},
    verdicts: {light: 'Las apps pesan poco', heavy: 'Las apps pesan bastante', 'too-heavy': 'Las apps pesan demasiado'},
    budget: 'Límites',
    details: 'Resumen completo',
    artifact: name => `Los informes HTML y JSON están en el artefacto \`${name}\` de esta ejecución.`,
    failed: code => `Gambit no pudo terminar (código de salida ${code}). El registro de este paso dice por qué.`,
  },
};
const VERDICT_ORDER = ['too-heavy', 'heavy', 'light'];
const DEVICES = {mobile: ['--mobile'], desktop: ['--desktop'], both: ['--mobile', '--desktop']};

/** Text from the store, safe in a Markdown table cell: no HTML, no table breaks, no new lines. */
const cell = text =>
  String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\|/g, '\\|')
    .replace(/[`*_[\]]/g, m => `\\${m}`)
    .replace(/\s+/g, ' ');

/** A fenced block that the text inside cannot close. */
function fence(text) {
  const longest = Math.max(2, ...[...text.matchAll(/`+/g)].map(m => m[0].length));
  const marks = '`'.repeat(longest + 1);
  return `${marks}text\n${text}\n${marks}`;
}

/** Escapes a value for a workflow command such as ::error::. */
const command = text => String(text).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');

function output(name, value) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
}

function summary(markdown) {
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
  else process.stdout.write(`${markdown}\n`);
}

/** The arguments for Gambit's command line, or an error message for an input it cannot take. */
export function gambitArgs(inputs, outDir) {
  const urls = inputs.url.split(/\s+/).filter(Boolean);
  if (!urls.length) return {error: 'The url input is empty: give the address of a store or a page.'};
  const device = DEVICES[inputs.device.toLowerCase() || 'mobile'];
  if (!device) return {error: `The device input takes mobile, desktop or both (got "${inputs.device}").`};
  const pages = inputs.pages.toLowerCase();
  if (pages && pages !== 'true' && pages !== 'false') return {error: `The pages input takes true or false (got "${inputs.pages}").`};
  const args = [...urls, ...device, '--json', '--save', 'html,json', '--out', outDir, '--lang', inputs.lang || 'en'];
  if (pages === 'true') args.push('--pages');
  if (inputs.failOn) args.push('--fail-on', inputs.failOn);
  for (const line of inputs.budget.split(/\r?\n/).map(s => s.trim()).filter(Boolean)) args.push('--budget', line);
  return {args};
}

/** The worst verdict among the reports. */
export function worstVerdict(reports) {
  return VERDICT_ORDER.find(v => reports.some(r => r.verdict === v)) ?? '';
}

/** Whether the limits passed on every report: true, false, or '' without limits. */
export function budgetPassed(reports) {
  const checked = reports.filter(r => r.budget);
  if (!checked.length) return '';
  return String(checked.every(r => r.budget.passed));
}

/** The job summary in Markdown: a row per page and device, the budget, then Gambit's own summary. */
export function summaryMarkdown(reports, {lang, artifact, budgetText, terminalText}) {
  const l = LABELS[lang] ?? LABELS.en;
  const worst = worstVerdict(reports);
  const lines = [`## ${l.title}: ${l.verdicts[worst] ?? worst}`, ''];
  lines.push(`| ${l.page} | ${l.device} | ${l.verdict} | ${l.share} | ${l.score} |`, '| --- | --- | --- | --- | --- |');
  for (const r of reports) {
    const score = r.metrics?.performanceScore;
    const share = lang === 'es' ? `${r.totals.appsPercent}\u00a0%` : `${r.totals.appsPercent}%`;
    lines.push(`| ${cell(r.finalUrl ?? r.url)} | ${l.devices[r.formFactor] ?? cell(r.formFactor)} | ${l.verdicts[r.verdict] ?? cell(r.verdict)} | ${share} | ${score ?? '-'} |`);
  }
  if (budgetText) {
    // Gambit's budget section: a title line with the limits ("━━ Budget ━━━ heavy or worse ━━"),
    // then one line for each thing that went over, or one saying all is within.
    const [title = '', ...rest] = budgetText.split('\n');
    const limits = title.split(/━+/).map(s => s.trim()).filter(Boolean)[1];
    lines.push('', `### ${l.budget}`, '');
    if (limits) lines.push(cell(limits), '');
    lines.push(...rest.map(s => s.trim()).filter(Boolean).map(item => `- ${cell(item)}`));
  }
  if (terminalText) lines.push('', '<details>', `<summary>${l.details}</summary>`, '', fence(terminalText), '', '</details>');
  if (artifact) lines.push('', l.artifact(artifact));
  return lines.join('\n');
}

async function main() {
  const inputs = {
    url: env('GAMBIT_URL'),
    pages: env('GAMBIT_PAGES'),
    device: env('GAMBIT_DEVICE'),
    failOn: env('GAMBIT_FAIL_ON'),
    budget: process.env.GAMBIT_BUDGET ?? '',
    lang: env('GAMBIT_LANG') === 'es' ? 'es' : 'en',
  };
  const pkg = env('GAMBIT_PACKAGE');
  const artifact = env('GAMBIT_ARTIFACT');
  const outDir = mkdtempSync(join(process.env.RUNNER_TEMP || process.env.TMPDIR || '.', 'gambit-report-'));

  const built = gambitArgs(inputs, outDir);
  if (built.error) {
    console.log(`::error title=Gambit::${command(built.error)}`);
    output('exit-code', 2);
    return;
  }
  const cli = join(pkg, 'dist', 'cli.js');
  console.log(`gambit ${built.args.join(' ')}`);
  const run = spawnSync(process.execPath, [cli, ...built.args], {stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', maxBuffer: 512 * 1024 * 1024});
  const code = run.status ?? 1;
  output('exit-code', code);
  output('report-dir', outDir);

  let reports = [];
  try {
    const parsed = JSON.parse(run.stdout || 'null');
    reports = parsed ? (Array.isArray(parsed) ? parsed : [parsed]) : [];
  } catch {
    reports = [];
  }
  if (!reports.length) {
    summary(`## Gambit\n\n${(LABELS[inputs.lang] ?? LABELS.en).failed(code)}`);
    return;
  }

  output('verdict', worstVerdict(reports));
  output('passed', budgetPassed(reports));

  // Gambit's own texts, in the report language: its summary without the logo, and the budget.
  const gambit = await import(pathToFileURL(join(pkg, 'dist', 'index.js')).href);
  const terminalText = gambit.renderTerminal?.(reports, {color: false, logo: false, width: 100})?.trim() ?? '';
  const budgetText = reports.some(r => r.budget) ? (gambit.renderBudget?.(reports, {color: false, width: 1000}) ?? '') : '';
  summary(summaryMarkdown(reports, {lang: inputs.lang, artifact, budgetText, terminalText}));

  // One annotation for each limit that was broken, so it shows on the run and the pull request.
  if (budgetText) {
    for (const line of budgetText.split('\n').filter(s => s.includes('✗')).slice(0, 10)) {
      console.log(`::error title=Gambit::${command(line.replace(/^\s*✗\s*/, ''))}`);
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch(error => {
    console.log(`::error title=Gambit::${command(error?.stack ?? error)}`);
    process.exitCode = 1;
  });
}
