// Entry points referenced by manifest.yml.

import { appDeps, userDeps } from './forge/deps.js';
import { screenIssue } from './services/screening.js';
import { sweepClocks } from './services/alerts.js';
import { evaluateItem } from './services/accuracy.js';
import { caseSummary, listOpenClocks, findSimilar, screenText } from './services/agent.js';
import { draftFollowUp, draftNarrative } from './services/drafts.js';
import { shouldScreen } from './core/settings.js';
import { caseClock } from './core/case.js';
import { statusBadge, legacyLozenge } from './core/present.js';
import { adfToText } from './core/adf.js';
import { APP_MARKER } from './core/ticket.js';

export { handler as resolver } from './resolvers.js';

/* ------------------------------------------------------------------ triggers */

/**
 * avi:jira:created:issue and avi:jira:commented:issue.
 * Trigger events can arrive up to a few minutes late, so the handler only
 * decides whether to screen and queues the work; the consumer does the rest.
 */
export async function onIssueEvent(event) {
  const deps = appDeps();
  const issue = event?.issue;
  if (!issue?.id) return;
  if (event.eventType === 'avi:jira:commented:issue' && adfToText(event.comment?.body).startsWith(APP_MARKER)) return;
  const settings = await deps.repo.getSettings();
  const project = issue.fields?.project ?? {};
  const projectKey = project.key ?? String(issue.key ?? '').split('-')[0];
  let projectType = project.projectTypeKey;
  if (!projectType && settings.projectKeys.length === 0) {
    projectType = await deps.jira.getProjectType(project.id ?? projectKey).catch(() => null);
  }
  if (!shouldScreen({ projectKey, projectType, settings })) return;
  await deps.queue.push({ body: { kind: 'screen', issueId: String(issue.id), reason: event.eventType } });
}

/** Queue consumer: screening jobs and accuracy-check jobs. */
export async function onQueueEvent(event) {
  const body = event?.body ?? {};
  const deps = appDeps();
  try {
    if (body.kind === 'screen') {
      await screenIssue({ issueId: body.issueId, deps, options: { sample: body.sample, awareDaysAgo: body.awareDaysAgo } });
    } else if (body.kind === 'eval') {
      await evaluateItem({ runId: body.runId, itemId: body.itemId, deps });
    }
  } catch (error) {
    // A deleted issue or a lost permission will not fix itself; log and drop.
    if (/\((403|404)\)/.test(String(error?.message))) {
      console.warn(`[dayzero] dropped ${body.kind} job for ${body.issueId ?? body.itemId}: ${error.message}`);
      return;
    }
    throw error;
  }
}

/** Hourly: refresh clocks and leave reminders at the alert thresholds. */
export async function onClockSweep() {
  const result = await sweepClocks({ deps: appDeps() });
  console.log(`[dayzero] clock sweep checked ${result.checked} open cases, sent ${result.alerted} reminders`);
}

/* ------------------------------------------------------ issue context badge */

/** dynamicProperties for jira:issueContext: the status lozenge beside "Day Zero". */
export async function issueContextStatus(payload) {
  const issueId = payload?.extension?.issue?.id;
  if (!issueId) return {};
  const deps = appDeps();
  const [c, settings] = await Promise.all([deps.repo.getCase(String(issueId)), deps.repo.getSettings()]);
  const badge = statusBadge(c, caseClock(c, { timeZone: settings.timeZone, soonDays: settings.soonDays }));
  return { status: { type: 'lozenge', value: { label: badge.label, type: legacyLozenge(badge.tone) } } };
}

/* -------------------------------------------- Rovo agent actions / MCP tools */

const issueKeyFrom = (payload) =>
  String(payload?.issueKey ?? payload?.context?.jira?.issueKey ?? '').trim().toUpperCase();

async function withIssueAccess(payload, fn) {
  const issueKey = issueKeyFrom(payload);
  if (!issueKey) return { error: 'Give an issue key, for example SUP-12.' };
  const deps = userDeps();
  try {
    await deps.jira.getIssueBundle(issueKey); // fails if the user cannot see the issue
  } catch {
    return { error: `Issue ${issueKey} was not found, or you do not have access to it.` };
  }
  return fn(issueKey, deps);
}

export async function actionGetCase(payload) {
  return withIssueAccess(payload, (issueKey, deps) => caseSummary({ issueKey, deps }));
}

export async function actionListOpenClocks(payload) {
  const withinDays = Number(payload?.withinDays ?? 30);
  return { clocks: await listOpenClocks({ withinDays, deps: userDeps() }) };
}

export async function actionFindSimilar(payload) {
  return withIssueAccess(payload, async (issueKey, deps) => ({ similar: await findSimilar({ issueKey, deps }) }));
}

export async function actionScreenText(payload) {
  const text = String(payload?.text ?? '').trim();
  if (!text) return { error: 'Provide the text to screen.' };
  return screenText({ text, deps: userDeps() });
}

export async function actionDraftFollowUp(payload) {
  return withIssueAccess(payload, async (issueKey, deps) => {
    const bundle = await deps.jira.getIssueBundle(issueKey);
    return { draft: await draftFollowUp({ issueId: bundle.id, deps }), note: 'Draft only. Review before sending.' };
  });
}

export async function actionDraftNarrative(payload) {
  return withIssueAccess(payload, async (issueKey, deps) => {
    const bundle = await deps.jira.getIssueBundle(issueKey);
    return { draft: await draftNarrative({ issueId: bundle.id, deps }), note: 'Draft only. A qualified person must review and complete it.' };
  });
}
