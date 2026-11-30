# Phase 1 evidence and remaining gates

Updated 2026-11-29. **Phase 1 is not complete; real courses remain blocked.** Owner now authorizes early Phase 2 preparation and setup-disabled previews while Firebase actions are paused. Historical evidence below is retained; this update supersedes conflicting old preview/UI status.

## Mobile cleanup and Python runtime increment

Owner requests removal of the three large setup/guest banners, an untruncated mobile brand, and real Python execution. The large cards are removed; a one-line guest disclosure remains at the bottom. The header uses a new transparent book/code mark, selectable full brand text, responsive fitting and a compact mobile options menu.

A separate credential-free WASI CPython playground is implemented, with a new worker/instance per run, actual stdout/stderr/stdin, Stop/Reset, manual Stop with no elapsed-time cutoff, 256 MiB memory maximum, a throttled rolling output display, no JS/native bridge, no host filesystem/environment/socket capabilities, and source/runtime checksums. See runtime/README.md. Web embeds it on its isolated origin; Android uses a locked-down WebView. This supersedes the historical “runner unavailable” implementation notes below, but actual target tests must pass before release claims. Firebase remains intentionally disabled.

Local evidence: 29 Node platform tests, 8 real CPython/WASI tests, 15 Flutter widget tests, Flutter analysis and a student web build passed; CI builds/deployments and post-deployment Android emulator checks must be recorded separately. No courses or paid services were added.

## Current incremental delivery

- Personal learning snapshot, goals, quests, earned-only gem shop, equipped themes/badges, optional private-identity weekly rankings and server-owned rewards are implemented. Details and sources: `LEARNING_REWARDS.md`.
- Tablet persistent collapsible rail and editor focus hiding navigation are implemented. JSON draft authoring/validation, immutable clone/version history, explicit publish/restore, reward-policy editor are implemented. Rich visual block editing and large resumable imports remain incomplete.
- Local checks: 29 Node tests, 24 Firestore emulator tests, 14 Flutter tests, Flutter analysis, format and source credential-pattern scan passed. Audit has no high/critical findings; 13 moderate development-tool findings remain. CI/build/deployment evidence must be recorded after publication.
- CI builds both web and Android flavors with Firebase forcibly disabled, and publishes separate student debug APK/unsigned AAB plus web bundles. Admin native artifacts are not publicly published. Vercel uses verified CI web assets and an API stub that always returns setup-pending.
- Actual Firebase login, App Check acceptance/enforcement, backend IAM, live FCM, signed device flows, Python isolation, Figma fidelity and final security/load gates remain outstanding. No production learner data/courses are seeded and no paid services are enabled.

## Source inspection

- Notion Master Coding Agent Prompt read (15 requirement sections): https://app.notion.com/p/427edc0cac23815c90b6db86117c00f2 . Search returned no additional project requirements page.
- GitHub `CarlosPeterDev/OpenByteAcademy`: public, main initial commit `0bbcd90`, README only; no application code to preserve or local user modifications.
- Figma file https://www.figma.com/design/50WUyJ3gASL1b7zXYPjwch : page/frame/navigation metadata inspected. High-fidelity design context and screenshot calls were blocked by the Figma Starter MCP call limit. No paid upgrade was enabled. **Visual matching is not verified**. Functional responsive implementation proceeds independently; get exports/renewed design access for final fidelity review.

## Implemented in this changeset

- Shared Flutter app/services/renderer; distinct `main_student.dart`, `main_admin.dart`; Android student/admin IDs/flavors and separately built web targets.
- Responsive overlay drawer/sidebar, keyboard-accessible native controls, theme switch, empty/setup/error/loading states. Guest disclosure, ephemeral code/input/practice state and no guest learning writes.
- Google sign-in wiring, required App Check provider, no Firestore disk persistence, server-source bounded catalog/lesson reads.
- Trusted Vercel API with verified Google/owner binding authorization, mandatory app allowlist + App Check, narrow origins, per-operation limits and explicit production-disable default.
- Default-deny Firestore rules with published-version and expiring tester visibility; separate protected exam keys.
- Bounded JSON-only ZIP validator/import with checksum retry reuse, immutable versions, atomic draft + explicit publication/restore, unpublish/archive, owner preview using the same renderer, verified-email tester grant/revoke.
- Shared block renderer for Markdown/code/LaTeX/callout/example, safe flowchart subset, locally drawn geometry/chart, practice checks/blanks/ordered activities and coding-task text. External Markdown images, HTML/scripts and unsafe links rejected.
- Trusted progress/XP/streak/achievement record updates; bookmarks, own rating transaction/public aggregates, feedback/support statuses; server-owned expiring objective exams and certificate issuance/revoke; verified-data PNG/PDF download with QR verification destination and minimal public verification route.
- Owner user lookup/profile counts, course manager, import reports, audit views, tester grant manager and student preview entry, deterministic prompt creator (no AI API), FCM targeted/public broadcast API, explicit opt-in/out and token-refresh registration wiring. Actual sends remain unverified.
- Bounded resumable account cleanup with owner continuation and a retention helper; owner bootstrap/revocation script; schema/config examples, Firebase setup, threat model and runbook.
- Pinned CI actions, lockfiles, tests/audit/source secret checks, both-flavor build commands, guarded signing/Latest separate APK/AAB release workflow, two-web staging/deployment helpers. Public repository never uploads admin binaries.

