import 'package:material_ui/material_ui.dart';
import 'package:flutter_markdown_plus/flutter_markdown_plus.dart';
import 'package:flutter_math_fork/flutter_math.dart';
import 'package:flutter_highlight/flutter_highlight.dart';
import 'package:flutter_highlight/themes/github.dart';

const supportedBlocks = {
  'markdown',
  'code',
  'math',
  'callout',
  'flowchart',
  'geometry',
  'chart',
  'example',
  'quiz',
  'blank',
  'steps',
  'matching',
  'coding',
};
bool safeBlock(Map<String, dynamic> b) {
  if (!supportedBlocks.contains(b['type']) ||
      b.keys.any(
        (k) => !{'id', 'type', 'text', 'language', 'label', 'data'}.contains(k),
      )) {
    return false;
  }
  final s = b['text'];
  if (b['type'] == 'markdown' && s is String && s.contains('![')) return false;
  if (b['type'] == 'math' && s is String && s.length > 2000) return false;
  if (s != null &&
      (s is! String ||
          s.length > 16000 ||
          RegExp(
            r'<\/?[a-z!]|javascript:|data:|vbscript:|file:',
            caseSensitive: false,
          ).hasMatch(s))) {
    return false;
  }
  if (b['data'] != null && (b['data'] is! Map || b['label'] is! String)) {
    return false;
  }
  return true;
}

class LessonBlocks extends StatelessWidget {
  final List<dynamic> blocks;
  const LessonBlocks(this.blocks, {super.key});
  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: blocks
        .take(80)
        .map(
          (b) => Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: BlockView(Map<String, dynamic>.from(b as Map)),
          ),
        )
        .toList(),
  );
}

class BlockView extends StatelessWidget {
  final Map<String, dynamic> block;
  const BlockView(this.block, {super.key});
  @override
  Widget build(BuildContext context) {
    if (!safeBlock(block)) {
      return const Text('This content block is unavailable.');
    }
    try {
      final content = block['text'] as String? ?? '';
      final data = Map<String, dynamic>.from(block['data'] as Map? ?? {});
      switch (block['type']) {
        case 'markdown':
          return MarkdownBody(
            data: content,
            selectable: true,
            onTapLink: (_, _, _) {
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('External links are displayed for reference.'),
                ),
              );
            },
          );
        case 'code':
        case 'coding':
          return SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: HighlightView(
              content,
              language: 'python',
              theme: githubTheme,
              padding: const EdgeInsets.all(16),
            ),
          );
        case 'math':
          return SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Math.tex(
              content,
              onErrorFallback: (_) => const Text('Formula unavailable.'),
            ),
          );
        case 'callout':
        case 'example':
          return Card(
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: SelectableText(content),
            ),
          );
        case 'quiz':
        case 'blank':
          return KnowledgeCheck(data: data, blank: block['type'] == 'blank');
        case 'steps':
        case 'matching':
          return OrderedActivity(
            data: data,
            matching: block['type'] == 'matching',
          );
        case 'geometry':
        case 'chart':
          return Semantics(
            label: block['label'] as String,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(block['label'] as String),
                SizedBox(
                  height: 230,
                  child: CustomPaint(
                    painter: DiagramPainter(block['type'] as String, data),
                    child: const SizedBox.expand(),
                  ),
                ),
              ],
            ),
          );
        case 'flowchart':
          final nodes = (data['nodes'] as List).take(20);
          final edges = (data['edges'] as List).take(30);
          return Semantics(
            label: block['label'] as String,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(block['label'] as String),
                Wrap(
                  spacing: 12,
                  runSpacing: 12,
                  children: nodes
                      .map(
                        (n) => Chip(label: Text('${n['id']}: ${n['label']}')),
                      )
                      .toList(),
                ),
                ...edges.map((e) => Text('${e['from']} → ${e['to']}')),
              ],
            ),
          );
      }
    } catch (_) {
      return const Text('This content block is unavailable.');
    }
    return const Text('Unsupported content version.');
  }
}

class KnowledgeCheck extends StatefulWidget {
  final Map<String, dynamic> data;
  final bool blank;
  const KnowledgeCheck({super.key, required this.data, required this.blank});
  @override
  State<KnowledgeCheck> createState() => _KnowledgeCheckState();
}

