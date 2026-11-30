# Firebase setup — owner handoff, Spark only

Phase 1 software is not production approved. Read `docs/IMPLEMENTATION_CHECKLIST.md` before enabling anything. No real courses are included. Do not enable the release gate while a security/build/runtime blocker remains. Never paste credentials in chat, Notion, issues, source, or URLs.

## 1. Create one project without billing

1. Open https://console.firebase.google.com/ (mobile browser works; use desktop-site mode for missing controls).
2. Add project → choose your own project name/ID → **disable Google Analytics** → create. Confirm **Spark** on Usage and billing. Do not attach a billing account, accept credits/trials, or upgrade to Blaze.
3. Build → Firestore Database → create the **default**, **Standard edition**, native-mode database in a suitable region. Region choice is effectively permanent. Start in production mode, never test mode. Do not create Storage, Cloud Functions, SQL Connect, or extension resources.
4. Authentication → Sign-in method → enable **Google only**, select a support email. Do not enable anonymous auth: guest access is unauthenticated and ephemeral.
5. Authentication → Settings → Authorized domains: add your exact student and admin Vercel hostnames once assigned. Keep your project's required `PROJECT_ID.firebaseapp.com` domain. Add localhost only if needed for local testing, then remove it from production after tests.

## 2. Register four Firebase applications

Project settings → Your apps → Add app. All registrations use the SAME project/database.

| Registration | Identifier | Local configuration |
|---|---|---|
| Student Android | `com.openbyteacademy.student` | `android/app/src/student/google-services.json` |
| Admin Android | `com.openbyteacademy.admin` | `android/app/src/admin/google-services.json` |
| Student web | Choose display name `OpenByteAcademy Student Web` | `config/student-web.json` |
| Admin web | Choose display name `OpenByteAcademy Admin Web` | `config/admin-web.json` |

Register Android package IDs exactly; they cannot be renamed after registration. Android app nickname is only descriptive. Download each registration's own google-services.json into the path above (ignored by git). Web registrations do **not** require Firebase Hosting. Copy each web app's configuration from its SDK setup panel.

Configuration identifiers/API keys from Firebase client configuration are public identifiers, not administrative credentials. They do not replace rules/authentication. This repository intentionally starts without actual project values. Client config can be supplied through GitHub configuration secrets to avoid accidental disclosure of unrelated settings; that does not make client identifiers confidential after build.

### SHA fingerprints and OAuth

Generate a Play **upload** keystore in a trusted environment, not on a shared device:

```sh
keytool -genkeypair -v -keystore student-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
keytool -list -v -keystore student-upload.jks -alias upload
keytool -genkeypair -v -keystore admin-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
keytool -list -v -keystore admin-upload.jks -alias upload
```

Enter passwords interactively. Back up each product's distinct keystore, alias and passwords securely. Add SHA-1 **and** SHA-256 to the corresponding Firebase Android registration for each signing key that actually builds that product; do not add the admin key to the student registration or vice versa. For Play App Signing, add that product's **app signing certificate** fingerprints from Play Console → App integrity as well as the upload certificate. For debug testing only, use fingerprints from the debug keystore. Re-download google-services.json after OAuth/fingerprint changes. Keep student/admin application IDs matched to their corresponding configuration. See the separate signing secret names in `docs/DEPLOYMENT.md`.

Project Google OAuth web client ID (ends `.apps.googleusercontent.com`) is the public `GOOGLE_WEB_CLIENT_ID` for Android Google sign-in. Do not use a client secret. The Flutter app uses Firebase's Google popup provider on web.

### Public Dart configuration

Copy `config/student.example.json` to each of these **ignored** files:

- `config/student-android.json`
- `config/admin-android.json`
- `config/student-web.json`
- `config/admin-web.json`

Fill the corresponding app's `FIREBASE_API_KEY`, `FIREBASE_APP_ID`, `FIREBASE_PROJECT_ID`, `FIREBASE_MESSAGING_SENDER_ID`, and web `FIREBASE_AUTH_DOMAIN`. Set `API_ORIGIN` to **that product's exact HTTPS host**, without a path. Each Vercel project serves the same trusted API; this keeps web requests same-origin. Add `APP_CHECK_SITE_KEY`, Android `GOOGLE_WEB_CLIENT_ID` and web `FCM_VAPID_KEY`. Set `FIREBASE_CONFIGURED` to true only after all relevant values are present. No admin email, UID binding, service-account JSON or private key goes into these files.

This implementation initializes Firebase from dart-defines rather than generated Dart classes. If you use FlutterFire CLI, its generated `FirebaseOptions` values map directly to these fields. It is optional, not an extra Firebase project:

### Web sign-in setup without committing client configuration

