# Deployment and release runbook

Nothing has been publicly deployed or released. The repository currently is public; do not publish admin APK/AAB files there. Do not change repository visibility without owner permission. Main/PR quality CI builds both products and never uploads admin artifacts. A private release destination must be explicitly approved before adding any cross-repository publication. The configured release workflow fails closed while this repository is public; it must become private through owner action, or an approved private-release flow must be implemented, before production publishing is enabled.

## Local development and CI

```sh
flutter pub get --enforce-lockfile
flutter run --flavor student -t lib/main_student.dart --dart-define-from-file=config/student-android.json
flutter run --flavor admin -t lib/main_admin.dart --dart-define-from-file=config/admin-android.json
flutter run -d chrome -t lib/main_student.dart --dart-define-from-file=config/student-web.json
npm ci --ignore-scripts
npm test
npm run test:rules
npm audit --audit-level=high
npm run audit:secrets
flutter analyze
flutter test
```

Tests use synthetic identities only. No test workflow receives service-account or signing secrets. Dependencies are lockfile-pinned. Workflow actions are commit-pinned. `quality.yml` has contents:read and cancels redundant branch builds. It runs rules/integration, Node/Flutter tests, static checks, dependency/secret checks and two web + two Android flavors. Android AAB CI outputs without owner signing are **unsigned QA outputs**, not production-ready. Debug APKs are explicitly debug. Build scripts never silently sign release artifacts with debug keys.

`release.yml` runs on successful gate execution within that job, on main pushes or manual dispatch, only when `PHASE2_READY=true` and the protected `production` environment approves. It repeats gates on the exact checked-out commit. Do not set the variable until Phase 1 implementation blockers are resolved and Phase 2 is authorized. `HOSTING_VERIFIED=true` is an additional deployment switch after actual hosting smoke tests; do not use it to bypass tests. No second Vercel Git auto-deployment trigger should be connected.

For a private repository, GitHub Actions private minutes/storage quotas are account-specific; check https://docs.github.com/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions before enabling repeated Android builds. Do not enable paid overages. A public repository may have different hosted-runner allowance; do not assume unlimited free entitlement. Matrix avoided to reduce repeated setup; concurrency cancels obsolete quality runs.

## Owner GitHub environment

Settings → Environments → `production` → required reviewers/branch protection where the account plan supports it. Settings → Secrets and variables → Actions/environment:

| Secret | Where to obtain |
|---|---|
| `STUDENT_ANDROID_KEYSTORE_B64` / `ADMIN_ANDROID_KEYSTORE_B64` | Base64 encoding of each product's separately backed-up upload keystore |
| `STUDENT_ANDROID_KEYSTORE_PASSWORD` / `ADMIN_ANDROID_KEYSTORE_PASSWORD` | Corresponding keystore password |
| `STUDENT_ANDROID_KEY_PASSWORD` / `ADMIN_ANDROID_KEY_PASSWORD` | Corresponding upload key password |
| `STUDENT_ANDROID_KEY_ALIAS` / `ADMIN_ANDROID_KEY_ALIAS` | Corresponding upload key alias (owner uses `upload`) |
| `STUDENT_ANDROID_CONFIG_JSON` / `ADMIN_ANDROID_CONFIG_JSON` | Filled matching ignored public Dart configuration |
| `STUDENT_WEB_CONFIG_JSON` / `ADMIN_WEB_CONFIG_JSON` | Filled matching ignored public Dart configuration |
| `STUDENT_GOOGLE_SERVICES_JSON` / `ADMIN_GOOGLE_SERVICES_JSON` | Corresponding Android registration download |
| `VERCEL_TOKEN` | Owner-scoped Vercel deployment token, do not send in chat |
| `VERCEL_ORG_ID` | Vercel personal team/account ID |
| `VERCEL_STUDENT_PROJECT_ID` / `VERCEL_ADMIN_PROJECT_ID` | Two distinct Vercel project IDs |

