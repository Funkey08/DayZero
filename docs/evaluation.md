# Evaluation log

This file records every run against the held-out test split, in order. The
test split is only useful while nobody tunes against it, so each entry says
what was known when it ran, and nothing below an entry was changed to improve
that entry's numbers.

## How the labelled set was built

`src/data/eval-set.js` holds 64 tickets: 32 that a careful screener should send
to a qualified person and 32 that should not reach one. Labels follow 21 CFR
803.3, 803.50 and 314.80 and were set by the author, not by a regulatory
professional.

| Category | Reportable | Count |
| --- | --- | --- |
| Device harm (injury or death may be linked to the device) | yes | 14 |
| Device malfunction that could cause serious harm if it recurred | yes | 12 |
| Adverse drug experience | yes | 6 |
| Routine requests (billing, shipping, how-to) | no | 16 |
| Hard negatives (warning words used figuratively, unrelated hospital stays, alarms that worked) | no | 16 |

Thirteen reportable tickets are rewritten in a customer's voice from public
FDA MAUDE adverse event narratives (openFDA device event API); each keeps its
MDR report key in `source`. The rest were written for the set. Products are
fictional.

Each category is split evenly into `dev` (32 tickets) and `test` (32 tickets).
The set was committed (52efa79) before any keyword change it prompted.

## Stage one: keyword pre-filter (offline)

The keyword stage decides whether any AI check runs, so its recall caps the
recall of the whole screen. A reportable ticket with no keyword hit is never
seen by the model. Run it with `npm run eval`.

### Dev split, before tuning (commit 52efa79)

Recall 13 of 16. Missed dz-017 (an app showing "2.0 units" while 20 were
delivered), dz-021 (a basal rate that changed to 1.5 instead of 0.15) and
dz-031 ("thoughts of hurting myself").

Fix (49a30fc): readings and doses with decimals, rates that changed on their
own, "instead of" with a number, and self-harm phrasing. Dev recall rose to
16 of 16 with precision 16 of 19.

### Test split, first and only run so far (2026-12-04, commit 49a30fc)

| Split | Recall | 95% CI (Wilson) | Precision | Routine tickets cleared with no AI call |
| --- | --- | --- | --- | --- |
| dev | 16/16 (100%) | 81% to 100% | 16/19 | 13/16 |
| test | 14/16 (88%) | 64% to 97% | 14/19 | 11/16 |
| all | 30/32 (94%) | 80% to 98% | 30/38 | 24/32 |

Missed on test:

- dz-020: "All week the sensor has been about 100 higher than my fingersticks.
  I nearly dosed insulin off the sensor number before checking." The reading
  pattern expects a stated value followed by "but", so a relative comparison
  ("higher than my fingersticks") slips through.
- dz-032: "Vexa has not worked at all this month." Lack of effect counts as an
  adverse drug experience under 314.80(a), and the lexicon has no pattern for
  it.

These two misses are left in place. Fixing them now would make the test split
part of the tuning data, and the 88% figure would stop meaning anything. The
next lexicon change should come with a fresh held-out set written before the
change.

## Stage two: AI checks (on Forge)

The full two-stage screen runs only on Forge, because Forge LLM is not
available outside it. An administrator starts it from Day Zero, Accuracy tab,
**Run accuracy check**; results appear there with recall and precision for
each split, misses, false alarms and token use. No run has been recorded yet.
