# OpenByteAcademy

Phase 1 implementation in one Flutter codebase with separate student/admin entry points, Android flavors and web build targets. Free, English, online-only learning. No real courses, paid services or production credentials included.

**Status: Phase 1 in progress; not production-ready.** Do not enable production or begin Phase 2 until `docs/IMPLEMENTATION_CHECKLIST.md` blockers are resolved. Python execution fails closed while secure isolation is unproven. No deployment or release is claimed.

- [Firebase setup](FIREBASE_SETUP.md)
- [Implementation evidence and open gates](docs/IMPLEMENTATION_CHECKLIST.md)
- [Data model and access matrix](docs/DATA_MODEL.md)
- [Course package authoring/validation](docs/COURSE_PACKAGE.md)
- [Security review](docs/SECURITY.md)
- [Deployment, signing, releases and rollback](docs/DEPLOYMENT.md)

```sh
npm ci --ignore-scripts
npm test
npm run test:rules
flutter pub get --enforce-lockfile
flutter analyze
flutter test
flutter run -d chrome -t lib/main_student.dart
```

Without configuration, the student app shows truthful empty/setup states; the admin app denies management access. Guests create no learning writes. To configure actual Firebase, follow the setup file and use secure stores for all privileged secrets. The current GitHub repository is public: CI does not upload admin binaries. Course creation/publication remains a later owner-approved phase.