Never store the Firebase service account in public config. Runtime credentials go directly into Vercel, not into Flutter artifacts. Bootstrap credentials use a separate owner environment. No workflow prints secret JSON; signing is reconstructed with 0600 permissions and removed on success/failure.

The student and admin use distinct keystores. `restore-ci-config.mjs` validates all inputs before restoring `android/student-upload.jks`, `android/admin-upload.jks` and the corresponding `android/<product>-key.properties`. Gradle assigns the matching signing configuration per flavor; it does not fall back to the old shared `android/key.properties`. Missing secrets, duplicate keystores or a mismatched Android SDK configuration fail the configured release. Do not upload either keystore or its password to chat. Java properties preserve escaped whitespace and Unicode passwords.

Application version is from pubspec; build number is github.run_number. Signed student APK and AAB are separate release assets, plus SHA256SUMS, Latest explicitly set. Admin APK/AAB are copied to release assets **only when GitHub reports the repository is private**. For the current public repository, the release workflow is blocked before restoring credentials. Quality CI builds then discards admin outputs. There is no admin ZIP release. GitHub Actions' own internal artifact ZIP format is not used to distribute these binaries.

## Two Vercel projects

### Assigned project records (2026-11-29)

| Product | Project ID | Assigned hostname |
|---|---|---|
| Student | `prj_KsQHE765Fo53JGK036eDj7Vlig2v` | `openbyteacademy.vercel.app` |
| Admin | `prj_3IokL0w9QqamvmWhOaAd7heRq8Yt` | `openbyteacademy-admin.vercel.app` |

Vercel verified both hostname assignments. Neither project has a deployment; these are not live application URLs. Team ID: `team_LkHqHcxkcj9dEqxWDwwlAvAq`. Projects have no Git auto-deployment connection, use Node 24, and retain default preview protection. The account API did not expose the team's billing plan, so Hobby eligibility is not independently verified. No plan upgrade/trial or paid add-on was requested.

Both environments carry `PLATFORM_ENABLED=false`, `APP_CHECK_REQUIRED=true`, the real `FIREBASE_PROJECT_ID`, their own `ALLOWED_ORIGINS`, and the student's `CERTIFICATE_VERIFY_ORIGIN`. Privileged Firebase credentials and app allowlists are still missing. Public client SDK files alone do not configure the trusted backend.

Use the assigned hostnames in Firebase Auth's authorized-domain list and the corresponding web reCAPTCHA v3 registrations. Register each web app in Firebase App Check with its own provider secret directly in the Console; only public site keys belong in client files. Keep enforcement staged until all legitimate products have passed tests, and never launch with required enforcement unfinished.

1. Confirm your use qualifies as personal/noncommercial Hobby use. Free access alone does not automatically prove eligibility. If uncertain, ask Vercel support; do not upgrade or bypass the requirement.
2. Reuse the two assigned projects above; do not create duplicates or connect Git auto-deploy hooks. Do not present an assigned domain as a deployed application.
3. Use the server variables from FIREBASE_SETUP.md in each project. Keep preview deployments protected; do not expose admin test endpoints publicly. Security must come from Firebase authorization even if hosting access protection is available.
4. Build each Flutter web output, then run `node scripts/prepare-web.mjs student` or `admin` before the next build overwrites build/web. It stages static files inside `dist/<product>/public/`, while API/server source remains outside the static output. Two isolated configs/workers are generated, not shared build output with a runtime switch.
5. The deployment helper uses a pinned Vercel CLI and explicit project IDs. Run only after the owner gate. The full staged source is deployed so Node functions can import server modules; do not deploy build/web alone and then claim the API exists.
6. Test `/`, deep SPA routes, `/verify/<opaqueId>`, `/api/verify`, POST `/api/platform`, secure headers, CSP/Firebase popup/App Check compatibility, FCM worker, and static file exposure. Confirm `/server/lib/firebase.mjs`, `.env` and package source are not publicly served. No Firebase credentials may be returned.

