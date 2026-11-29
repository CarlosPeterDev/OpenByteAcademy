# Security review and residual risks

Security requirements take precedence over feature availability. No claim of 100% security. Account production services are disabled by default. The Python playground now has a separate-origin WASI implementation; no simulated output. See runtime/README.md for its capabilities and resource boundaries; actual browser/Android evidence remains a release gate.

| Boundary | Threat | Implemented control / remaining gate |
|---|---|---|
| Student/guest client | forged roles, XP, exam scores, persistent guest activity | no guest writes; server-derived progress/results; default-deny mutations |
| Owner client | public flavor toggle, wrong Google user, stale admin claim | server verifies ID token with revocation, Google provider, verified email, bound UID + active epoch; rules also check binding |
| Firestore | draft/answer/private data leakage | separate documents; published-version pointer/tester expiry checks; no unrestricted lists; owner clients cannot read exam keys |
| Trusted API | Admin SDK bypass, origin misuse, forged App Check | per-request independent authorization/validation, allowlisted origins/apps, mandatory App Check, HTTPS client config, no request logging |
| ZIP import | zip slip, bombs, binary/script upload, duplicates | bounded streamed JSON parsing, path whitelist, limits, semantic validation; contents never executed |
| Rich rendering | XSS, unsafe embeds, arbitrary diagrams | declarative allowlist, no raw HTML/scripts, no external embeds, links never launched, local chart/geometry drawing, deterministic placeholder |
| Python | JS escape, token/native/file/network access, hangs, memory exhaustion | Separate credential-free origin, pinned WASI-only runtime, no JS/native bridge or host mounts/env, denied sockets/path mutation, capped linear memory/output and terminated workers. Node denial/resource tests pass; browser and Android emulator smoke checks are required release gates. |
| Exam/certification | client-supplied score, resubmission, stolen attempt ID | server-only keys, owned/expiring attempts, attempt counters, transactional idempotent result; only objective exam types; protected verified-data PNG/PDF exports with QR |
| Public verification | account data disclosure, opaque ID guessing | 192-bit random ID, allowlisted response fields only, optional consented name, revocation state; no email/UID/score exposed |
| FCM | unauthorized sends/token disclosure, duplicate notifications | owner-only API, private token targeting/public topic only nonsensitive broadcast, opt-in, reserved idempotency ID, accepted != delivered; real-device tests outstanding |
| Supply chain | leaked keys, malicious dependencies/workflows | action SHAs, lockfiles, source pattern scan, audit gates, least-permission CI; pattern scanner is not comprehensive history/entropy scanning |
| Quotas/abuse | guest scraping, authenticated spam, certificate endpoint reads | bounded queries/ZIPs, per-user-operation minute limits; free-tier exhaustion remains possible; no quota bypass/paid fallback |

Account deletion uses a bounded resumable queue and owner continuation for larger histories. Normal synthetic fixture cleanup passes; interruption/load and device-token revocation tests remain production gates. Ratings aggregates are maintained separately from publication state and adjusted during deletion; every privileged API operation also adds minimal audit metadata. Registered counts track application profiles, not arbitrary Google identities that never completed profile registration.

Rate limiting currently writes Firestore records per authenticated operation, so it itself consumes quota; unknown operations are rejected before writes, but a global daily budget still needs review. Vercel firewall limits should be applied using the free controls actually available to the owner's account. Do not add a paid rate-limit service silently. Public course material can be copied; authorization cannot provide DRM for material a learner can read. No public student directory/profiles or tracking/ads.

## Required verification before Phase 2 readiness

Real Google login for both flavors/sites; wrong account denied; admin revoke while signed in; App Check legitimate and missing/invalid app rejection; guest no storage/activity writes; tester expiry and revoke; objective exam expiry/attempt policy/cross-user rejection; duplicate notifications/failure behavior; certificate QR PNG/PDF scan and revoke; account deletion interrupted/retried; signing/key backup; private admin artifact destination; all Android builds; Figma design review; isolated Python proof on actual supported targets.

Test emulator-only synthetic accounts; never probe third-party systems. Keep unverified features disabled. A public deployment is not authorized until these gates are verified and the owner approves the handoff.