## Executed evidence

- Flutter SDK available: 3.50.0, Dart 3.14.0, Java 21, Node 24.
- `flutter analyze --no-pub`: passed after corrections. Re-run recorded in final handoff after the last changes.
- `flutter test --no-pub`: **10 tests passed**, including guest/owner boundaries, runner fail-closed behavior, 390/834/1440px layouts, every synthetic renderer block, invalid-block placeholders, and stable retry request IDs.
- Student **and** admin `flutter build web --release --no-pub ... --no-web-resources-cdn`: built successfully before final incremental changes; final rebuild is required and recorded before handoff.
- `npm test`: **14 tests passed**, including real PNG/PDF generation and decoding the PNG QR to its expected URL, strict rendering/import checks, owner/App Check denials and setup gates.
- `npm run test:rules`: **18 tests passed**: draft/answer-key denials, bounded reads, cross-user/claim attacks, admin/tester revocation, server-only raw FCM tokens, collision-free tester grant identifiers, atomic import, idempotent XP/exam starts/submission, expiry/attempt limit, rating edits/publication rollback, unpublish, bounded account cleanup/resume and notification duplicate/uncertain-send handling.
- `npm audit --omit=dev --audit-level=moderate`: zero known vulnerabilities. Full audit reports moderate development-tool transitive advisories; high/critical fixed (grpc override and updated sharp). CI fails on high/critical. No automatic forced downgrade to obsolete Firebase versions.
- Pattern-based credential scan passed. It is not a complete repository-history or entropy scanner.
- Browser preview attempted: cloud browser could not reach the isolated local server (`ERR_CONNECTION_REFUSED`); screenshot/visual QA not completed. No alternate unsafe browser path attempted.
- No production Firebase project, login, App Check acceptance, live FCM, public deployment, signed release or keystore claimed. QA Android builds were verified in CI as recorded below. PNG QR decoding is verified automatically; real-camera/PDF device scanning remains a gate.

## Blocking/unimplemented work (do not skip)

1. **Python isolation/runtime**: no proven secure web/Android execution boundary on actual targets. Run/Stop disabled with clear explanation; no simulated output, Worker-only fallback, or privileged execution. Need pinned Pyodide assets, isolated origin/Android boundary, no token/native/storage/network access, timeouts/output/resource caps, escape tests, actual Python execution on both targets. This blocks full learning/coding tasks.
2. **Android validation**: SDK/emulator/device absent locally, but CI run 2 built both debug APKs and both unsigned release AABs after the Gradle correction. Release signing, actual device/emulator flows, OAuth SHA fingerprints, Play Integrity, permissions and real-device layouts remain gates. No QA output is labelled production-ready.
3. **Figma fidelity/UI depth**: high-fidelity contexts/screenshots unavailable. Export review still needed. Tablet uses overlay drawer rather than a persistent collapsible rail; focus mode affects sidebar only. Local scope filters, resume navigation, notification inbox wiring, achievement display and matching-pair selection are implemented. Dedicated challenges/project progress, deeper pagination, profile polish and live-state device review remain incomplete. Do not label placeholders as complete learning features.
4. **Authoring/import depth**: bounded one-request atomic packages are implemented; resumable multi-request large-course staging/import progress/cleanup and full rich editor/version-history UI are not. JSON Schemas now define each structured-block variant and are enforced before semantic validation; continue parity/fuzz testing. Physical deletion is disabled pending reference-safe policy.
5. **Gamification**: trusted defaults implemented but policy editor/version migration and project progress are incomplete. Resume/streak/achievement records and their UI are implemented; comprehensive migration and cross-device review remain outstanding.
6. **Production Firebase/hosting**: owner creates/configures Spark project and secret stores via FIREBASE_SETUP.md. Actual auth, backend IAM, App Check, FCM and Vercel CSP/OAuth/SPA/deployment pipeline smoke tests required. Domains not assigned. Confirm personal/noncommercial Hobby eligibility before deployment. No paid service fallback.
7. **Security/reliability breadth**: full audit failure-path review and entropy/history scan, distributed/global abuse budget, deletion interruption/load/notification token refresh tests, long-course quotas, safe large imports, deep link and privacy retention review. Moderate dev-only transitive advisories remain documented. No public deployment before these gates pass.
8. **Certificates**: actual export generation and PNG QR decoding tested, but camera/PDF QR scanning, full Unicode/font/layout and Android/web save behavior still need device review. Certificate server derives results; no code exam verification is claimed.
9. **CI/CD release destination**: public repo cannot publish owner admin assets. Owner must approve private destination or make repository private themselves. Signing/secrets and actual CI run results remain owner/environment gates. Automatic deployment disabled until verified owner readiness.