CI also builds separate `web-firebase` setup artifacts with `FIREBASE_RUNTIME_CONFIG=true` and `FIREBASE_CONFIGURED=true`. These do not contain actual configuration values or server credentials. At deployment, `scripts/write-web-runtime-config.mjs` reads **public client values only** from the server build variable `FIREBASE_PUBLIC_WEB_CONFIG`, plus `APP_PRODUCT=student|admin` and the product's exact `ALLOWED_ORIGINS`. It validates the existing Dart configuration shape, rejects extra/private fields and writes `public/firebase-client-config.json` and the public FCM worker. The browser validates product, project/app/sender consistency, Firebase auth domain and same-origin API before initializing. Missing or invalid configuration fails closed. Keep service-account JSON exclusively in its separate Sensitive server variable; never pass it to this public writer.

Use `node fetch-preview.mjs && node write-web-runtime-config.mjs` in the trusted API deployment wrapper after selecting and verifying the CI Firebase-web archive. Preserve the real API/server modules, schemas, package lock and reviewed headers. Both `firebase-client-config.json` and `firebase-client-build.json` use `no-store`. Vercel Node 24 requires `NODE_OPTIONS=--experimental-require-module` for the locked Firebase Admin transitive ESM dependency; the repository Vercel configuration includes that setting. Install production dependencies with scripts disabled. Client setup enables the Google sign-in flow, while `PLATFORM_ENABLED=false` still blocks trusted account operations until owner provisioning and live provider tests pass. Native preview builds stay setup-disabled until distinct owner signing and client configurations are installed.

The locked `firebase_core_web` 3.12.0 SDK loads Firebase JS 12.19.0 using small inline import callbacks. The application CSP allows only the exact SHA-256 hashes of those five SDK loaders (Trusted Types and fallback forms), plus Google's specific GSI client URL. It does not enable arbitrary inline JavaScript or JavaScript eval. Review/regenerate these hashes against upstream loader bytes when upgrading FlutterFire; the CSP regression test deliberately checks the current package pin. Root HTML and public runtime configuration use `no-store`. An older open page can retain old headers; test a fresh navigation after deploying CSP changes. The separate Python worker retains its own network-denying CSP.

### Import downloaded SDK configuration without manual JSON editing

`scripts/firebase-config.mjs` selects Android clients by package name, checks project/sender/app identities, and maps actual SDK fields into ignored Dart configuration. A Firebase download may contain **both** Android client entries; this is supported and each build selects its matching package. It never infers a web app ID/API key from Android configuration. Export each actual web SDK object as JSON from Project settings, or save the output of `firebase apps:sdkconfig WEB APP_ID --project PROJECT_ID --json`.

```sh
node scripts/firebase-config.mjs --project YOUR_PROJECT_ID --services /private/path/google-services.json --student-web /private/path/student-web-sdk.json --admin-web /private/path/admin-web-sdk.json --student-origin https://YOUR_STUDENT_HOST --admin-origin https://YOUR_ADMIN_HOST --student-site-key YOUR_PUBLIC_STUDENT_SITE_KEY --admin-site-key YOUR_PUBLIC_ADMIN_SITE_KEY --vapid-key YOUR_PUBLIC_VAPID_KEY
```

All parameters here are public client data or local paths, not private keys/passwords. Omit web files while they are unavailable to generate only the two Android configurations; existing web files are not overwritten in that case. The command validates all inputs before writing and keeps `FIREBASE_CONFIGURED=false` by default. Only after configuration/testing is approved, append `--enable`; incomplete inputs are rejected. This client switch does not enable the server or satisfy the Phase 1/2 gates. Server credentials never enter these JSON files.

### Optional FlutterFire CLI

```sh
dart pub global activate flutterfire_cli
flutterfire configure --project YOUR_PROJECT_ID --platforms android,web --android-package-name com.openbyteacademy.student --out lib/firebase_options_student.dart
flutterfire configure --project YOUR_PROJECT_ID --platforms android,web --android-package-name com.openbyteacademy.admin --out lib/firebase_options_admin.dart
```

Select the existing matching registrations when prompted; select the distinct web registration for each product. Do not generate or overwrite credentials. The application does not import these optional generated files; copy their public values into the JSON configuration. This avoids an accidental default app connecting both flavors to the wrong registration.

## 3. Install and run emulator gates

Use Node 24, Java 21, Flutter stable 3.50.0 with Dart 3.14, and Android SDK through Android Studio or GitHub Actions. This local environment had no Android SDK. GitHub CI subsequently built both debug APKs and unsigned release AABs; real-device and signed-release verification remain explicit gates.

