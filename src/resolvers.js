// Resolver functions called by the UI Kit frontends through invoke().
// Every function that changes data checks that the signed-in user can edit
// the issue (or administer Jira, for settings and sample data) before acting.

import Resolver from '@forge/resolver';
import { userDeps } from './forge/deps.js';
import { getPanelData } from './services/panel.js';
import { screenIssue } from './services/screening.js';
import { decide, changeAwareness, flagIssue, submitReport, postComplaintRecord } from './services/decisions.js';
import { draftFollowUp, draftNarrative } from './services/drafts.js';
import { listCaseRows } from './services/cases.js';
import { loadSamples } from './services/samples.js';
import { startAccuracyRun, accuracyReport } from './services/accuracy.js';
import { SAMPLE_TICKETS } from './data/samples.js';
import { EVAL_SET } from './data/eval-set.js';

const resolver = new Resolver();

class UserError extends Error {}

/** Wraps a resolver so errors come back as { error } instead of an opaque failure. */
function define(name, fn) {
  resolver.define(name, async (request) => {
    try {
      return { ok: true, data: await fn(request) };
    } catch (error) {
      console.error(`[dayzero] ${name} failed`, error);
      const message = error instanceof UserError || /rationale|outcome|role|reason|pathway|valid|report number|Only a case/i.test(error?.message ?? '')
        ? error.message
        : `Something went wrong: ${String(error?.message ?? error).slice(0, 200)}`;
      return { ok: false, error: message };
    }
  });
}

async function currentUser(context, deps) {
  const accountId = context?.accountId;
  if (!accountId) throw new UserError('Sign in to use Day Zero.');
  return { accountId, name: await deps.jira.getUserName(accountId) };
}

function issueIdFrom(payload, context) {
  const id = payload?.issueId ?? context?.extension?.issue?.id;
  if (!id) throw new UserError('No issue in context.');
  return String(id);
}

async function requireEdit(issueId, deps) {
  if (!(await deps.jira.userCan(issueId, 'EDIT_ISSUES'))) {
    throw new UserError('You need permission to edit this issue to change its Day Zero record.');
  }
}

async function requireAdmin(deps) {
  if (!(await deps.jira.userIsAdmin())) throw new UserError('Only Jira administrators can change Day Zero settings.');
}

define('getPanel', async ({ payload, context }) => {
  const deps = userDeps();
  const issueId = issueIdFrom(payload, context);
  const data = await getPanelData({ issueId, deps });
  return { ...data, canEdit: await deps.jira.userCan(issueId, 'EDIT_ISSUES') };
});

define('screenNow', async ({ payload, context }) => {
  const deps = userDeps();
  const issueId = issueIdFrom(payload, context);
  await requireEdit(issueId, deps);
  await screenIssue({ issueId, deps });
  return { ...(await getPanelData({ issueId, deps })), canEdit: true };
});

const caseAction = (name, service) =>
  define(name, async ({ payload, context }) => {
    const deps = userDeps();
    const issueId = issueIdFrom(payload, context);
    await requireEdit(issueId, deps);
    const user = await currentUser(context, deps);
    const result = await service({ issueId, input: payload?.input ?? {}, user, deps });
    return { result, panel: { ...(await getPanelData({ issueId, deps })), canEdit: true } };
  });

caseAction('decide', decide);
caseAction('setAwareness', changeAwareness);
caseAction('flag', flagIssue);
caseAction('submit', submitReport);
caseAction('postComplaint', postComplaintRecord);

define('draftFollowUp', async ({ payload, context }) => {
  const deps = userDeps();
  const issueId = issueIdFrom(payload, context);
  await requireEdit(issueId, deps);
  return { text: await draftFollowUp({ issueId, deps }) };
});

define('draftNarrative', async ({ payload, context }) => {
  const deps = userDeps();
  const issueId = issueIdFrom(payload, context);
  await requireEdit(issueId, deps);
  return { text: await draftNarrative({ issueId, deps }) };
});

define('listCases', async ({ payload, context }) => {
  const deps = userDeps();
  const projectKey = payload?.projectKey ?? context?.extension?.project?.key ?? null;
  return listCaseRows({ view: payload?.view ?? 'open', projectKey: payload?.allProjects ? null : projectKey, deps });
});

define('getSetup', async () => {
  const deps = userDeps();
  const [settings, projects, sampleRun, isAdmin] = await Promise.all([
    deps.repo.getSettings(),
    deps.jira.listServiceProjects(),
    deps.repo.getSampleRun(),
    deps.jira.userIsAdmin(),
  ]);
  return {
    settings,
    projects,
    sampleRun,
    isAdmin,
    sampleCount: SAMPLE_TICKETS.length,
    evalCount: EVAL_SET.length,
    evalFromFda: EVAL_SET.filter((x) => x.source.startsWith('openFDA')).length,
  };
});

define('saveSettings', async ({ payload }) => {
  const deps = userDeps();
  await requireAdmin(deps);
  return deps.repo.saveSettings(payload?.settings ?? {});
});

define('loadSamples', async ({ payload }) => {
  const deps = userDeps();
  const projectKey = String(payload?.projectKey ?? '').trim();
  if (!projectKey) throw new UserError('Choose a service project for the sample tickets.');
  const allowed = (await deps.jira.userIsAdmin()) || (await deps.jira.userCanInProject(projectKey, 'CREATE_ISSUES'));
  if (!allowed) throw new UserError('You need permission to create issues in that project.');
  // Samples are created by the app, so the issue-created trigger ignores them
  // (ignoreSelf) and the queue screens each one exactly once.
  return loadSamples({ projectKey, deps });
});

define('startAccuracy', async () => {
  const deps = userDeps();
  await requireAdmin(deps);
  return startAccuracyRun({ deps });
});

define('accuracyReport', async () => accuracyReport({ deps: userDeps() }));

export const handler = resolver.getDefinitions();
