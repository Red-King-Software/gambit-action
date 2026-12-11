import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {budgetPassed, gambitArgs, summaryMarkdown, worstVerdict} from '../src/run.mjs';

const inputs = (extra = {}) => ({url: 'yourstore.com', pages: 'false', device: 'mobile', failOn: '', budget: '', lang: 'en', ...extra});

describe('the command line', () => {
  it('measures on mobile, prints the JSON and saves HTML and JSON', () => {
    assert.deepEqual(gambitArgs(inputs(), '/tmp/out').args, ['yourstore.com', '--mobile', '--json', '--save', 'html,json', '--out', '/tmp/out', '--lang', 'en']);
  });

  it('takes several pages, both devices, the limits and one budget per line', () => {
    const {args} = gambitArgs(inputs({url: 'yourstore.com\n yourstore.com/products/mug ', device: 'both', pages: 'TRUE', failOn: 'heavy', budget: 'time=1s,data=500kb\n\nshare=25%\n', lang: 'es'}), 'out');
    assert.deepEqual(args, [
      'yourstore.com', 'yourstore.com/products/mug', '--mobile', '--desktop', '--json', '--save', 'html,json', '--out', 'out', '--lang', 'es',
      '--pages', '--fail-on', 'heavy', '--budget', 'time=1s,data=500kb', '--budget', 'share=25%',
    ]);
  });

  it('refuses inputs it cannot pass on', () => {
    assert.match(gambitArgs(inputs({url: ' '}), 'out').error, /url input is empty/);
    assert.match(gambitArgs(inputs({device: 'tablet'}), 'out').error, /mobile, desktop or both/);
    assert.match(gambitArgs(inputs({pages: 'yes'}), 'out').error, /true or false/);
  });
});

const report = (extra = {}) => ({
  url: 'https://yourstore.com/',
  finalUrl: 'https://yourstore.com/',
  formFactor: 'mobile',
  verdict: 'heavy',
  totals: {appsPercent: 31},
  metrics: {performanceScore: 48},
  ...extra,
});

describe('the outputs', () => {
  it('gives the worst verdict and whether the limits passed', () => {
    assert.equal(worstVerdict([report({verdict: 'light'}), report({verdict: 'too-heavy'}), report()]), 'too-heavy');
    assert.equal(worstVerdict([]), '');
    assert.equal(budgetPassed([report()]), '');
    assert.equal(budgetPassed([report({budget: {passed: true}}), report({budget: {passed: false}})]), 'false');
    assert.equal(budgetPassed([report({budget: {passed: true}})]), 'true');
  });
});

describe('the job summary', () => {
  it('has a row per page and device, the budget and the full summary', () => {
    const md = summaryMarkdown([report(), report({formFactor: 'desktop', verdict: 'light', totals: {appsPercent: 12}, metrics: {performanceScore: 81}})], {
      lang: 'en',
      artifact: 'gambit-report',
      budgetText: '━━ Budget ━━━━━━ heavy or worse · time ≤ 1 s ━━\n  ✗ Klaviyo is heavy: 600 ms of processor time and 20 KB.',
      terminalText: 'Verdict\n  ! Apps are heavy',
    });
    assert.match(md, /^## Gambit: Apps are heavy\n/);
    assert.match(md, /\| https:\/\/yourstore\.com\/ \| Mobile \| Apps are heavy \| 31% \| 48 \|/);
    assert.match(md, /\| Desktop \| Apps are light \| 12% \| 81 \|/);
    assert.match(md, /### Budget\n\nheavy or worse · time ≤ 1 s\n\n- ✗ Klaviyo is heavy: 600 ms of processor time and 20 KB\./);
    assert.match(md, /<details>\n<summary>Full summary<\/summary>\n\n```text\nVerdict\n {2}! Apps are heavy\n```\n\n<\/details>/);
    assert.match(md, /in the `gambit-report` artifact/);
  });

  it('is in Spanish with lang es', () => {
    const md = summaryMarkdown([report()], {lang: 'es', artifact: '', budgetText: '', terminalText: ''});
    assert.match(md, /^## Gambit: Las apps pesan bastante/);
    assert.match(md, /\| Móvil \| Las apps pesan bastante \| 31 % \| 48 \|/);
    assert.doesNotMatch(md, /artefacto|<details>|Límites/);
  });

  it('keeps text from the store from breaking the table or adding HTML', () => {
    const md = summaryMarkdown([report({finalUrl: 'https://x.test/a|b<script>`x`'})], {lang: 'en', artifact: '', budgetText: '', terminalText: 'a ``` b'});
    assert.match(md, /\| https:\/\/x\.test\/a\\\|b&lt;script&gt;\\`x\\` \|/);
    assert.match(md, /````text\na ``` b\n````/);
  });
});
