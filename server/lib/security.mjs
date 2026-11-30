export class HttpError extends Error { constructor(status, code) { super(code); this.status = status; } }
export const fail = (status, code) => { throw new HttpError(status, code); };
export const id = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(value);
export function exact(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k => !keys.includes(k))) fail(400, 'INVALID_FIELDS');
}
export function text(value, max = 2000) { if (typeof value !== 'string' || !value.trim() || value.length > max) fail(400, 'INVALID_TEXT'); return value.trim(); }
export function requireStudent(token) {
  if (!token?.uid || token.email_verified !== true || token.firebase?.sign_in_provider !== 'google.com') fail(403, 'VERIFIED_GOOGLE_REQUIRED');
}
export function requireOwner(token, binding) {
  requireStudent(token);
  if (!binding?.enabled || token.uid !== binding.uid || token.admin !== true || token.adminEpoch !== binding.epoch) fail(403, 'OWNER_REQUIRED');
}
export function checkOrigin(origin, allowed) {
  if (origin && !allowed.includes(origin)) fail(403, 'ORIGIN_DENIED');
}
export function grade(questions, answers) {
  if (!Array.isArray(questions) || !questions.length || questions.length > 80 || !Array.isArray(answers) || answers.length !== questions.length) fail(400, 'INVALID_ANSWERS');
  const correct = questions.reduce((n, q, i) => n + (typeof answers[i] === 'string' && answers[i] === q.correct ? 1 : 0), 0);
  return Math.floor(correct * 100 / questions.length);
}
export function safeDestination(value) {
  if (value === null || value === undefined) return null;
  if (!/^\/(courses\/[a-zA-Z0-9_-]{1,80}|notifications)$/.test(value)) fail(400, 'INVALID_DESTINATION');
  return value;
}
