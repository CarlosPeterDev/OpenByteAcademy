# Learning progress and earned rewards

Owner scope update, 2026-11-29: continue platform/early Phase 2 preparation and publish setup-disabled web/APK previews while remaining Firebase owner actions are paused. This supersedes earlier instructions to block all preview delivery. Course generation and insecure/paid-service shortcuts remain prohibited. Phase 1 is not declared complete.

## Research and product choices

- [Duolingo learning guide](https://blog.duolingo.com/duolingo-101-how-to-learn-a-language-on-duolingo/): short goals, XP, streaks, quests and optional weekly competition make progress visible. [Learning well](https://blog.duolingo.com/time-spent-learning-well/) supports rewarding forward progress instead of repetitive XP grinding.
- [freeCodeCamp Python curriculum](https://www.freecodecamp.org/news/freecodecamps-new-python-certification-is-now-live/): guided explanations, labs, quizzes and assessed certification keep learning outcomes central. Completion XP stays separate from exams/certificates. No curriculum is copied or generated here.
- [W3Schools Adventure](https://www.w3schools.com/adventure/) and [League](https://www.w3schools.com/league/): short learning paths, weekly progress and cosmetic rewards. We use our own catalog, not their branding, assets or avatars.

These inform design, not a guarantee of improved retention. No Google Analytics/advertising or growth tracking was enabled. Future growth evaluation needs voluntary learning outcomes and reviewed privacy/consent limits.

## Implemented behavior

Each verified Google UID owns a private snapshot shared across web/Android: course progress, seven UTC days of activity, personal goals, eight completed-week summaries, earned wallet and inventory. Guests create no learning records. Local cosmetic state is cleared at sign-out; screen state is keyed by account.

Trusted lesson completion checks publication and stable lesson IDs before rewarding. Default policy: 10 XP once per course/lesson. Owner edits affect future completions, never recalculate prior rewards. Only the first 30 new completions per UTC day earn XP and two gems each. Quests award five gems once/day for one new lesson, twenty once/week for five new lessons, fifteen once/week for learning on three separate days. Weeks start Monday 00:00 UTC. Repeating lessons/retrying requests never awards more. XP records completion, not verified mastery.

Level = 1 + floor(totalXP / 100). Voluntary daily/weekly goals accept 1–10/1–50 new lessons; goal changes do not mint currency. A bounded one-time migration sums at most 100 prior course records and invents no historical gems or weekly points. Larger accounts require a reviewed migration. No production migration ran.

The global streak advances once per active UTC day. One rest-day token covers exactly one missed day on return; it creates no activity/XP/quest progress. Hold at most two. A longer gap restarts the streak without deleting earned totals or completed work.

Weekly rankings default off. Opt-in entries expose a generated alias, weekly XP and equipped badge, never Google name/photo/email/UID. API shows current week/top 20 only, with no invented ranks. Opt-out removes the current entry; older private entries are inaccessible through this API. Resumable account deletion removes all membership/entry records.

`schemas/shop-v1.json` defines two editor themes, two league badges and a rest-day token. Gems are earned-only, have no cash value and cannot buy learning access/certificates. No real-money/random purchases. UI confirms item and price; server checks canonical price, funds and ownership inside a transaction. Stable request IDs prevent duplicate charges. Equipping changes appearance, never XP.

## Verification and limits

Unit/emulator tests cover UTC rollover, cap/quest boundaries, rest days, duplicate completion, UID isolation, forged prices, insufficient funds, concurrent purchase retries, ownership, opt-out and deletion. Widget tests cover guest shop/rank boundaries, responsive focus and local account cleanup. Real cross-device login, App Check, quota/load tests remain pending.

New collections remain default-denied to clients. Trusted APIs require verified Google identity, allowed App Check app, exact origin and operation rate limits. Preview builds force Firebase off with `SETUP_PREVIEW=true` and an always-503 API stub. Real saved progress, rankings and purchases cannot be used in previews.
