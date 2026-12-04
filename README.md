# Day Zero

Day Zero is a Forge app for Jira Service Management. It reads support tickets
at medical device and drug companies, spots the ones that may describe an
FDA-reportable event, starts the reporting clock on the day the company became
aware, and records the decision a qualified person makes.

It never decides reportability on its own and never files or sends anything.
It makes sure the right person sees the ticket in time, with the evidence and
the regulation text in front of them.

## Why

Under 21 CFR 803.50(a), a device manufacturer has 30 calendar days to report a
death, a serious injury or a dangerous malfunction, counted from the day any
employee learns of it. Support agents learn of these events first, often
buried in a ticket about something else. FDA warning letters show what happens
when the mention is missed:

- Noah Medical became aware of a complaint on July 24, 2024; FDA received the
  report on January 13, 2025.
  ([warning letter, April 9, 2025](https://www.fda.gov/inspections-compliance-enforcement-and-criminal-investigations/warning-letters/noah-medical-corporation-702414-04092025))
- Next Science became aware of an event on January 26, 2023; the report
  arrived on October 31, 2024.
  ([warning letter, February 21, 2025](https://www.fda.gov/inspections-compliance-enforcement-and-criminal-investigations/warning-letters/next-science-llc-698114-02212025))
- Unomedical's infusion sets leaked during use and caused high blood sugar; the
  firm became aware of four serious injury events and filed none of the
  reports.
  ([warning letter, January 8, 2026](https://www.fda.gov/inspections-compliance-enforcement-and-criminal-investigations/warning-letters/unomedical-device-sa-de-cv-719428-01082026))

## What it does

1. **Screens every new ticket and comment.** A keyword stage runs first and
   costs nothing. Only tickets with warning words go to the AI checks, one
   small prompt per regulation (device harm under 803.50(a)(1), device
   malfunction under 803.50(a)(2), adverse drug experience under 314.80). Each
   prompt contains the verbatim regulation text and must answer through a
   structured tool call.
2. **Leans towards flagging.** The model's probability is blended with the
   keyword score, so a hesitant "no" on a ticket full of injury words still
   goes to a person. If the AI call fails or refuses, the ticket is flagged on
   keyword evidence rather than cleared.
3. **Checks its evidence.** Every quote the model gives is matched against the
   ticket text. Paraphrased or invented quotes are marked as not verified.
4. **Starts the clock on the day of awareness.** That is the day the warning
   words first arrived, which may be a later comment, not the day the ticket
   was opened. Clocks: 30 calendar days (device MDR), 5 work days (device
   5-day report, skipping weekends and federal holidays) and 15 calendar days
   (drug 15-day Alert report). The awareness date can be corrected, with a
   reason, and every change is logged.
5. **Records the decision.** A person records reportable or not reportable,
   their qualified role (physician, nurse, risk manager, biomedical engineer,
   as in 803.20(c)(2)) and the reasoning. "Not reportable" decisions are kept
   with their rationale, as 803.18 requires for MDR event files.
6. **Keeps watch.** An hourly sweep comments on tickets at 7, 3 and 1 days
   left and when a clock is overdue. Every ticket gets a searchable issue
   property, so JQL works:
   `dayzeroState = "awaiting-decision" AND dayzeroDaysLeft <= 7`.
7. **Builds the complaint record.** Device name, date received, lot, serial
   number and UDI found in the ticket are assembled into the fields 21 CFR
   820.35(a) asks for, with gaps listed as still missing.

## Where to find it in Jira

| Place | What it shows |
| --- | --- |
| Issue view, **Day Zero** panel | Status and days left; tabs for Evidence (highlighted warning words, AI checks, regulation quotes), Decide, Record (complaint record and narrative draft) and History |
| Service project sidebar, **Day Zero clocks** | Open clocks for that project, soonest first, plus decided and cleared tickets |
| Apps menu, **Day Zero** | The same across all projects, plus Setup (sample data, settings) and the Accuracy check |
| Rovo chat, **Complaint Investigator** agent | Answers questions about cases and clocks, finds similar complaints, drafts follow-ups and narratives |

## Judge guide

The app needs a Jira site with Jira Service Management and Rovo, such as a
Forge demo site.

1. Install Day Zero with the installation link on the submission page.
2. Open **Apps > Day Zero**, go to the **Setup** tab, choose a service project
   and click **Load 12 sample tickets**. The tickets come from a fictional
   insulin pump maker. Five hide a possible reportable event and seven do not.
3. Wait about a minute, then open the **Open clocks** tab. The flagged tickets
   are listed with their due dates. Sample "Sensor number way off" was phoned
   in 24 days before it was logged, so its clock is nearly out.
4. Open **Replacement overpatch tape**. The request itself is routine; the
   injury appears only in a follow-up comment, and the panel highlights it.
5. On the **Decide** tab, record a decision with a role and a reason. The
   ticket moves to **Decided** and the decision appears in **History**.
6. Open Rovo chat, pick **Complaint Investigator** and try "Which possible
   reportable events are due in the next 7 days?"
7. As a site administrator, open the **Accuracy** tab and click **Run
   accuracy check** to screen the 64 labelled tickets with the live model.

The app uses Forge LLM, which is billed to the developer. Judges pay nothing.

## Accuracy

The labelled set has 64 tickets split into a development half and a held-out
test half. Thirteen reportable tickets are rewritten from public FDA adverse
event narratives. The keyword stage, which decides whether the AI checks run
at all, currently catches 14 of 16 reportable tickets in the held-out half
(88%, 95% interval 64% to 97%). The two misses and the rules for using the
test half are in [docs/evaluation.md](docs/evaluation.md). The full screen,
with the AI checks, is measured on Forge from the Accuracy tab.

## How it is built

```
src/core/       pure logic: keyword lexicon, screening, clocks, case state,
                regulation quotes, prompts, evidence checks, metrics
src/services/   screening, alerts, decisions, samples, accuracy runs, drafts,
                panel and agent data, all with injected dependencies
src/forge/      thin adapters for Jira REST, Forge KVS, Forge LLM and queues
src/frontend/   UI Kit: issue panel and dashboards
src/data/       sample tickets and the labelled set
docs/           saved eCFR text and the evaluation log
```

- The issue trigger only decides whether to screen and queues the work, since
  trigger events can arrive late. A queue consumer runs the screen.
- Regulation quotes in the app are tested word for word against eCFR text
  saved in `docs/regulations/`.
- Resolvers that change data check Jira permissions first. Ticket text is
  treated as untrusted input in every prompt.
- The Rovo agent and the `rovo:mcp` tools share six read-only actions (see
  [docs/mcp.md](docs/mcp.md)). Drafts are returned to the user and never sent.

## Development

Requires Node 22 or 24 and the Forge CLI (`npm install -g @forge/cli`).

```sh
npm install
npm run verify        # unit tests, bundle check, offline Forge lint, keyword eval
forge login           # Atlassian API token
forge register        # replaces the placeholder app id in manifest.yml
forge deploy
forge install         # choose the Jira site
```

`npm run lint:offline` runs the Forge CLI's manifest validator and source
linters without a login. `npm run eval -- --dev` evaluates the keyword stage
on the development half only; use it while changing the lexicon.

## Limitations

- US FDA rules only (21 CFR 803 and 314.80), English tickets only.
- Labels in the evaluation set were set by the author, not by a regulatory
  professional.
- Day Zero is a screening aid. It does not replace a complaint handling
  procedure, and it does not submit eMDR or FAERS reports.
- `app.rovo` metadata, which Atlassian requires for `rovo:mcp` apps from
  January 5, 2027, is in `manifest.yml` but commented out because the current
  Forge CLI schema rejects it.

## License

All rights reserved. Copyright 2026 Franco Miguel Valencia.