Vercel Node function request/response limit is 4.5MB in the checked documentation. The application uses a smaller <=1.4MB JSON request ceiling and ZIP <=1MB. Max function duration is configured to 30s, below the documented Hobby maximum. Account/client/provider behavior still needs real smoke tests; quota limits are not a promise of deployment eligibility. Course imports larger than conservative limits are rejected, not stored in a paid bucket.

CSP is intentionally restrictive and must be tested with actual Firebase authorized domains and reCAPTCHA before production. CanvasKit is bundled locally (`--no-web-resources-cdn`), no runtime Python origin has been authorized, and no Python runtime is currently enabled. FCM worker caches only Firebase push code, no courses. Flutter's default release does not implement offline course mode. Redeploys replace config and workers; test stale-tab and worker update behavior before enabling.

## Rollback

Content rollback: owner previews a previous immutable version, then confirms publishing that version. This atomically switches the catalog pointer and keeps learning records. Code rollback: Vercel dashboard → previous **verified** deployment → promote/rollback each corresponding project; restore matching API/config versions together. Disable `PLATFORM_ENABLED`, `HOSTING_VERIFIED`, and `PHASE2_READY` first if an incident affects auth or data integrity. Do not loosen Firestore rules to restore access. Review audit metadata, revoke compromised owner binding/refresh sessions, rotate server key if needed, and verify denied-access tests again. GitHub Latest can be moved to the last verified signed release manually; never re-label unverified builds as production-ready.
# Setup-preview delivery (owner-authorized 2026-11-29)

Remaining Firebase owner actions are paused. Preview delivery does not declare Phase 1 complete or authorize real course generation. `.github/workflows/quality.yml` gates preview builds on security/emulator/Flutter checks and publishes only from the trusted owner same-repo `phase-1-platform` PR or manual branch run.

Both Flutter web targets and both Android flavors compile `SETUP_PREVIEW=true` / `FIREBASE_CONFIGURED=false`. The former overrides the latter in code. Student debug APK and unsigned AAB are separate GitHub release assets with checksums; neither is an owner-signed production release. Admin native output is built but never placed in public release assets.

For each Vercel preview project, deploy only `deployment/preview/package.json`, `deployment/preview/vercel.json`, `deployment/preview/api/[...path].mjs`, and `scripts/preview-fetch.mjs` renamed `fetch-preview.mjs`. Set public `PREVIEW_BUNDLE_URL` and `PREVIEW_BUNDLE_SHA256` from the exact successful CI release `preview-build.json`. The build downloads only the allowed GitHub web archive, bounds size and verifies SHA256. API remains 503 even if an environment flag is later enabled. Keep existing `PLATFORM_ENABLED=false`, `APP_CHECK_REQUIRED=true`; no credentials are needed for preview. Real backend activation requires a separately reviewed full deployment and completed Firebase/device gates.

After deployment verify setup-preview provenance, both roots, SPA routes, API 503, security headers, assets and no source/config disclosure. Record actual links/status in Notion and the PR. Earlier production instructions apply only after the remaining gates are satisfied.


## Isolated Python delivery

The owner-requested Python runtime is a third static Vercel project, `openbyteacademy-python` (ID `prj_ZLRTYlONuD3JFS6PYt2H6RuwRKuw`), with assigned `openbyteacademy-python.vercel.app`. Deploy its `runtime/vercel.json` with the same small package/downloader files as the app previews and the Python bundle URL/hash from CI. No credentials, Firebase environment variables or paid features belong on this origin. Worker CSP must return `connect-src 'none'`; frame ancestors are restricted to the student/admin origins. The main app CSP permits this one iframe origin. Public engine cache applies only to checksum-addressed WASM assets, never learner code or courses.

Quality CI builds and tests the pinned engine, publishes a separate runtime archive, then runs the Android emulator gate. The emulator job waits up to ten minutes for the runtime-manifest source commit to match the checkout, so deploy the verified CI runtime bundle promptly after the Flutter publication job succeeds. Full CI success requires the final emulator test too. Owner Firebase work stays paused. Local Flutter commands should use `CI=true` to disable unnecessary cloud-environment autodetection; no cloud metadata access is needed.
