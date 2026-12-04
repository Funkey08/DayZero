// Offline evaluation of stage one (the keyword pre-filter) on the labelled set.
//
// The keyword stage decides whether any AI check runs at all, so its recall is
// an upper bound on the whole screen's recall: a reportable ticket with no
// keyword hit is never seen by the model. Precision here is expected to be
// modest; the AI checks and the human decision handle precision.
//
//   npm run eval            dev and test splits
//   npm run eval -- --dev   dev split only (use this while tuning the lexicon)
import { EVAL_SET } from '../src/data/eval-set.js';
import { prefilter } from '../src/core/prefilter.js';
import { selectChecks } from '../src/core/prompts.js';
import { itemToTicket } from '../src/services/accuracy.js';
import { confusion } from '../src/core/metrics.js';

const devOnly = process.argv.includes('--dev');
const pct = (x) => (x === null ? 'n/a' : `${(x * 100).toFixed(0)}%`);

function run(items) {
  return items.map((item) => {
    const pf = prefilter(itemToTicket(item).segments);
    const checks = selectChecks(pf.categories, { device: true, drug: true });
    return { item, predicted: checks.length > 0, label: item.label, checks, terms: [...new Set(pf.hits.map((h) => h.term))] };
  });
}

function report(name, rows) {
  const m = confusion(rows);
  console.log(`\n${name}: ${rows.length} tickets`);
  console.log(`  keyword recall    ${pct(m.recall)}  (${m.tp}/${m.tp + m.fn}; 95% CI ${pct(m.recallCi[0])} to ${pct(m.recallCi[1])})`);
  console.log(`  keyword precision ${pct(m.precision)}  (${m.tp}/${m.tp + m.fp})`);
  console.log(`  routine tickets that need no AI call: ${m.tn}/${m.tn + m.fp}`);
  const misses = rows.filter((r) => r.label && !r.predicted);
  if (misses.length) console.log(`  MISSED: ${misses.map((r) => r.item.id).join(', ')}`);
  return m;
}

const splits = devOnly ? ['dev'] : ['dev', 'test'];
for (const split of splits) report(split, run(EVAL_SET.filter((x) => x.split === split)));
if (!devOnly) report('all', run(EVAL_SET));
