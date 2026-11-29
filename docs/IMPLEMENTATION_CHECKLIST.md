# Phase 1 evidence and remaining gates

Updated 2026-11-29. **Phase 1 is not complete. Phase 2 and real courses remain blocked.** This is an implementation delivery with tested functionality and explicitly unavailable areas, not a claim that the entire Master Prompt is finished.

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
- Owner user lookup/profile counts, course manager, tester manager, deterministic prompt creator (no AI API), FCM targeted/public broadcast API, explicit opt-in/out and token-refresh registration wiring. Actual sends remain unverified.
- Bounded resumable account cleanup with owner continuation and a retention helper; owner bootstrap/revocation script; schema/config examples, Firebase setup, threat model and runbook.
- Pinned CI actions, lockfiles, tests/audit/source secret checks, both-flavor build commands, guarded signing/Latest separate APK/AAB release workflow, two-web staging/deployment helpers. Public repository never uploads admin binaries.

## Executed evidence

- Flutter SDK available: 3.50.0, Dart 3.14.0, Java 21, Node 24.
- `flutter analyze --no-pub`: passed after corrections. Re-run recorded in final handoff after the last changes.
- `flutter test --no-pub`: **9 tests passed**, including guest/owner boundaries, runner fail-closed behavior, 390/834/1440px layouts, every synthetic renderer block, and invalid-block placeholders.
- Student **and** admin `flutter build web --release --no-pub ... --no-web-resources-cdn`: built successfully before final incremental changes; final rebuild is required and recorded before handoff.
- `npm test`: **13 tests passed**, including real PNG/PDF generation and decoding the PNG QR to its expected URL, strict rendering/import checks, owner/App Check denials and setup gates.
- `npm run test:rules`: **14 tests passed**: draft/answer-key denials, bounded reads, cross-user/claim attacks, admin/tester revocation, atomic import, idempotent XP/exam starts/submission, expiry/attempt limit, rating edits/publication rollback, unpublish and account cleanup.
- `npm audit --omit=dev --audit-level=moderate`: zero known vulnerabilities. Full audit reports moderate development-tool transitive advisories; high/critical fixed (grpc override and updated sharp). CI fails on high/critical. No automatic forced downgrade to obsolete Firebase versions.
- Pattern-based credential scan passed. It is not a complete repository-history or entropy scanner.
- Browser preview attempted: cloud browser could not reach the isolated local server (`ERR_CONNECTION_REFUSED`); screenshot/visual QA not completed. No alternate unsafe browser path attempted.
- No production Firebase project, login, App Check acceptance, live FCM, Android binary build, public deployment, signed release or keystore claimed. PNG QR decoding is verified automatically; real-camera/PDF device scanning remains a gate.

## Blocking/unimplemented work (do not skip)

1. **Python isolation/runtime**: no proven secure web/Android execution boundary on actual targets. Run/Stop disabled with clear explanation; no simulated output, Worker-only fallback, or privileged execution. Need pinned Pyodide assets, isolated origin/Android boundary, no token/native/storage/network access, timeouts/output/resource caps, escape tests, actual Python execution on both targets. This blocks full learning/coding tasks.
2. **Android validation**: SDK/emulator/device absent here. CI commands are supplied but have not yet been shown green. Verify flavors, AGP/Gradle/plugin compatibility, signed APK/AAB, OAuth SHA fingerprints, Play Integrity, permissions and real-device layouts.
3. **Figma fidelity/UI depth**: high-fidelity contexts/screenshots unavailable. Export review still needed. Tablet uses overlay drawer rather than a persistent collapsible rail; focus mode affects sidebar only. Local scope filters, resume navigation, notification inbox wiring, achievement display and matching-pair selection are implemented. Dedicated challenges/project progress, deeper pagination, profile polish and live-state device review remain incomplete. Do not label placeholders as complete learning features.
4. **Authoring/import depth**: bounded one-request atomic packages are implemented; resumable multi-request large-course staging/import progress/cleanup and full rich editor/version-history UI are not. JSON Schemas now define each structured-block variant and are enforced before semantic validation; continue parity/fuzz testing. Physical deletion is disabled pending reference-safe policy.
5. **Gamification**: trusted defaults implemented but policy editor/version migration and project progress are incomplete. Resume/streak/achievement records and their UI are implemented; comprehensive migration and cross-device review remain outstanding.
6. **Production Firebase/hosting**: owner creates/configures Spark project and secret stores via FIREBASE_SETUP.md. Actual auth, backend IAM, App Check, FCM and Vercel CSP/OAuth/SPA/deployment pipeline smoke tests required. Domains not assigned. Confirm personal/noncommercial Hobby eligibility before deployment. No paid service fallback.
7. **Security/reliability breadth**: full audit failure-path review and entropy/history scan, distributed/global abuse budget, deletion interruption/load/notification token refresh tests, long-course quotas, safe large imports, deep link and privacy retention review. Moderate dev-only transitive advisories remain documented. No public deployment before these gates pass.
8. **Certificates**: actual export format generation tested, but QR scanning, full Unicode/font/layout and Android/web save behavior still need device review. Certificate server derives results; no code exam verification is claimed.
9. **CI/CD release destination**: public repo cannot publish owner admin assets. Owner must approve private destination or make repository private themselves. Signing/secrets and actual CI run results remain owner/environment gates. Automatic deployment disabled until verified owner readiness.

## Handoff boundary

Complete the remaining Phase 1 implementation gates above before calling Phase 1 done. Firebase setup instructions are delivered now for review, but setup completion alone does not authorize Phase 2. Do not generate any real courses. Phase 3 requires a separate owner source selection/approval and manual ZIP import/publication.

## CI review evidence

- Draft PR: https://github.com/CarlosPeterDev/OpenByteAcademy/pull/1 .
- First CI run: https://github.com/CarlosPeterDev/OpenByteAcademy/actions/runs/46258829990 . Security/Node/emulator gates passed, Flutter analysis/tests passed and both web targets built. Android failed because AGP disables custom resource values by default; `buildFeatures.resValues=true` added for the two flavor names. The next run must verify that correction; the earlier run is not green.
