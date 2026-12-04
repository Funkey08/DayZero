// Forge LLM access. Atlassian hosts the models, so ticket text stays on the
// platform and the app keeps its "Runs on Atlassian" eligibility.

import { chat } from '@forge/llm';

const FALLBACK_MODELS = ['claude-haiku-4-5-20251001', 'claude-sonnet-4-6'];
const RETRYABLE = /(429|rate|timeout|temporar|503|502|overloaded)/i;
const MODEL_PROBLEM = /(model|not found|unsupported|deprecated|retired)/i;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function describe(error) {
  return String(error?.context?.responseText ?? error?.message ?? error);
}

/**
 * chat() with one retry for transient errors and a fallback model if the
 * configured one is unavailable. Moderation blocks are not retried; the
 * screener treats any failure as "flag for a person".
 */
export async function forgeChat(request) {
  const models = [request.model, ...FALLBACK_MODELS.filter((m) => m !== request.model)];
  let lastError;
  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        return await chat({ ...request, model });
      } catch (error) {
        lastError = error;
        const text = describe(error);
        if (RETRYABLE.test(text) && attempt === 0) {
          await sleep(1500);
          continue;
        }
        if (MODEL_PROBLEM.test(text)) break; // try the next model
        throw new Error(text.slice(0, 300));
      }
    }
  }
  throw new Error(describe(lastError).slice(0, 300));
}
