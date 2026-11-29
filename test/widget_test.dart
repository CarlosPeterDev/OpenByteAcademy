import 'dart:convert';
import 'dart:io';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:openbyteacademy/src/app.dart';
import 'package:openbyteacademy/src/platform_service.dart';
import 'package:openbyteacademy/src/blocks.dart';

void main() {
  testWidgets(
    'guest sees empty catalog, disclosure and responsive navigation',
    (tester) async {
      await tester.pumpWidget(
        AcademyApp(service: PlatformService(admin: false)),
      );
      await tester.pumpAndSettle();
      expect(find.textContaining('Guest mode is temporary'), findsOneWidget);
      expect(
        find.text('No courses have been published yet. Come back soon.'),
        findsOneWidget,
      );
      await tester.tap(find.byTooltip('Toggle navigation'));
      await tester.pumpAndSettle();
      expect(find.text('Certificates'), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );
  testWidgets('unconfigured admin cannot see management data', (tester) async {
    await tester.pumpWidget(AcademyApp(service: PlatformService(admin: true)));
    await tester.pumpAndSettle();
    expect(find.text('Owner sign-in'), findsOneWidget);
    expect(find.text('Course manager'), findsNothing);
  });
  testWidgets('unsafe rich blocks fail closed', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: BlockView({
            'id': 'a',
            'type': 'markdown',
            'text': '<script>alert(1)</script>',
          }),
        ),
      ),
    );
    expect(find.text('This content block is unavailable.'), findsOneWidget);
  });
  testWidgets('runner fails closed and never fabricates output', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(body: SingleChildScrollView(child: Playground())),
      ),
    );
    final button = tester.widget<FilledButton>(
      find.widgetWithText(FilledButton, 'Run'),
    );
    expect(button.onPressed, isNull);
    expect(find.text('OUTPUT\nNo execution results.'), findsOneWidget);
  });

  for (final width in [390.0, 834.0, 1440.0]) {
    testWidgets('responsive guest workspace at $width pixels', (tester) async {
      tester.view.physicalSize = Size(width, 1000);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(
        AcademyApp(service: PlatformService(admin: false)),
      );
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      await tester.tap(find.byTooltip('Toggle navigation'));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('all declarative block fixtures render without exceptions', (
    tester,
  ) async {
    final fixture =
        jsonDecode(File('fixtures/valid/lessons/l1.json').readAsStringSync())
            as Map<String, dynamic>;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: LessonBlocks(fixture['blocks'] as List),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });
  testWidgets(
    'invalid diagram and non-map blocks show deterministic placeholders',
    (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: LessonBlocks([
              'invalid',
              {
                'id': 'bad',
                'type': 'geometry',
                'label': 'Bad data',
                'data': {'points': []},
              },
            ]),
          ),
        ),
      );
      expect(find.text('This content block is unavailable.'), findsNWidgets(2));
      expect(tester.takeException(), isNull);
    },
  );

  test('notification and exam retries reuse IDs until acknowledged', () {
    final ids = PendingRequestIds();
    final payload = {'title': 'Synthetic'};
    final first = ids.begin('notify', payload);
    expect(ids.begin('notify', payload), first);
    ids.succeeded('notify', payload);
    expect(ids.begin('notify', payload), isNot(first));
    final exam = ids.begin('startExam', {'courseId': 'synthetic'});
    expect(ids.begin('startExam', {'courseId': 'synthetic'}), exam);
    ids.clear();
    expect(ids.begin('startExam', {'courseId': 'synthetic'}), isNot(exam));
  });
}
