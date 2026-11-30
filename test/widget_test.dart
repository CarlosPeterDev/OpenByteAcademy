import 'dart:convert';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:openbyteacademy/src/app.dart';
import 'package:openbyteacademy/src/platform_service.dart';
import 'package:openbyteacademy/src/blocks.dart';
import 'package:openbyteacademy/src/learning_hub.dart';

void main() {
  testWidgets(
    'guest sees empty catalog, disclosure and responsive navigation',
    (tester) async {
      tester.view.physicalSize = const Size(390, 1100);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(
        AcademyApp(service: PlatformService(admin: false)),
      );
      await tester.pumpAndSettle();
      expect(
        find.text('Guest session · Progress is not saved'),
        findsOneWidget,
      );
      expect(find.textContaining('Setup preview: explore'), findsNothing);
      expect(find.textContaining('Service setup is pending.'), findsNothing);
      expect(
        find.text('No courses have been published yet. Come back soon.'),
        findsOneWidget,
      );
      await tester.tap(find.byTooltip('Toggle navigation'));
      await tester.pumpAndSettle();
      expect(find.text('Courses'), findsWidgets);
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
  testWidgets(
    'unsupported test host never substitutes simulated Python output',
    (tester) async {
      debugDefaultTargetPlatformOverride = TargetPlatform.linux;
      addTearDown(() => debugDefaultTargetPlatformOverride = null);
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(body: SingleChildScrollView(child: Playground())),
        ),
      );
      expect(
        find.text('Open the Python playground on Android or the web.'),
        findsOneWidget,
      );
      expect(
        find.textContaining('Python execution is unavailable'),
        findsNothing,
      );
      expect(find.textContaining('No execution results.'), findsNothing);
    },
  );

  testWidgets(
    'mobile header keeps the complete brand without large setup cards',
    (tester) async {
      tester.view.physicalSize = const Size(320, 1000);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(
        AcademyApp(service: PlatformService(admin: false)),
      );
      await tester.pumpAndSettle();
      expect(find.text('OpenByte'), findsOneWidget);
      expect(find.byTooltip('More options'), findsOneWidget);
      expect(
        find.textContaining('Setup preview: explore the interface'),
        findsNothing,
      );
      expect(find.textContaining('Service setup is pending.'), findsNothing);
      expect(
        find.text('Guest session · Progress is not saved'),
        findsOneWidget,
      );
      expect(tester.takeException(), isNull);
    },
  );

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
    final shop = ids.begin('buyItem', {
      'itemId': 'midnight-editor',
      'expectedPrice': 40,
    });
    expect(
      ids.begin('buyItem', {'itemId': 'midnight-editor', 'expectedPrice': 40}),
      shop,
    );
  });

  testWidgets('guest shop shows real catalog but cannot spend or equip', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: GemShop(service: PlatformService(admin: false)),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('40 gems'), findsOneWidget);
    expect(find.text('Sign-in required'), findsNWidgets(5));
    for (final button in tester.widgetList<FilledButton>(
      find.byType(FilledButton),
    )) {
      expect(button.onPressed, isNull);
    }
    expect(tester.takeException(), isNull);
  });

  testWidgets('guest rankings contain no invented learner records', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: WeeklyLeaderboard(service: PlatformService(admin: false)),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('no preview players'), findsOneWidget);
    expect(find.byType(SwitchListTile), findsNothing);
    expect(find.textContaining('Coder-'), findsNothing);
  });

  testWidgets(
    'first open follows system theme and a manual choice overrides it',
    (tester) async {
      tester.platformDispatcher.platformBrightnessTestValue = Brightness.dark;
      addTearDown(tester.platformDispatcher.clearPlatformBrightnessTestValue);
      await tester.pumpWidget(
        AcademyApp(service: PlatformService(admin: false)),
      );
      await tester.pumpAndSettle();
      expect(
        tester.widget<MaterialApp>(find.byType(MaterialApp)).themeMode,
        ThemeMode.system,
      );
      expect(
        Theme.of(tester.element(find.byType(Workspace))).brightness,
        Brightness.dark,
      );
      await tester.tap(find.byTooltip('Switch theme'));
      await tester.pumpAndSettle();
      expect(
        Theme.of(tester.element(find.byType(Workspace))).brightness,
        Brightness.light,
      );
      tester.platformDispatcher.platformBrightnessTestValue = Brightness.light;
      await tester.pumpAndSettle();
      tester.platformDispatcher.platformBrightnessTestValue = Brightness.dark;
      await tester.pumpAndSettle();
      expect(
        Theme.of(tester.element(find.byType(Workspace))).brightness,
        Brightness.light,
      );
    },
  );

  testWidgets('untouched theme tracks system appearance changes', (
    tester,
  ) async {
    tester.platformDispatcher.platformBrightnessTestValue = Brightness.light;
    addTearDown(tester.platformDispatcher.clearPlatformBrightnessTestValue);
    await tester.pumpWidget(AcademyApp(service: PlatformService(admin: false)));
    await tester.pumpAndSettle();
    expect(
      Theme.of(tester.element(find.byType(Workspace))).brightness,
      Brightness.light,
    );
    tester.platformDispatcher.platformBrightnessTestValue = Brightness.dark;
    await tester.pumpAndSettle();
    expect(
      Theme.of(tester.element(find.byType(Workspace))).brightness,
      Brightness.dark,
    );
  });

  testWidgets('mobile playground fills the body without a second page scroll', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 700);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(AcademyApp(service: PlatformService(admin: false)));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Toggle navigation'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Playground').last);
    await tester.pumpAndSettle();
    final editor = find.byType(Playground);
    expect(editor, findsOneWidget);
    expect(
      find.ancestor(of: editor, matching: find.byType(SingleChildScrollView)),
      findsNothing,
    );
    expect(tester.getRect(editor).left, 0);
    expect(tester.getSize(editor).width, 390);
    expect(tester.getRect(editor).bottom, lessThanOrEqualTo(700));
    await tester.tap(find.byTooltip('Toggle focus mode'));
    await tester.pumpAndSettle();
    expect(tester.getRect(editor).top, 0);
    expect(tester.takeException(), isNull);
  });

  testWidgets('tablet rail collapses and editor focus hides navigation', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(834, 1100);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(AcademyApp(service: PlatformService(admin: false)));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Playground'));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Toggle focus mode'));
    await tester.pumpAndSettle();
    expect(find.byTooltip('Toggle navigation'), findsNothing);
    expect(find.byTooltip('Dashboard'), findsNothing);
    await tester.tap(find.byTooltip('Toggle focus mode'));
    await tester.pumpAndSettle();
    expect(find.byTooltip('Toggle navigation'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  test(
    'sign-out clears local per-account cosmetic and learning snapshot',
    () async {
      final service = PlatformService(admin: false);
      service.learningSnapshot = {'gems': 100, 'activeTheme': 'ocean-editor'};
      await service.signOut();
      expect(service.learningSnapshot, isNull);
    },
  );
}
