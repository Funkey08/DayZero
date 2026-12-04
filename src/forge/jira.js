// Jira REST access for Day Zero.
//
// createJira('app') acts as the app (background screening, sweeps, samples).
// createJira('user') acts as the signed-in user, so reads respect that user's
// Jira permissions; the resolvers use it for every read made on a user's behalf.

import { asApp, asUser, route } from '@forge/api';
import { textToAdf } from '../core/adf.js';

async function json(response, what) {
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`${what} failed (${response.status}): ${body.slice(0, 200)}`);
  }
  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export function createJira(identity = 'app') {
  const client = () => (identity === 'user' ? asUser() : asApp());
  const request = (url, init) => client().requestJira(url, init);
  const send = (url, method, body) =>
    request(url, {
      method,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  return {
    async getIssueBundle(issueIdOrKey) {
      const issue = await json(
        await request(route`/rest/api/3/issue/${issueIdOrKey}?fields=summary,description,created,reporter,project,issuetype,status`, {
          headers: { Accept: 'application/json' },
        }),
        'Reading the issue',
      );
      const comments = await json(
        await request(route`/rest/api/3/issue/${issue.id}/comment?maxResults=100&orderBy=created`, {
          headers: { Accept: 'application/json' },
        }),
        'Reading comments',
      );
      return { id: issue.id, key: issue.key, fields: issue.fields, comments: comments?.comments ?? [] };
    },

    async addInternalComment(issueId, text) {
      // The sd.public.comment property makes the note internal in Jira Service
      // Management; other project types ignore it.
      return json(
        await send(route`/rest/api/3/issue/${issueId}/comment`, 'POST', {
          body: textToAdf(text),
          properties: [{ key: 'sd.public.comment', value: { internal: true } }],
        }),
        'Adding an internal note',
      );
    },

    async addComment(issueId, text) {
      return json(await send(route`/rest/api/3/issue/${issueId}/comment`, 'POST', { body: textToAdf(text) }), 'Adding a comment');
    },

    async setIssueProperty(issueId, value) {
      await json(await send(route`/rest/api/3/issue/${issueId}/properties/dayzero`, 'PUT', value), 'Saving the Day Zero issue property');
    },

    async getIssueProperty(issueId) {
      const response = await request(route`/rest/api/3/issue/${issueId}/properties/dayzero`, { headers: { Accept: 'application/json' } });
      if (response.status === 404) return null;
      return (await json(response, 'Reading the Day Zero issue property'))?.value ?? null;
    },

    async listServiceProjects() {
      const data = await json(
        await request(route`/rest/api/3/project/search?typeKey=service_desk&maxResults=50&orderBy=name`, { headers: { Accept: 'application/json' } }),
        'Listing service projects',
      );
      return (data?.values ?? []).map((p) => ({ id: p.id, key: p.key, name: p.name }));
    },

    async getProjectType(projectIdOrKey) {
      const p = await json(await request(route`/rest/api/3/project/${projectIdOrKey}`, { headers: { Accept: 'application/json' } }), 'Reading the project');
      return p?.projectTypeKey ?? null;
    },

    async createIssue({ projectKey, summary, description }) {
      const meta = await json(
        await request(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`, { headers: { Accept: 'application/json' } }),
        'Reading issue types',
      );
      const types = (meta?.issueTypes ?? meta?.values ?? []).filter((t) => !t.subtask);
      const preferred =
        types.find((t) => /support|problem|incident|service request|question/i.test(t.name)) ?? types.find((t) => /task/i.test(t.name)) ?? types[0];
      if (!preferred) throw new Error(`No issue type available in ${projectKey}.`);
      const created = await json(
        await send(route`/rest/api/3/issue`, 'POST', {
          fields: { project: { key: projectKey }, issuetype: { id: preferred.id }, summary, description: textToAdf(description) },
        }),
        'Creating a sample ticket',
      );
      return { id: created.id, key: created.key };
    },

    async getUserName(accountId) {
      if (!accountId) return 'Unknown user';
      const response = await asApp().requestJira(route`/rest/api/3/user?accountId=${accountId}`, { headers: { Accept: 'application/json' } });
      if (!response.ok) return 'Unknown user';
      const user = await response.json();
      return user?.displayName ?? 'Unknown user';
    },

    async userCan(issueId, permission = 'EDIT_ISSUES') {
      const data = await json(
        await asUser().requestJira(route`/rest/api/3/mypermissions?issueId=${issueId}&permissions=${permission}`, { headers: { Accept: 'application/json' } }),
        'Checking permissions',
      );
      return Boolean(data?.permissions?.[permission]?.havePermission);
    },

    async userIsAdmin() {
      const data = await json(
        await asUser().requestJira(route`/rest/api/3/mypermissions?permissions=ADMINISTER`, { headers: { Accept: 'application/json' } }),
        'Checking permissions',
      );
      return Boolean(data?.permissions?.ADMINISTER?.havePermission);
    },

    async userCanInProject(projectKey, permission = 'CREATE_ISSUES') {
      const data = await json(
        await asUser().requestJira(route`/rest/api/3/mypermissions?projectKey=${projectKey}&permissions=${permission}`, { headers: { Accept: 'application/json' } }),
        'Checking permissions',
      );
      return Boolean(data?.permissions?.[permission]?.havePermission);
    },

    /**
     * Of the given issue ids, the ones the signed-in user can see. Used so that
     * lists built from app storage never reveal issues a user cannot open.
     */
    async visibleIssueIds(ids) {
      const unique = [...new Set(ids.map(String))];
      const visible = new Set();
      for (let i = 0; i < unique.length; i += 100) {
        const batch = unique.slice(i, i + 100);
        let nextPageToken;
        do {
          const data = await json(
            await asUser().requestJira(route`/rest/api/3/search/jql`, {
              method: 'POST',
              headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
              body: JSON.stringify({ jql: `id in (${batch.join(',')})`, fields: ['key'], maxResults: 100, nextPageToken }),
            }),
            'Checking issue access',
          );
          (data?.issues ?? []).forEach((issue) => visible.add(String(issue.id)));
          nextPageToken = data?.nextPageToken;
        } while (nextPageToken);
      }
      return visible;
    },
  };
}
