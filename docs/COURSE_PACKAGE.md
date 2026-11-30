# OpenByte Course Package v1

One ZIP, UTF-8 JSON only:

```
manifest.json
lessons/<stable-lesson-id>.json
```

`schemas/manifest-v1.schema.json` and `schemas/lesson-v1.schema.json` define the transport shape. `server/lib/package.mjs` and `content.mjs` are the authoritative semantic validators and must also pass: schemas alone do not validate references, answer inclusion, safe links or decompression. The deterministic Admin Prompt Creator explicitly requires authors to read both contracts.

The only included package is **synthetic**, only for development/emulator tests. It is not a Python course and the production import endpoint rejects it. Invalid traversal/duplicate/HTML ZIPs are regression fixtures. Nothing is automatically seeded or bundled into app catalog assets.

Import limits: 1,000,000 ZIP bytes, 3,000,000 expanded bytes, 120 files, 200,000 bytes/file, 80 lessons, 80 blocks/lesson. Reject encrypted archives, symlinks, directories, duplicate entries, unsafe paths, unreferenced files and unsupported types. ZIP entry names must exactly match `manifest.json` or `lessons/[A-Za-z0-9_-]+.json`. Lesson ID must match its filename. Never execute archive content. No arbitrary images, audio, video, binaries, Python files, HTML, templates or external embeds.

Blocks: Markdown, Python code, LaTeX, callout, example, coding text, safe flowchart nodes/edges, structured geometry points, charts, practice quiz/blank, steps, matching. Geometry uses a 0..100 coordinate space and <=30 labelled points. Charts <=30 finite values. Flowcharts <=20 nodes/30 valid edges. Practice answers are educational and public; final exam keys are separated server-side at import. Every diagram/activity needs an accessible label. Matching uses validated `{left,right}` pairs and accessible selection controls; it does not require dragging. Markdown links are displayed but never launched automatically; scripts/raw HTML/unsafe protocols are rejected.

Validate locally:

```sh
npm ci --ignore-scripts
npm run validate -- path/to/course.zip
```

Diagnostics return `{valid:false,code:...}` and a failing process exit code. Examples: `UNSAFE_ZIP_ENTRY`, `ZIP_EXPANSION_LIMIT`, `UNSUPPORTED_BLOCK`, `UNSAFE_CONTENT`, `INVALID_EXAM`, `LESSON_PATH_ID_MISMATCH`. Corrupt ZIP/UTF-8/JSON is rejected with deterministic generic diagnostics, never exposed stack traces. Valid output includes checksum and immutable version identifiers.

Workflow: select ZIP → validate on server → atomic immutable draft → owner preview (same LessonBlocks renderer) → optional expiring verified-user tester grant → explicit confirmed publish. Import retry with same checksum reuses the version; a changed checksum under an existing ID is rejected. Import does not publish. Restore old content by publishing an existing immutable version ID. Archive/unpublish preserve learning records. Physical version deletion is deliberately unavailable pending a reference-safe cleanup implementation.

For copyrighted sources, study ideas/pedagogy and create independent explanations, examples, exercises and projects. Preserve source URLs, license and notes. Do not reproduce protected course wording or proprietary assets, claim source access not obtained, or hide unavailable sources. Owner-selected real course production is Phase 3 only, with separate approval and manual import.