## Handoff boundary

### Firebase integration follow-up (2026-11-29)

- Owner reports Firestore rules/index deployment completed and Google sign-in provider enabled. Actual cloud requests were not independently exercised here.
- Uploaded SDK JSON was inspected: both downloads are byte-identical and each contains both expected Android package/app entries. Project `openbyteacademy`, number `1071103458073`; both Android OAuth SHA-1 values match the owner-provided signing certificates, and both reference the same supplied public Google Web Client ID. This validates config, not successful sign-in or release signing.
- Owner screenshot shows both Android App Check registrations using Play Integrity; provider acceptance on real installations and enforcement are unverified. Web registrations still pending. A public VAPID key was provided; actual message delivery is untested.
- Created two Vercel project records, verified assigned hostnames, and set disabled backend gates/exact origins. Neither project has an app deployment. See `docs/DEPLOYMENT.md` for IDs and remaining owner setup.
- Added validated SDK-to-Dart configuration import with disabled-by-default output. Actual Android configs are generated locally in ignored paths. Actual web SDK objects and public reCAPTCHA keys remain missing; do not substitute Android API keys/app IDs or enable the client flag prematurely.
- Corrected the shared signing pipeline to consume independent student/admin keys and secrets; added fail-closed checks for project/package mismatch, incomplete App Check configuration, duplicate web registrations, shared signing material and safe password property encoding. No owner private key has been supplied to this environment.
- Follow-up local validation: 21 Node tests, 18 emulator tests and source-pattern scan passed. High/critical audit gate passed; 13 moderate development-tool transitive findings remain. No Firebase production smoke test, signed Android build or web deployment is claimed. Gradle/Flutter CI verification for this follow-up must be recorded after push.

Complete the remaining Phase 1 implementation gates above before calling Phase 1 done. Firebase setup instructions are delivered now for review, but setup completion alone does not authorize Phase 2. Do not generate any real courses. Phase 3 requires a separate owner source selection/approval and manual ZIP import/publication.

## CI review evidence

- Draft PR: https://github.com/CarlosPeterDev/OpenByteAcademy/pull/1 .
- First CI run: https://github.com/CarlosPeterDev/OpenByteAcademy/actions/runs/46258829990 . Security/Node/emulator gates passed, Flutter analysis/tests passed and both web targets built. Android failed because AGP disables custom resource values by default; `buildFeatures.resValues=true` added for the two flavor names. The next run must verify that correction; the earlier run is not green.

- Deployment staging helper checked locally for admin output: public static files and FCM worker exist, API/server/schema files are outside the public static directory. This verifies packaging structure, not a Vercel deployment.

- **Second CI run passed**: https://github.com/CarlosPeterDev/OpenByteAcademy/actions/runs/46259454215 . Both jobs succeeded, including both Android debug APKs and both unsigned release AABs. None were published. A final commit adds request retry persistence and stronger token-read denial tests/UI details; its own checks must also pass.

- Final review replaced ambiguous underscore composite keys with collision-free course/version keys and tuple-hashed exam counters. A regression test proves a tester grant cannot leak another draft when identifiers contain underscores.
