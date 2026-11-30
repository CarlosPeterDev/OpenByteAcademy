# Data model and access boundaries (schema v1)

## 2026-11-29 learning/reward extension

See `LEARNING_REWARDS.md` for reward and migration semantics. All new paths below are server-only under default-deny rules, including for owner client reads. Responses are allowlisted by the trusted API.

| Path | Purpose |
| --- | --- |
| `users/{uid}/game/state` | Global totals, wallet, streak, goals, current week, bounded history, equipped items and quest claims |
| `users/{uid}/activityDays/{utcDay}` | Per-day lesson/XP/gem aggregates |
| `users/{uid}/inventory/{item}` | Owned cosmetics and purchase metadata |
| `users/{uid}/shopRequests/{requestId}` | Idempotent purchase result; retained until account deletion |
| `users/{uid}/leaderboardWeeks/{monday}` | Membership index for resumable deletion |
| `leaderboards/{monday}/entries/{hashedUid}` | Private weekly XP, generated alias and cosmetic badge |
| `config/rewards`, `rewardPolicies/{version}` | Current policy and immutable policy history |

A new completion additionally reads policy/global state/day aggregate and writes global/day state; opted-in learners also write ranking/membership. First-use bounded migration reads up to 101 old progress documents. Previous three-read/one-write estimate below is historical and no longer complete. All usage shares the existing Spark quota; production measurement and abuse-budget review remain required.

Firestore is the source of truth. Rules and APIs enforce distinct boundaries; Firebase Admin SDK bypasses rules. Never assume public-document fields can be redacted by rules.

| Path | Data | Read | Write |
|---|---|---|---|
| `catalog/{course}` | title, summary, scope, language, publishedVersion, ratingSum/count, updatedAt | guests/users, list <=20 | owner publish API only |
| `courses/{course}` | management title, archive state | bound owner | owner API |
| `courses/{course}/versions/{version}` | immutable manifest WITHOUT exam, ordered modules/lessonIds, checksum, complete | currently published version, owner, scoped tester | bounded atomic import only |
| `.../lessons/{lesson}` | validated blocks, order, module ID | same version visibility | import only |
| `examKeys/{course~version}` | objective questions and answer keys/policies | server only, even owner client denied | import only |
| `testerGrants/{uid}/versions/{course~version}` | expiry | server/rules only | owner verified-email lookup API |
| `users/{uid}` | creation timestamp, schemaVersion | own account/owner | profile API |
| `users/{uid}/progress/{course}` | stable completed IDs, derived XP, streak, UTC activity day, achievements, lastLesson, policyVersion | own/owner | published-lesson validating transaction |
| `users/{uid}/bookmarks/{course}` | course ID and timestamp | own/owner | signed-in API |
| `users/{uid}/certificates/{id}` | course title, version, minimal publicName consent, status, issuedAt | own/owner | grading/revocation API |
| `users/{uid}/devices/{hash}` | opted-in FCM token | server only | token registration API |
| `ratings/{course}/users/{uid}` | uid, rating value, timestamp | own/owner | one-per-user rating API |
| `feedback/{id}` | UID, message, optional course, status | owner | authenticated feedback API |
| `examCounters/{hash(uid,course,version)}` | uid, attempt count | server | attempt transaction |
| `examAttempts/{opaqueId}` | UID, expiry, status, version, server-derived result | server | grading transaction |
| `certificates/{opaqueId}` | owner UID + certificate record | trusted API returns allowlisted public fields only | grading/revocation |
| `config/owner` | private UID binding, enabled, epoch | server/rules only | privileged bootstrap |
| `rateLimits/{hash}` | count, expiresAt | server | per-UID per-operation transaction |
| `notificationRequests/{requestId}` | reserved/accepted/uncertain metadata | server | owner send API |
| `audit/{id}` | minimal action, UID, course/version, timestamp | owner, bounded queries | server |

No per-course fixed difficulty ladder. Only English Python is supported. Sources choose scope. Do not place any course inside app assets; only tests reference `fixtures/`. Guest has no Auth account and creates no learning writes. Firestore disk persistence is disabled for everyone; all course reads request `Source.server`. No offline course mode or hidden guest migration.

## Reads/writes and quotas

Catalog page: <=20 document reads, fetched on demand; each version/lesson read costs its own read. Security-rule dependent reads can also be billed (owner binding and publication/tester checks). A lesson completion uses three document reads and one transaction write; a retry still costs reads but never duplicates XP. A rating transaction uses three reads/three writes plus the current existence check. Import <=80 lessons + course/version/key/audit documents in one atomic batch (<=85 writes); <=3MB expanded ZIP and <=200KB per JSON file keep documents below 1MiB and commits below 10MiB with conservative headroom. Firestore's actual serialized overhead still needs production load measurement. No partial publication: manifest completeness and immutable version are validated before a single catalog-pointer transaction.

Current safe import cap intentionally **rejects oversized courses** instead of implementing resumable multi-request staging. Split at coherent course boundaries, or extend/review staged import before raising limits. Do not claim chunk/retry/resume support beyond idempotent whole-package retries.

Spark free quota (2026-11-29 official docs): 1GiB stored, 50,000 reads/day, 20,000 writes/day, 20,000 deletes/day, 10GiB outbound/month. Shared across all four registrations; dependent reads matter. Reset is around midnight Pacific. Quotas are ceilings, not a target. No billing upgrades/TTL/PITR/backups are enabled. Bounded queries do not eliminate quota-exhaustion abuse of guest-readable content.

No composite indexes are currently required by production queries. Exempt large blocks/answer arrays/token fields from indexing as declared. Collection-group UID deletion queries use single-field indexes; verify index requirements when scaling or adding filters. Empty `indexes` is intentional, not broad open access.

## Versioning, rollback, retention

Version IDs and stable lesson IDs never mutate. Changing content creates a new version. Publish/restore switches catalog pointer atomically after `complete` validation; unpublish removes the pointer. Old learner progress remains keyed by course/lesson. Do not recycle a stable lesson ID for an unrelated lesson. Breaking schema changes require a new schema version and dual-reader migration in a separate reviewed release. Snapshot/export from a trusted owner environment before migrations; Spark has no paid managed backups enabled. Never include user data in a public repository.

Rate-limit records expire logically and require manual cleanup; no paid TTL service. `scripts/cleanup-retention.mjs` deletes <=200 expired rate/notification/audit documents per run. Notifications metadata: 30 days; audit: 90 days; learning records remain until account deletion. Run cleanup manually, repeatedly if it reports 200. No scheduler is created automatically. Account deletion records a server-only request, disables and revokes the account first, removes activity in bounded pages (up to 50 per query), and then removes the Auth identity. Larger/interrupted requests can be resumed by the provisioned owner. Completed request tombstones are removed by manual retention cleanup after 30 days. Load/interruption behavior still needs final review. No secrets/tokens/request bodies are written to audit logs.

Default policy v1: 10XP per distinct lesson/course, UTC day streaks and lesson-count achievements at 1/10/50. Owner policy editing and conflict detection are implemented; earned records are never retroactively recalculated. Global daily caps/quests follow `LEARNING_REWARDS.md`.

Composite course/version document IDs use `~`, which is excluded from both ID character sets, to avoid ambiguous underscore concatenation. Exam counters use a hash of a JSON tuple. This is an initial unpublished schema decision, not a migration of production data.