```sh
npm ci --ignore-scripts
flutter pub get --enforce-lockfile
npm test
npm run test:rules
flutter analyze
flutter test
```

`test:rules` uses **demo-openbyteacademy**, synthetic accounts and fixtures; it does not use your production credentials. Never run tests that seed fixtures against production. Production import rejects `synthetic: true` packages. Tests need no owner credentials.

CLI production deployment (owner only, after emulator tests pass):

```sh
npx firebase login
npx firebase projects:list
npx firebase deploy --project YOUR_PROJECT_ID --only firestore:rules,firestore:indexes
```

Select the existing project ID explicitly. There is no `.firebaserc` default to accidentally deploy into another project. `firebase.json` enables no paid services. Index creation is asynchronous: wait for readiness in Firestore → Indexes. Rules default-deny all writes; an empty catalog is normal.

## 4. Trusted backend credentials — never client-side

Create a dedicated service account in Google Cloud IAM for this Firebase project. Grant only roles needed by implemented operations: Firebase Authentication Admin (user lookup/provision/revocation/deletion), Cloud Datastore User (Firestore), and Firebase Cloud Messaging API Admin (send). The current backend uses ordinary App Check token verification; the App Check Token Verifier role is needed if token consumption/replay protection is introduced. Check the exact roles shown by IAM; do not grant Owner/Editor. Consider separating bootstrap and runtime credentials further before production.

If Vercel workload identity is not configured, create a service account JSON key, upload its JSON **directly to Vercel encrypted environment variables**, and store an owner-run copy only in a secure secret store. Rotate/remove old keys after replacing them. Never upload the JSON to this repository or send it to an agent in chat. The Firebase Admin SDK automatically parses `FIREBASE_SERVICE_ACCOUNT_JSON` on the server. Vercel server environment variables must not use public prefixes or be passed as Dart defines.

For **each** Vercel project, Settings → Environment Variables → Production (and protected preview only if explicitly needed):

| Variable | Value |
|---|---|
| `PLATFORM_ENABLED` | `false` until reviewed smoke-test gate |
| `APP_CHECK_REQUIRED` | `true`; disabling it deliberately fails closed |
| `FIREBASE_PROJECT_ID` | Your real project ID |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Entire dedicated service account JSON, server only |
| `FIREBASE_ALLOWED_APP_IDS` | Comma-separated four allowed Firebase app IDs |
| `ALLOWED_ORIGINS` | Exact allowed HTTPS web origin(s), no wildcard |
| `CERTIFICATE_VERIFY_ORIGIN` | Trusted student HTTPS origin, e.g. your assigned student site |

Do not rely on Vercel's dashboard UI privacy to authorize admin requests: every privileged request checks a revoked-token-aware Firebase Google token, verified email claim, admin claim, bound UID, and binding epoch. App Check is additionally verified against allowed app IDs. Environment changes need redeployment.

## 5. First owner sign-in and privileged bootstrap

1. Sign into the **student** Firebase app with the intended primary Google account once. Do not use a password/anonymous provider. In Firebase Authentication → Users, confirm the provider is Google and copy your UID privately. The account must have a verified email.
2. In your trusted owner terminal/secure CI environment, provide `FIREBASE_PROJECT_ID`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `ADMIN_EMAIL` (your primary account) and `ADMIN_UID` as process environment variables. Do not put literal values in shell history. Do not add admin email/UID to student config or source.
3. Run `node scripts/bootstrap-owner.mjs`. It checks the live Auth user, verified email, and Google provider, writes a disabled binding first, sets `admin` + `adminEpoch` claims, revokes old sessions, and enables the binding last. An interruption fails closed.
4. Sign out, then sign in again on the admin product. Unauthorized accounts see Access denied and receive no management response. Confirm using an unrelated synthetic account in a dedicated test project before production.
5. Enable Google account MFA through https://myaccount.google.com/security and keep recovery codes securely offline. Firebase's verified Google identity relies on the security of that Google account.

Revoke access: run the same script with `--revoke`, then sign out. The Firestore binding is disabled immediately, even while an old token still carries an admin claim. Runtime APIs check the binding on each privileged call. For recovery: revoke the old binding, protect the compromised Google account/keys, sign in with the replacement approved primary Google account, then bootstrap the replacement UID privately. The script refuses to replace an active different owner without revocation.

**Mobile-only option:** use a trusted private GitHub environment with required reviewers for the one-time owner bootstrap, after reviewing the script. Enter email, UID and credential JSON directly in that environment's Secrets, never a workflow input or Actions log. This repository does not include a public workflow that prints or collects these values. Alternatively use Google Cloud Shell from a browser, with a temporary scoped credential and a private terminal session, then remove temporary key copies. Cloud Shell commands are owner actions, not a paid-service requirement.

