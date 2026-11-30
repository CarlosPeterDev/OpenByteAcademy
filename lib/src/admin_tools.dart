import 'dart:convert';
import 'package:material_ui/material_ui.dart';
import 'platform_service.dart';
import 'blocks.dart';

class DraftWorkbench extends StatefulWidget {
  final PlatformService service;
  final String initialCourse;
  final Future<void> Function(String, String) onPreview;
  const DraftWorkbench({
    super.key,
    required this.service,
    required this.onPreview,
    this.initialCourse = '',
  });
  @override
  State<DraftWorkbench> createState() => _DraftWorkbenchState();
}

class _DraftWorkbenchState extends State<DraftWorkbench> {
  final course = TextEditingController();
  final newVersion = TextEditingController();
  final source = TextEditingController();
  List<Map<String, dynamic>> versions = [];
  String? cursor, lesson;
  Map<String, dynamic>? validatedFiles;
  String message = '';
  bool busy = false;
  @override
  void initState() {
    super.initState();
    course.text = widget.initialCourse;
  }

  @override
  void didUpdateWidget(covariant DraftWorkbench oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialCourse != widget.initialCourse) {
      course.text = widget.initialCourse;
      versions = [];
      cursor = null;
    }
  }

  @override
  void dispose() {
    course.dispose();
    newVersion.dispose();
    source.dispose();
    super.dispose();
  }

  Future<void> run(Future<void> Function() task) async {
    setState(() {
      busy = true;
      message = '';
    });
    try {
      await task();
    } catch (_) {
      if (mounted) {
        setState(
          () => message =
              'Could not complete this action. Check the package schema, version ID, connection and owner access.',
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Map<String, dynamic> files() {
    if (utf8.encode(source.text).length > 1000000) {
      throw const FormatException('Editor input is too large.');
    }
    return Map<String, dynamic>.from(jsonDecode(source.text) as Map);
  }

  Future<void> history({bool next = false}) => run(() async {
    final result = await widget.service.call('versions', {
      'courseId': course.text.trim(),
      if (next && cursor != null) 'after': cursor,
    });
    if (mounted) {
      setState(() {
        final rows = List<Map<String, dynamic>>.from(
          result['versions'] as List,
        );
        versions = next ? [...versions, ...rows] : rows;
        cursor = result['next'] as String?;
        message = versions.isEmpty ? 'No saved versions for this course.' : '';
      });
    }
  });
  Future<void> edit(String version) => run(() async {
    if (source.text.isNotEmpty &&
        !await ask('Replace the editor contents with this saved version?')) {
      return;
    }
    final result = await widget.service.call('draftSource', {
      'courseId': course.text.trim(),
      'versionId': version,
    });
    if (mounted) {
      setState(() {
        source.text = const JsonEncoder.withIndent(
          '  ',
        ).convert(result['files']);
        validatedFiles = null;
        lesson = null;
        message =
            'Loaded $version. Clone to a new version ID before saving changes. Nothing has been published.';
      });
    }
  });
  Future<bool> ask(String text) async =>
      await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          title: const Text('Please confirm'),
          content: Text(text),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(c, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(c, true),
              child: const Text('Confirm'),
            ),
          ],
        ),
      ) ??
      false;
  @override
  Widget build(BuildContext context) {
    final lessonPaths =
        validatedFiles?.keys
            .where((key) => key.startsWith('lessons/'))
            .toList() ??
        <String>[];
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Draft editor & version history',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 8),
            const Text(
              'Author package JSON or clone a saved version. Validation and saving are separate from publishing. Existing versions stay immutable.',
            ),
            const SizedBox(height: 16),
            TextField(
              controller: course,
              enabled: !busy,
              decoration: const InputDecoration(labelText: 'Course ID'),
              maxLength: 80,
              onChanged: (_) => setState(() {
                versions = [];
                cursor = null;
              }),
            ),
            Align(
              alignment: Alignment.centerLeft,
              child: OutlinedButton(
                onPressed: busy ? null : history,
                child: const Text('Load version history'),
              ),
            ),
            ...versions.map(
              (v) => Card(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${v['id']} · ${v['title']}',
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                      Text(
                        '${v['lessonCount']} lessons · ${v['published'] == true ? 'Published version' : 'Unpublished version'}',
                      ),
                      Wrap(
                        spacing: 8,
                        children: [
                          TextButton(
                            onPressed: busy ? null : () => edit(v['id']),
                            child: const Text('Load into editor'),
                          ),
                          TextButton(
                            onPressed: busy
                                ? null
                                : () => run(
                                    () => widget.onPreview(
                                      course.text.trim(),
                                      v['id'],
                                    ),
                                  ),
                            child: const Text('Preview version'),
                          ),
                          TextButton(
                            onPressed:
                                busy ||
                                    v['published'] == true ||
                                    v['complete'] != true
                                ? null
                                : () => run(() async {
                                    if (!await ask(
                                      'Publish ${v['id']} for all learners? This replaces the current published pointer and can restore an older version.',
                                    )) {
                                      return;
                                    }
                                    await widget.service.call('publish', {
                                      'courseId': course.text.trim(),
                                      'versionId': v['id'],
                                      'confirmed': true,
                                    });
                                    if (mounted) {
                                      setState(
                                        () => message =
                                            'Published pointer updated. Reload version history to refresh status.',
                                      );
                                    }
                                  }),
                            child: const Text('Publish / restore'),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
            if (cursor != null)
              TextButton(
                onPressed: busy ? null : () => history(next: true),
                child: const Text('Load more versions'),
              ),
            const Divider(height: 32),
            TextField(
              controller: source,
              enabled: !busy,
              maxLength: 1000000,
              minLines: 8,
              maxLines: 18,
              keyboardType: TextInputType.multiline,
              style: const TextStyle(fontFamily: 'monospace', fontSize: 13),
              decoration: const InputDecoration(
                labelText: 'Package files JSON',
                helperText:
                    'Object mapping manifest.json and lessons/<id>.json to their JSON content. See the package schema.',
                alignLabelWithHint: true,
              ),
              onChanged: (_) => setState(() {
                validatedFiles = null;
                lesson = null;
              }),
            ),
            TextField(
              controller: newVersion,
              enabled: !busy,
              maxLength: 80,
              decoration: const InputDecoration(
                labelText: 'New immutable version ID',
              ),
            ),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                OutlinedButton(
                  onPressed: busy
                      ? null
                      : () => run(() async {
                          final value = files();
                          final manifest = Map<String, dynamic>.from(
                            value['manifest.json'] as Map,
                          );
                          final id = newVersion.text.trim();
                          if (!RegExp(r'^[a-zA-Z0-9_-]{1,80}$').hasMatch(id) ||
                              id == manifest['versionId']) {
                            throw const FormatException(
                              'New version ID required.',
                            );
                          }
                          manifest['versionId'] = id;
                          value['manifest.json'] = manifest;
                          setState(() {
                            source.text = const JsonEncoder.withIndent(
                              '  ',
                            ).convert(value);
                            validatedFiles = null;
                            lesson = null;
                            message =
                                'Editor cloned locally. Validate and save to create the draft.';
                          });
                        }),
                  child: const Text('Clone to new version'),
                ),
                OutlinedButton(
                  onPressed: busy
                      ? null
                      : () => run(() async {
                          final value = files();
                          final result = await widget.service.call(
                            'validateDraft',
                            {'files': value},
                          );
                          if (mounted) {
                            setState(() {
                              validatedFiles = value;
                              lesson = value.keys
                                  .where((k) => k.startsWith('lessons/'))
                                  .firstOrNull;
                              message =
                                  'Validated ${result['lessons']} lessons. No data has been saved or published.';
                            });
                          }
                        }),
                  child: const Text('Validate package'),
                ),
                FilledButton(
                  onPressed: busy || validatedFiles == null
                      ? null
                      : () => run(() async {
                          final result = await widget.service.call(
                            'saveDraft',
                            {'files': files()},
                          );
                          if (mounted) {
                            setState(() {
                              course.text = result['courseId'];
                              message =
                                  'Saved draft ${result['versionId']}. Preview it, then publish explicitly when ready.';
                            });
                          }
                        }),
                  child: const Text('Save immutable draft'),
                ),
              ],
            ),
            if (busy)
              const Padding(
                padding: EdgeInsets.all(12),
                child: LinearProgressIndicator(),
              ),
            if (message.isNotEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 12),
                child: Text(message, key: const ValueKey('draft-status')),
              ),
            if (lessonPaths.isNotEmpty) ...[
              const Divider(height: 32),
              DropdownButtonFormField<String>(
                initialValue: lesson,
                decoration: const InputDecoration(
                  labelText: 'Validated lesson preview',
                ),
                items: lessonPaths
                    .map(
                      (path) =>
                          DropdownMenuItem(value: path, child: Text(path)),
                    )
                    .toList(),
                onChanged: (value) => setState(() => lesson = value),
              ),
              const SizedBox(height: 16),
              if (lesson != null)
                LessonBlocks(
                  (validatedFiles![lesson] as Map)['blocks'] as List,
                ),
            ],
          ],
        ),
      ),
    );
  }
}