class _KnowledgeCheckState extends State<KnowledgeCheck> {
  String? choice;
  bool checked = false;
  bool hint = false;
  @override
  Widget build(BuildContext context) => Card(
    child: Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            widget.data['prompt'] as String,
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: 12),
          if (widget.blank)
            TextField(
              onChanged: (s) => setState(() {
                choice = s;
                checked = false;
              }),
              decoration: const InputDecoration(labelText: 'Your answer'),
            )
          else
            Wrap(
              spacing: 10,
              runSpacing: 8,
              children: (widget.data['options'] as List)
                  .map(
                    (o) => ChoiceChip(
                      label: Text(o as String),
                      selected: choice == o,
                      onSelected: (_) => setState(() {
                        choice = o;
                        checked = false;
                      }),
                    ),
                  )
                  .toList(),
            ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 12,
            children: [
              FilledButton(
                onPressed: choice == null
                    ? null
                    : () => setState(() => checked = true),
                child: const Text('Check answer'),
              ),
              TextButton(
                onPressed: () => setState(() => hint = !hint),
                child: const Text('Show hint'),
              ),
            ],
          ),
          if (checked)
            Text(
              choice == widget.data['answer']
                  ? 'Correct. Well done!'
                  : 'Try again. Use the hint if you need it.',
            ),
          if (hint) Text(widget.data['hint'] as String),
          const Text('Practice only. This does not verify an exam result.'),
        ],
      ),
    ),
  );
}

class OrderedActivity extends StatefulWidget {
  final Map<String, dynamic> data;
  final bool matching;
  const OrderedActivity({
    super.key,
    required this.data,
    required this.matching,
  });
  @override
  State<OrderedActivity> createState() => _OrderedActivityState();
}

class _OrderedActivityState extends State<OrderedActivity> {
  late List<String> items;
  bool checked = false;
  @override
  void initState() {
    super.initState();
    items = List<String>.from(widget.data['items'] as List).reversed.toList();
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        widget.matching ? 'Arrange matching pairs' : 'Put the steps in order',
      ),
      ...items.asMap().entries.map(
        (e) => ListTile(
          title: Text(e.value),
          leading: Text('${e.key + 1}'),
          trailing: IconButton(
            tooltip: 'Move up',
            icon: const Icon(Icons.arrow_upward),
            onPressed: e.key == 0
                ? null
                : () => setState(() {
                    final v = items.removeAt(e.key);
                    items.insert(e.key - 1, v);
                    checked = false;
                  }),
          ),
        ),
      ),
      FilledButton(
        onPressed: () => setState(() => checked = true),
        child: const Text('Check order'),
      ),
      if (checked)
        Text(
          items.join('\n') ==
                  List<String>.from(widget.data['items'] as List).join('\n')
              ? 'Correct order.'
              : 'Keep trying.',
        ),
    ],
  );
}

class DiagramPainter extends CustomPainter {
  final String type;
  final Map<String, dynamic> data;
  DiagramPainter(this.type, this.data);
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = const Color(0xff2563eb)
      ..strokeWidth = 3;
    try {
      if (type == 'geometry') {
        final points = (data['points'] as List)
            .take(30)
            .map(
              (v) => Offset(
                (v['x'] as num).toDouble() / 100 * (size.width - 40) + 20,
                (v['y'] as num).toDouble() / 100 * (size.height - 40) + 20,
              ),
            )
            .toList();
        if (points.length < 2) return;
        final path = Path()..moveTo(points.first.dx, points.first.dy);
        for (final v in points.skip(1)) {
          path.lineTo(v.dx, v.dy);
        }
        if (data['closed'] == true) path.close();
        canvas.drawPath(path, p..style = PaintingStyle.stroke);
        var i = 0;
        for (final v in (data['points'] as List).take(30)) {
          final tp = TextPainter(
            text: TextSpan(
              text: v['label'] as String,
              style: const TextStyle(color: Color(0xff2563eb), fontSize: 16),
            ),
            textDirection: TextDirection.ltr,
          )..layout();
          tp.paint(canvas, points[i++] + const Offset(4, -20));
        }
      } else {
        final values = List<num>.from(data['values'] as List).take(30).toList();
        if (values.isEmpty) return;
        final max = values.fold<double>(
          1,
          (a, b) => a > b.abs() ? a : b.abs().toDouble(),
        );
        final w = size.width / values.length;
        for (var i = 0; i < values.length; i++) {
          final h = values[i].abs() / max * (size.height - 45);
          canvas.drawRect(
            Rect.fromLTWH(i * w + 8, size.height - 30 - h, w - 16, h),
            p,
          );
          final tp = TextPainter(
            text: TextSpan(
              text: '${data['labels'][i]}: ${values[i]}',
              style: const TextStyle(color: Color(0xff2563eb), fontSize: 12),
            ),
            textDirection: TextDirection.ltr,
          )..layout(maxWidth: w);
          tp.paint(canvas, Offset(i * w, size.height - 25));
        }
      }
    } catch (_) {
      /* Invalid diagrams display no executable fallback. */
    }
  }

  @override
  bool shouldRepaint(DiagramPainter old) => old.data != data;
}
