// App settings with safe defaults. Stored once per installation.
import { DEFAULT_MODEL } from './prompts.js';

export const DEFAULT_SETTINGS = {
  packs: { device: true, drug: false },
  timeZone: 'America/New_York',
  projectKeys: [], // empty means every service project
  soonDays: 7,
  alertDays: [7, 3, 1],
  commentOnFlag: true,
  model: DEFAULT_MODEL,
};

function validTimeZone(tz) {
  if (typeof tz !== 'string' || !tz) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Whether an issue event from this project should be screened.
 * An explicit project list wins; otherwise every service project is screened.
 */
export function shouldScreen({ projectKey, projectType, settings }) {
  const keys = settings?.projectKeys ?? [];
  if (keys.length > 0) return keys.includes(String(projectKey ?? '').toUpperCase());
  return projectType === 'service_desk';
}

export function mergeSettings(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const packs = { ...DEFAULT_SETTINGS.packs, ...(s.packs ?? {}) };
  if (!packs.device && !packs.drug) packs.device = true;
  const projectKeys = Array.isArray(s.projectKeys)
    ? [...new Set(s.projectKeys.map((k) => String(k).trim().toUpperCase()).filter(Boolean))]
    : DEFAULT_SETTINGS.projectKeys;
  const alertDays = Array.isArray(s.alertDays)
    ? [...new Set(s.alertDays.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 30))].sort((a, b) => b - a)
    : DEFAULT_SETTINGS.alertDays;
  const soonDays = Number.isInteger(Number(s.soonDays)) && Number(s.soonDays) >= 0 ? Number(s.soonDays) : DEFAULT_SETTINGS.soonDays;
  return {
    packs: { device: Boolean(packs.device), drug: Boolean(packs.drug) },
    timeZone: validTimeZone(s.timeZone) ? s.timeZone : DEFAULT_SETTINGS.timeZone,
    projectKeys,
    soonDays,
    alertDays,
    commentOnFlag: s.commentOnFlag === undefined ? DEFAULT_SETTINGS.commentOnFlag : Boolean(s.commentOnFlag),
    model: typeof s.model === 'string' && s.model ? s.model : DEFAULT_SETTINGS.model,
  };
}