class RewardPolicyEditor extends StatefulWidget {
  final PlatformService service;
  const RewardPolicyEditor({super.key, required this.service});
  @override
  State<RewardPolicyEditor> createState() => _RewardPolicyEditorState();
}

class _RewardPolicyEditorState extends State<RewardPolicyEditor> {
  final xp = TextEditingController(), milestones = TextEditingController();
  int? version;
  bool busy = false;
  String message = '';
  @override
  void dispose() {
    xp.dispose();
    milestones.dispose();
    super.dispose();
  }

  Future<void> load() async {
    setState(() => busy = true);
    try {
      final p = await widget.service.call('rewardPolicy', {});
      if (mounted) {
        setState(() {
          version = p['version'];
          xp.text = '${p['xpPerLesson']}';
          milestones.text = (p['milestones'] as List).join(', ');
          message = 'Loaded policy v$version.';
        });
      }
    } catch (_) {
      if (mounted) {
        setState(
          () =>
              message = 'Could not load the active policy. Check owner access.',
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text('Reward policy', style: Theme.of(context).textTheme.headlineMedium),
      const SizedBox(height: 12),
      const Text(
        'Changes apply to newly completed lessons only. Earned XP and achievements are preserved; retries never award XP again. Saving creates a new policy version.',
      ),
      const SizedBox(height: 20),
      Align(
        alignment: Alignment.centerLeft,
        child: OutlinedButton(
          onPressed: busy ? null : load,
          child: const Text('Load active policy'),
        ),
      ),
      TextField(
        controller: xp,
        maxLength: 4,
        keyboardType: TextInputType.number,
        decoration: const InputDecoration(
          labelText: 'XP per new lesson (1–1000)',
        ),
      ),
      TextField(
        controller: milestones,
        maxLength: 160,
        decoration: const InputDecoration(
          labelText: 'Lesson milestones',
          helperText:
              'Up to 20 increasing, unique counts, separated by commas; blank means none.',
        ),
      ),
      const SizedBox(height: 16),
      FilledButton(
        onPressed: busy || version == null
            ? null
            : () async {
                final amount = int.tryParse(xp.text.trim());
                final counts = milestones.text.trim().isEmpty
                    ? <int?>[]
                    : milestones.text
                          .split(',')
                          .map((s) => int.tryParse(s.trim()))
                          .toList();
                if (amount == null ||
                    amount < 1 ||
                    amount > 1000 ||
                    counts.any((n) => n == null)) {
                  setState(() => message = 'Enter valid whole numbers.');
                  return;
                }
                final approved = await showDialog<bool>(
                  context: context,
                  builder: (c) => AlertDialog(
                    title: const Text('Update rewards?'),
                    content: const Text(
                      'This creates a new policy for future lesson completions. Existing rewards will not be recalculated.',
                    ),
                    actions: [
                      TextButton(
                        onPressed: () => Navigator.pop(c, false),
                        child: const Text('Cancel'),
                      ),
                      FilledButton(
                        onPressed: () => Navigator.pop(c, true),
                        child: const Text('Save policy'),
                      ),
                    ],
                  ),
                );
                if (approved != true || !mounted) return;
                setState(() => busy = true);
                try {
                  final p = await widget.service.call('saveRewardPolicy', {
                    'expectedVersion': version,
                    'xpPerLesson': amount,
                    'milestones': counts.cast<int>(),
                  });
                  if (mounted) {
                    setState(() {
                      version = p['version'];
                      message = 'Policy v$version saved.';
                    });
                  }
                } catch (_) {
                  if (mounted) {
                    setState(
                      () => message =
                          'Not saved. Reload the policy if another edit was made, and check the allowed milestone limits.',
                    );
                  }
                } finally {
                  if (mounted) setState(() => busy = false);
                }
              },
        child: const Text('Save new policy version'),
      ),
      if (busy)
        const Padding(
          padding: EdgeInsets.all(12),
          child: LinearProgressIndicator(),
        ),
      Padding(
        padding: const EdgeInsets.symmetric(vertical: 12),
        child: Text(message),
      ),
    ],
  );
}
