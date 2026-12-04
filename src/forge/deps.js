// Wires the services to the real Forge platform.

import { Queue } from '@forge/events';
import { createRepo } from '../services/repo.js';
import { kvsStore } from './kvs-store.js';
import { createJira } from './jira.js';
import { forgeChat } from './llm.js';

export const SCREEN_QUEUE = 'dz-screen';

const queue = new Queue({ key: SCREEN_QUEUE });
const repo = createRepo(kvsStore);

/** Dependencies for background work (triggers, queue consumer, scheduled sweep). */
export function appDeps() {
  return { jira: createJira('app'), repo, queue, chat: forgeChat, now: () => new Date() };
}

/**
 * Dependencies for work done on a signed-in user's behalf: reads go through
 * the user's own permissions; writes the app makes afterwards (notes, issue
 * properties) use the app identity.
 */
export function userDeps() {
  const asUserJira = createJira('user');
  const asAppJira = createJira('app');
  const jira = {
    ...asAppJira,
    getIssueBundle: asUserJira.getIssueBundle,
    listServiceProjects: asUserJira.listServiceProjects,
    userCan: asUserJira.userCan,
    userIsAdmin: asUserJira.userIsAdmin,
    userCanInProject: asUserJira.userCanInProject,
    visibleIssueIds: asUserJira.visibleIssueIds,
  };
  return { jira, repo, queue, chat: forgeChat, now: () => new Date() };
}
