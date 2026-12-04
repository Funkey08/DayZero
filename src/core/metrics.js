// Evaluation metrics for the labelled ticket set.

/**
 * @param {{ label: boolean, predicted: boolean }[]} rows
 */
export function confusion(rows) {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  for (const r of rows) {
    if (r.label && r.predicted) tp += 1;
    else if (r.label && !r.predicted) fn += 1;
    else if (!r.label && r.predicted) fp += 1;
    else tn += 1;
  }
  const rate = (a, b) => (b === 0 ? null : a / b);
  const recall = rate(tp, tp + fn);
  const precision = rate(tp, tp + fp);
  const f1 = recall != null && precision != null && recall + precision > 0 ? (2 * recall * precision) / (recall + precision) : null;
  return {
    n: rows.length,
    tp,
    fp,
    tn,
    fn,
    recall,
    precision,
    specificity: rate(tn, tn + fp),
    f1,
    recallCi: wilson(tp, tp + fn),
  };
}

/** Wilson score interval for a binomial proportion (95% by default). */
export function wilson(successes, total, z = 1.959963984540054) {
  if (total === 0) return [null, null];
  const p = successes / total;
  const denom = 1 + (z * z) / total;
  const centre = (p + (z * z) / (2 * total)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total))) / denom;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}