## 6. App Check rollout

Firebase console → App Check → both Android apps use **Play Integrity**, with their actual release SHA-256 fingerprints. Both existing web registrations show **Fraud Defense (reCAPTCHA Enterprise)**. The Flutter web client therefore uses `ReCaptchaEnterpriseProvider`; do not enable classic reCAPTCHA or recreate the registrations to match the old v3 code. Match each app's active public Enterprise site key to its `APP_CHECK_SITE_KEY`, restrict it to that product's actual hostname, and leave checkbox challenges off. No reCAPTCHA secret key is used by the Flutter client. Check provider quotas/eligibility in console; do not enable billing.

Start with monitoring in a separate test setup, verify legitimate release installations and Google popup flows, then enforce Firestore (and Authentication where supported) in production. Never use a debug provider/token in production builds or publish a debug token. The current app deliberately uses Play Integrity, not a debug fallback. Emulator tests exercise rules independently; they do not prove Play Integrity acceptance of sideloaded APKs. Play Integrity eligibility for sideload/testing and device support must be verified on the owner's actual devices. Unsupported clients fail closed rather than silently disabling App Check.

Keep `PLATFORM_ENABLED=false` until that rollout passes. API App Check validation is mandatory from the first enabled request.

## 7. FCM and web push

Project settings → Cloud Messaging → Web configuration → generate Web Push certificate/VAPID public key. Put the **public** VAPID key into both web configs. Confirm Firebase Cloud Messaging HTTP v1 API is enabled for the project without a billing upgrade. Messaging credentials remain server-side. Android manifest includes POST_NOTIFICATIONS and requests permission only through explicit opt-in.

`node scripts/prepare-web.mjs student|admin` generates `firebase-messaging-sw.js` from that web registration's public configuration. It must be served at the root over HTTPS, same origin as the app. Run this after each corresponding Flutter web build. Opt-out removes the device token; revoked/browser-cleared permissions still need device-level verification. Token refresh and public-topic broadcast wiring are implemented, but actual Android/browser provider behavior and opt-in/refresh/unsubscribe still need real-device tests.

Test opt-in, opt-out, foreground/background messages, Android notification permission on Android 13+, browser compatibility, expired tokens and truthful accepted/failed responses. FCM accepted ≠ delivered. Notification requests reserve an idempotency ID before sending: ambiguous provider failures are not automatically resent.

## 8. Vercel and GitHub setup

See `docs/DEPLOYMENT.md` for exact projects, GitHub Secrets and signing. Student `openbyteacademy.vercel.app` and admin `openbyteacademy-admin.vercel.app` already serve setup-disabled application deployments. A preview's permanent 503 stub is not the trusted API: backend staging must include `api/`, `server/lib/`, `schemas/`, the locked production dependencies and the reviewed Vercel headers. Keep `PLATFORM_ENABLED=false` and `APP_CHECK_REQUIRED=true` while deploying that API. A 503 `SETUP_REQUIRED` response proves the disabled gate, not live Firebase authentication or database access. Never include server source, credential files or environment files under `public/`. The isolated Python project must remain free of Firebase credentials and account APIs. Hobby is for personal/noncommercial use only: the owner must confirm actual use qualifies. If it does not qualify, report the hosting blocker; do not enable a paid plan or evade terms.

Stay on Phase 1. Configure Firebase privately and report only nonsecret readiness details. Phase 2 requires owner confirmation **and** resolution of Phase 1 security/runtime/build blockers. Never set `PHASE2_READY` merely because a Firebase project exists. No automatic course generation/publication.

## Primary references (checked 2026-11-29)

- https://firebase.google.com/docs/flutter/setup
- https://firebase.google.com/docs/auth/flutter/federated-auth
- https://firebase.google.com/docs/auth/admin/custom-claims
- https://firebase.google.com/docs/app-check/flutter/default-providers
- https://firebase.google.com/docs/app-check/flutter/recaptcha-enterprise-provider
- https://firebase.google.com/docs/cloud-messaging/flutter/client
- https://firebase.google.com/docs/firestore/quotas
- https://firebase.google.com/docs/projects/billing/firebase-pricing-plans
- https://vercel.com/docs/plans/hobby
- https://vercel.com/docs/functions/limitations

### Google popup loader and CSP

Firebase popup sign-in requires the Google API loader at `https://apis.google.com/js/api.js` and its modules on the same host. Keep the exact `https://apis.google.com` script source alongside the pinned FlutterFire loader hashes. Do not replace these with broad Google wildcards, `unsafe-inline`, or `unsafe-eval`. See [Firebase supported web environments](https://firebase.google.com/docs/web/environments-js-sdk).
