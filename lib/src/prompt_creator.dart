import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

class PromptCreator extends StatefulWidget {
  const PromptCreator({super.key});
  @override
  State<PromptCreator> createState() => _PromptCreatorState();
}

class _PromptCreatorState extends State<PromptCreator> {
  final fields = {
    for (final name in [
      'Source URLs',
      'Title',
      'Scope and level',
      'Audience',
      'Learning objectives',
      'Depth',
      'Additional constraints',
    ])
      name: TextEditingController(),
  };
  String output = '';
  String? error;
  @override
  void dispose() {
    for (final c in fields.values) {
      c.dispose();
    }
    super.dispose();
  }

  void generate() {
    final urls = fields['Source URLs']!.text
        .split(RegExp(r'\s+'))
        .where((s) => s.isNotEmpty)
        .toList();
    if (urls.isEmpty ||
        urls.any((s) {
          final u = Uri.tryParse(s);
          return u == null ||
              u.scheme != 'https' ||
              u.host.isEmpty ||
              u.userInfo.isNotEmpty;
        })) {
      setState(() => error = 'Enter one or more HTTPS source URLs.');
      return;
    }
    setState(() {
      error = null;
      output =
          '''Create an original English Python learning course for OpenByteAcademy.
Sources: ${urls.join(', ')}
Title: ${fields['Title']!.text}
Scope and level: ${fields['Scope and level']!.text}
Audience: ${fields['Audience']!.text}
Objectives: ${fields['Learning objectives']!.text}
Depth: ${fields['Depth']!.text}
Constraints: ${fields['Additional constraints']!.text}

Read the human-authored sources lesson by lesson. Report any unavailable material; never invent access. Map prerequisites, explanations, misconceptions, practice, feedback, projects and objectively gradable final questions. Write independent original explanations, examples, tests and projects. Respect copyright and source licenses; cite sources. Do not reproduce protected wording, course structure, proprietary exercises or assets. Check accuracy and accessibility.

Deliver Course Package v1 ZIP, never publish it. Follow schemas/manifest-v1.schema.json and schemas/lesson-v1.schema.json and the semantic validator server/lib/package.mjs from this repository. Ask for those files if unavailable; do not guess their contract.
ZIP layout: manifest.json and lessons/<stable-id>.json only. No images, videos, binaries, scripts, HTML or embeds. Code examples belong only in JSON text fields and are never executable imports.
Manifest fields: schemaVersion=1, courseId, versionId, title, summary, scope, language=python, synthetic=false, modules=[{id,title,lessons:[relative JSON paths]}], projects=[{id,title,brief}], sources=[{url,license,notes}], exam={durationMinutes:1..120,passPercent:1..100,maxAttempts:1..10,questions:[{id,prompt,options,correct}]}.
Lesson: {id,title,blocks:[...]}. Block fields: id,type,text?,language?,label?,data?. Supported types: markdown, code, math, callout, flowchart, geometry, chart, example, quiz, blank, steps, matching, coding. Diagrams and activities require accessible label and validated structured data. Consult the exact schemas and validator for data structures. Exam answers stay in protected server documents after import.
Limits: ZIP <=1,000,000 bytes; expanded <=3,000,000; <=120 files; <=200,000 bytes/file; <=80 lessons; <=80 blocks/lesson. Stable unique IDs, valid references and deterministic module/lesson order. No arbitrary HTML, scripts, unsafe URLs, package downloads or external embeds.
Validate with: npm ci && npm run validate -- course.zip. Include a validation report, licensing/source notes, and list uncertainty. Return a ZIP for manual owner import and preview; never auto-publish. Do not claim successful validation unless actually run.
''';
    });
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text(
        'Course prompt creator',
        style: Theme.of(context).textTheme.headlineMedium,
      ),
      const Text('Create a prompt for an external AI. No AI API is called.'),
      ...fields.entries.map(
        (e) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 8),
          child: TextField(
            controller: e.value,
            maxLength: e.key == 'Source URLs' ? 4000 : 1000,
            decoration: InputDecoration(labelText: e.key),
          ),
        ),
      ),
      if (error != null) Text(error!),
      Wrap(
        spacing: 12,
        children: [
          FilledButton(
            onPressed: generate,
            child: const Text('Preview prompt'),
          ),
          TextButton(
            onPressed: () {
              for (final c in fields.values) {
                c.clear();
              }
              setState(() => output = '');
            },
            child: const Text('Reset'),
          ),
          TextButton(
            onPressed: output.isEmpty
                ? null
                : () async {
                    await Clipboard.setData(ClipboardData(text: output));
                    if (context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Prompt copied.')),
                      );
                    }
                  },
            child: const Text('Copy'),
          ),
        ],
      ),
      if (output.isNotEmpty)
        Padding(
          padding: const EdgeInsets.only(top: 20),
          child: SelectableText(output),
        ),
    ],
  );
}
