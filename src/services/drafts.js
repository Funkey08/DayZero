// AI drafts for a person to edit: a follow-up message to the customer asking
// for missing facts, and an event narrative for the report. Drafts are never
// sent or filed automatically.

import { toTicket } from '../core/ticket.js';
import { buildFollowUpRequest, buildNarrativeRequest } from '../core/prompts.js';

function textOf(response) {
  const content = response?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) return content.map((p) => p?.text ?? '').join('').trim();
  return '';
}

async function context(issueId, deps) {
  const bundle = await deps.jira.getIssueBundle(issueId);
  const ticket = toTicket(bundle);
  const caseData = (await deps.repo.getCase(bundle.id)) ?? { missing: [], product: '', pathway: null };
  return { ticket, caseData };
}

async function run(request, deps) {
  try {
    const text = textOf(await deps.chat(request));
    if (!text) throw new Error('empty draft');
    return text;
  } catch (error) {
    throw new Error(`The AI draft could not be generated (${String(error?.message ?? error).slice(0, 120)}). Try again, or write it by hand.`);
  }
}

export async function draftFollowUp({ issueId, deps }) {
  const { ticket, caseData } = await context(issueId, deps);
  const missing = caseData.missing?.length
    ? caseData.missing
    : ['date of the event', 'what happened to the patient and any treatment given', 'device serial or lot number'];
  return run(buildFollowUpRequest({ ...caseData, missing }, ticket), deps);
}

export async function draftNarrative({ issueId, deps }) {
  const { ticket, caseData } = await context(issueId, deps);
  return run(buildNarrativeRequest(caseData, ticket), deps);
}
