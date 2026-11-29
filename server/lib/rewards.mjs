import { exact, fail } from './security.mjs';
export const DEFAULT_REWARDS = Object.freeze({ version: 1, xpPerLesson: 10, milestones: [1, 10, 50] });
export function validateRewards(value) {
  exact(value, ['xpPerLesson', 'milestones', 'expectedVersion']);
  if (!Number.isInteger(value.expectedVersion) || value.expectedVersion < 1 || !Number.isInteger(value.xpPerLesson) || value.xpPerLesson < 1 || value.xpPerLesson > 1000 ||
      !Array.isArray(value.milestones) || value.milestones.length > 20 || !value.milestones.every((n, i, a) => Number.isInteger(n) && n >= 1 && n <= 10000 && (i === 0 || n > a[i - 1]))) fail(400, 'INVALID_REWARD_POLICY');
  return { version: value.expectedVersion + 1, xpPerLesson: value.xpPerLesson, milestones: value.milestones };
}
export function lessonReward(current, completed, policy) {
  const isNew = completed.length > (current.completed?.length ?? 0);
  return {
    xp: (current.xp ?? 0) + (isNew ? policy.xpPerLesson : 0),
    policyVersion: isNew ? policy.version : current.policyVersion ?? 1,
    achievements: [...new Set([...(current.achievements ?? []), ...(isNew ? policy.milestones.filter(n => completed.length >= n).map(n => `lessons-${n}`) : [])])],
  };
}
