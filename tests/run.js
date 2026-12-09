// Structural checks on the workflow, then the Code-node JavaScript executed in plain Node.
// This does NOT run n8n itself: each Code node is run with a minimal $input stub.
const fs = require('fs');
const assert = require('assert');
let passed = 0;
const t = (name, fn) => { fn(); passed++; console.log('ok  ' + name); };
const wf = JSON.parse(fs.readFileSync('workflows/review-request-router.json', 'utf8'));
const runCode = (nodeName, items) => {
  const n = wf.nodes.find((x) => x.name === nodeName);
  return new Function('$input', n.parameters.jsCode)({ all: () => items, first: () => items[0] });
};
const { dueRequests, dueNudges } = require('../src/requests');
const { route, parseRating } = require('../src/router');
const { summarize } = require('../src/summary');
const rows = JSON.parse(fs.readFileSync('samples/visits.json', 'utf8'));
const NOW = '2026-12-10T18:00:00+02:00';
const ids = (a) => a.map((x) => x.visitId).sort();

t('workflow: unique node names and connections that point at real nodes', () => {
  const names = wf.nodes.map((n) => n.name);
  assert.strictEqual(new Set(names).size, names.length);
  for (const [from, v] of Object.entries(wf.connections)) {
    assert.ok(names.includes(from));
    for (const out of v.main) for (const c of out) assert.ok(names.includes(c.node));
  }
});
t('workflow: has a trigger and embeds no credentials', () => {
  assert.ok(wf.nodes.some((n) => /trigger/i.test(n.type)));
  assert.ok(!/"credentials"/.test(JSON.stringify(wf)));
});
t('workflow: every logic node is fed directly by the sample node, so none reads another node\'s output', () => {
  const targets = wf.connections['Sample visits (replace me)'].main[0].map((c) => c.node).sort();
  assert.deepStrictEqual(targets, ['Feedback requests due', 'Route ratings', 'Summary']);
  const fed = Object.values(wf.connections).flatMap((v) => v.main.flat().map((c) => c.node));
  for (const n of targets) assert.strictEqual(fed.filter((x) => x === n).length, 1);
});
const sample = runCode('Sample visits (replace me)', []);
t('sample node returns every row with the pinned clock', () => {
  assert.strictEqual(sample.length, rows.length);
  assert.strictEqual(sample[0].json.now, NOW);
});
t('a request is due only 2 to 24 hours after a finished visit: RV-2001 yes, 1.5h-old RV-2002 and 26h-old RV-2003 no', () => {
  assert.deepStrictEqual(ids(dueRequests(rows, NOW)), ['RV-2001']);
});
t('request text is Arabic for an Arabic patient and English for an English one', () => {
  const a = dueRequests([{ id: 'x', name: 'N', lang: 'ar', serviceAr: 'فينير', status: 'completed', completedAt: '2026-12-10T15:00:00+02:00' }], NOW)[0].text;
  assert.ok(/[\u0600-\u06FF]/.test(a));
  const e = dueRequests([{ id: 'y', name: 'N', lang: 'en', serviceEn: 'cleaning', status: 'completed', completedAt: '2026-12-10T15:00:00+02:00' }], NOW)[0].text;
  assert.ok(!/[\u0600-\u06FF]/.test(e));
});
t('a visit that was cancelled or no-show never gets a request', () => {
  const r = [{ id: 'c', name: 'N', status: 'cancelled', completedAt: '2026-12-10T15:00:00+02:00' }, { id: 'n', name: 'N', status: 'no_show', completedAt: '2026-12-10T15:00:00+02:00' }];
  assert.strictEqual(dueRequests(r, NOW).length, 0);
});
t('one nudge, 24h after the request, only without a rating: RV-2004 only', () => {
  assert.deepStrictEqual(ids(dueNudges(rows, NOW)), ['RV-2004']);
  assert.strictEqual(dueNudges(rows.map((v) => (v.id === 'RV-2004' ? { ...v, nudgedAt: NOW } : v)), NOW).length, 0);
});
t('every rating gets the same public review link offer, unless it was already sent', () => {
  const links = route(rows).filter((a) => a.action === 'review_link');
  assert.deepStrictEqual(ids(links), ['RV-2005', 'RV-2006', 'RV-2009']);
});
t('a rating of 3 or lower also alerts staff once: RV-2006 and RV-2009, not already-alerted RV-2008, not RV-2005 or RV-2007', () => {
  const alerts = route(rows).filter((a) => a.action === 'staff_alert');
  assert.deepStrictEqual(ids(alerts), ['RV-2006', 'RV-2009']);
  assert.ok(alerts.find((a) => a.visitId === 'RV-2006').comment.includes('40 minutes'));
});
t('an unhappy patient is not kept away from the review link', () => {
  const low = route(rows).filter((a) => a.visitId === 'RV-2009').map((a) => a.action).sort();
  assert.deepStrictEqual(low, ['review_link', 'staff_alert']);
});
t('Arabic-Indic digits parse as ratings, and nonsense does not', () => {
  assert.strictEqual(parseRating('٤'), 4);
  assert.strictEqual(parseRating('I give it 5!'), 5);
  assert.strictEqual(parseRating('great'), null);
  assert.strictEqual(parseRating(null), null);
});
t('summary: 6 asked, 5 answered (83.3%), average 3, 3 low', () => {
  const s = summarize(rows);
  assert.strictEqual(s.asked, 6); assert.strictEqual(s.rated, 5);
  assert.strictEqual(s.replyRate, 83.3); assert.strictEqual(s.average, 3); assert.strictEqual(s.low, 3);
});
t('the code nodes, run through the workflow JSON, give the same answers as the modules', () => {
  const items = sample;
  assert.deepStrictEqual(ids(runCode('Feedback requests due', items).map((x) => x.json)), ['RV-2001', 'RV-2004']);
  assert.strictEqual(runCode('Route ratings', items).length, 5);
  assert.strictEqual(runCode('Summary', items)[0].json.replyRate, 83.3);
});
console.log('\n' + passed + ' checks passed');
