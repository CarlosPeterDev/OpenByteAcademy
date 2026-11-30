import 'dart:convert';
import 'package:file_picker/file_picker.dart';
import 'package:material_ui/material_ui.dart';
import 'platform_service.dart';
import 'blocks.dart';
import 'prompt_creator.dart';
import 'admin_tools.dart';
import 'learning_hub.dart';
import 'python_surface.dart';

Future<void> launch({required bool admin}) async {
  WidgetsFlutterBinding.ensureInitialized();
  final service = PlatformService(admin: admin);
  runApp(AcademyApp(service: service));
  await service.initialize();
}

class AcademyApp extends StatefulWidget {
  final PlatformService service;
  const AcademyApp({super.key, required this.service});
  @override
  State<AcademyApp> createState() => _AcademyAppState();
}

class _AcademyAppState extends State<AcademyApp> {
  ThemeMode mode = ThemeMode.system;
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: widget.service.admin ? 'OpenByteAcademy Admin' : 'OpenByteAcademy',
    debugShowCheckedModeBanner: false,
    themeMode: mode,
    theme: ThemeData(
      useMaterial3: true,
      colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xff2563eb)),
      scaffoldBackgroundColor: const Color(0xfff7f9fc),
      inputDecorationTheme: const InputDecorationTheme(
        border: OutlineInputBorder(),
      ),
      cardTheme: const CardThemeData(elevation: 0, margin: EdgeInsets.zero),
    ),
    darkTheme: ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      colorScheme: ColorScheme.fromSeed(
        seedColor: const Color(0xff6395ff),
        brightness: Brightness.dark,
      ),
    ),
    home: Workspace(
      service: widget.service,
      onTheme: () => setState(() {
        final dark =
            mode == ThemeMode.dark ||
            (mode == ThemeMode.system &&
                WidgetsBinding.instance.platformDispatcher.platformBrightness ==
                    Brightness.dark);
        mode = dark ? ThemeMode.light : ThemeMode.dark;
      }),
    ),
  );
}

const destinations = [
  'Dashboard',
  'Courses',
  'Playground',
  'Progress',
  'Achievements',
  'Insights',
  'Quests',
  'Weekly leaderboard',
  'Gem shop',
  'Bookmarks',
  'Certificates',
  'Profile',
  'Settings',
  'Feedback',
  'Notifications',
  'Help',
];

class Workspace extends StatefulWidget {
  final PlatformService service;
  final VoidCallback onTheme;
  const Workspace({super.key, required this.service, required this.onTheme});
  @override
  State<Workspace> createState() => _WorkspaceState();
}

class _WorkspaceState extends State<Workspace> {
  String page = 'Dashboard';
  bool expanded = true;
  bool tabletExpanded = false;
  bool focus = false;
  int revision = 0;
  final scaffold = GlobalKey<ScaffoldState>();
  PlatformService get service => widget.service;
  @override
  void initState() {
    super.initState();
    service.addListener(update);
  }

  @override
  void dispose() {
    service.removeListener(update);
    super.dispose();
  }

  void update() {
    if (mounted) setState(() => revision++);
  }

  void select(String p) {
    setState(() {
      page = p;
      focus = false;
    });
    if (scaffold.currentState?.isDrawerOpen ?? false) {
      Navigator.of(context).pop();
    }
  }

  Future<void> action(Future<dynamic> Function() fn) async {
    try {
      await fn();
      if (mounted) setState(() => revision++);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final wide = MediaQuery.sizeOf(context).width >= 1100;
    final tablet = MediaQuery.sizeOf(context).width >= 700;
    final items = [
      ...destinations,
      if (service.admin && service.owner) ...[
        'Course manager',
        'Reward policy',
        'Tester access',
        'User lookup',
        'Notification composer',
        'Prompt creator',
        'Support',
        'Audit log',
        'Import reports',
      ],
    ];
    Widget navigation({bool labels = true}) => ListView(
      padding: EdgeInsets.all(labels ? 12 : 8),
      children: [
        if (labels)
          const Padding(
            padding: EdgeInsets.all(12),
            child: Text(
              'LEARN',
              style: TextStyle(letterSpacing: 2, fontWeight: FontWeight.bold),
            ),
          ),
        ...items.map(
          (p) => Tooltip(
            message: labels ? '' : p,
            child: ListTile(
              selected: page == p,
              selectedTileColor: Theme.of(context).colorScheme.primaryContainer,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
              leading: labels ? Icon(iconFor(p)) : null,
              title: labels
                  ? Text(p)
                  : Semantics(label: p, child: Icon(iconFor(p))),
              onTap: () => select(p),
            ),
          ),
        ),
        const Divider(),
        if (labels)
          const Padding(
            padding: EdgeInsets.all(12),
            child: Text('Free. Online. Yours to learn.'),
          ),
      ],
    );
    return Scaffold(
      key: scaffold,
      drawer: tablet
          ? null
          : Drawer(
              width: tablet ? 320 : 300,
              child: SafeArea(child: navigation()),
            ),
      appBar: focus && page == 'Playground'
          ? null
          : AppBar(
              toolbarHeight: 76,
              leading: IconButton(
                tooltip: 'Toggle navigation',
                icon: const Icon(Icons.menu),
                onPressed: () {
                  if (wide) {
                    setState(() => expanded = !expanded);
                  } else if (tablet) {
                    setState(() => tabletExpanded = !tabletExpanded);
                  } else {
                    scaffold.currentState!.openDrawer();
                  }
                },
              ),
              titleSpacing: 0,
              title: FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
                child: Semantics(
                  label: service.admin
                      ? 'OpenByte Academy Admin'
                      : 'OpenByte Academy',
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Image.asset(
                        'assets/brand/openbyte-mark.png',
                        width: 32,
                        height: 32,
                        excludeFromSemantics: true,
                      ),
                      const SizedBox(width: 8),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'OpenByte',
                            style: TextStyle(
                              fontSize: 20,
                              fontWeight: FontWeight.w800,
                              letterSpacing: -.5,
                            ),
                          ),
                          Text(
                            service.admin ? 'ACADEMY · ADMIN' : 'ACADEMY',
                            style: const TextStyle(
                              fontSize: 9,
                              fontWeight: FontWeight.w600,
                              letterSpacing: 2,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              actions: [
                IconButton(
                  tooltip: 'Search courses',
                  onPressed: () => select('Courses'),
                  icon: const Icon(Icons.search),
                ),
                if (MediaQuery.sizeOf(context).width < 600)
                  PopupMenuButton<String>(
                    tooltip: 'More options',
                    onSelected: (value) {
                      if (value == 'theme') {
                        widget.onTheme();
                      } else {
                        select('Profile');
                      }
                    },
                    itemBuilder: (_) => const [
                      PopupMenuItem(
                        value: 'theme',
                        child: Text('Switch theme'),
                      ),
                      PopupMenuItem(value: 'profile', child: Text('Profile')),
                    ],
                  )
                else ...[
                  IconButton(
                    tooltip: 'Switch theme',
                    onPressed: widget.onTheme,
                    icon: const Icon(Icons.brightness_6_outlined),
                  ),
                  IconButton(
                    tooltip: 'Profile',
                    onPressed: () => select('Profile'),
                    icon: const Icon(Icons.account_circle_outlined),
                  ),
                ],
                const SizedBox(width: 8),
              ],
            ),
      bottomNavigationBar: service.user == null && !service.admin
          ? SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 8,
                ),
                child: Text(
                  'Guest session · Progress is not saved',
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ),
            )
          : null,
      body: Row(
        children: [
          if (tablet && !focus)
            SizedBox(
              width: (wide ? expanded : tabletExpanded) ? 224 : 80,
              child: navigation(labels: wide ? expanded : tabletExpanded),
            ),
          Expanded(
            child: page == 'Playground' && !service.admin
                ? content()
                : SingleChildScrollView(
                    padding: EdgeInsets.all(tablet ? 32 : 20),
                    child: Align(
                      alignment: Alignment.topCenter,
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 1200),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            if (service.error != null) Notice(service.error!),
                            if (service.admin && !service.owner) ...[
                              const SizedBox(height: 30),
                              Text(
                                service.user == null
                                    ? 'Owner sign-in'
                                    : 'Access denied',
                                style: Theme.of(
                                  context,
                                ).textTheme.headlineMedium,
                              ),
                              const SizedBox(height: 12),
                              const Text(
                                'Only the provisioned owner account can access administration.',
                              ),
                              const SizedBox(height: 20),
                              FilledButton(
                                onPressed: service.busy || !service.ready
                                    ? null
                                    : () => action(
                                        service.user == null
                                            ? service.signIn
                                            : service.signOut,
                                      ),
                                child: Text(
                                  service.user == null
                                      ? 'Sign in with Google'
                                      : 'Sign out',
                                ),
                              ),
                            ] else
                              KeyedSubtree(
                                key: ValueKey(
                                  '${service.user?.uid ?? 'guest'}-$page',
                                ),
                                child: content(),
                              ),
                          ],
                        ),
                      ),
                    ),
                  ),
          ),
        ],
      ),
    );
  }

  Widget content() {
    switch (page) {
      case 'Dashboard':
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Learn something new.',
              style: Theme.of(
                context,
              ).textTheme.headlineLarge?.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 8),
            const Text('Your free path to real-world tech skills.'),
            const SizedBox(height: 28),
            Wrap(
              spacing: 12,
              runSpacing: 12,
              children: [
                ActionChip(
                  avatar: const Icon(Icons.code),
                  label: const Text('Open the editor'),
                  onPressed: () => select('Playground'),
                ),
                ActionChip(
                  avatar: const Icon(Icons.help_outline),
                  label: const Text('How this platform works'),
                  onPressed: () => select('Help'),
                ),
                ActionChip(
                  avatar: const Icon(Icons.privacy_tip_outlined),
                  label: const Text('Privacy & settings'),
                  onPressed: () => select('Settings'),
                ),
              ],
            ),
            const SizedBox(height: 20),
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: Theme.of(context).colorScheme.primaryContainer,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'YOUR NEXT BYTE',
                    style: TextStyle(letterSpacing: 2),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'Build at your own pace.',
                    style: Theme.of(context).textTheme.headlineMedium,
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'Explore published courses, try code, and put your knowledge into practice.',
                  ),
                  const SizedBox(height: 20),
                  FilledButton(
                    onPressed: () => select('Courses'),
                    child: const Text('Explore courses'),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 28),
            LearningDashboard(service: service),
            const SizedBox(height: 20),
            if (service.user != null) ...[
              ResumeCard(service: service),
              const SizedBox(height: 20),
            ],
            Catalog(service: service, key: ValueKey('dash-$revision')),
            if (service.admin) ...[
              const SizedBox(height: 20),
              RemoteView(
                load: () => service.call('adminSummary', {}),
                builder: (d) =>
                    Text('Registered learners: ${d['registeredUsers']}'),
              ),
            ],
          ],
        );
      case 'Courses':
        return Catalog(service: service, key: ValueKey('catalog-$revision'));
      case 'Playground':
        return Playground(
          focus: focus,
          onFocus: () => setState(() => focus = !focus),
          themeId: service.learningSnapshot?['activeTheme'] as String?,
        );
      case 'Insights':
        return LearningDashboard(service: service);
      case 'Quests':
        return LearningDashboard(service: service, questsOnly: true);
      case 'Weekly leaderboard':
        return WeeklyLeaderboard(service: service);
      case 'Gem shop':
        return GemShop(service: service);
      case 'Progress':
      case 'Achievements':
      case 'Bookmarks':
      case 'Certificates':
        if (service.user == null) return signInGate();
        return LearningRecords(
          key: ValueKey('$page-${service.user!.uid}-$revision'),
          service: service,
          page: page,
        );
      case 'Profile':
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Your profile',
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 20),
            Text(service.user?.displayName ?? 'Guest learner'),
            const SizedBox(height: 12),
            const Text('Your profile is private. No public student directory.'),
            const SizedBox(height: 20),
            FilledButton(
              onPressed: service.busy || !service.ready
                  ? null
                  : () => action(
                      service.user == null ? service.signIn : service.signOut,
                    ),
              child: Text(
                service.user == null ? 'Sign in with Google' : 'Sign out',
              ),
            ),
            if (service.user != null)
              OperationForm(
                title: 'Open a course preview',
                fields: const ['Course ID', 'Version ID'],
                submit: (v) async {
                  try {
                    final preview = await service.version(v[0], v[1]);
                    if (mounted) {
                      await Navigator.push(
                        context,
                        MaterialPageRoute<void>(
                          builder: (_) => CourseScreen(
                            service: service,
                            course: {'id': v[0], 'title': preview['title']},
                            previewVersion: v[1],
                          ),
                        ),
                      );
                    }
                    return {'status': 'previewed'};
                  } catch (_) {
                    throw StateError(
                      'Preview unavailable. Check your invitation and access expiry.',
                    );
                  }
                },
              ),
          ],
        );
      case 'Settings':
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Settings', style: Theme.of(context).textTheme.headlineMedium),
            const SizedBox(height: 20),
            ListTile(
              title: const Text('Appearance'),
              trailing: TextButton(
                onPressed: widget.onTheme,
                child: const Text('Switch theme'),
              ),
            ),
            const Notice(
              'Learning requires an internet connection. No offline course downloads.',
            ),
            const Text(
              'Privacy: no advertising or analytics. Google sign-in is optional. Signed-in learning data is stored in Firebase for syncing. Notification tokens are stored only after opt-in. Guest activity is never saved. You can delete your account and learning records below.',
            ),
            const SizedBox(height: 20),
            FilledButton.tonal(
              onPressed: service.user == null
                  ? null
                  : () => action(() async {
                      if (await confirm(
                        context,
                        'Delete your account and learning records? This cannot be undone.',
                      )) {
                        await service.call('deleteAccount', {
                          'confirmed': true,
                        });
                        await service.signOut();
                      }
                    }),
              child: const Text('Delete account'),
            ),
          ],
        );
      case 'Feedback':
        return service.user == null
            ? signInGate()
            : OperationForm(
                title: 'Send feedback',
                fields: const ['Message'],
                submit: (v) => service.call('feedback', {
                  'message': v[0],
                  'courseId': null,
                }),
              );
      case 'Notifications':
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            RemoteView(
              load: service.announcements,
              builder: (rows) => Column(
                children: [
                  ...((rows ?? []) as List).map(
                    (r) => ListTile(
                      title: Text(r['title']),
                      subtitle: Text(r['body']),
                    ),
                  ),
                ],
              ),
            ),
            if (service.user != null)
              RemoteView(
                load: () => service.personal('notifications'),
                builder: (rows) => Column(
                  children: [
                    ...((rows ?? []) as List).map(
                      (r) => ListTile(
                        title: Text(r['title']),
                        subtitle: Text(r['body']),
                      ),
                    ),
                  ],
                ),
              ),
            Text(
              'Notifications',
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 12),
            const Text(
              'Choose whether this device receives learning announcements.',
            ),
            const SizedBox(height: 20),
            Wrap(
              spacing: 12,
              children: [
                FilledButton(
                  onPressed: service.user == null
                      ? null
                      : () => action(() => service.notifications(true)),
                  child: const Text('Enable notifications'),
                ),
                TextButton(
                  onPressed: service.user == null
                      ? null
                      : () => action(() => service.notifications(false)),
                  child: const Text('Disable notifications'),
                ),
              ],
            ),
          ],
        );
      case 'Prompt creator':
        return const PromptCreator();
      case 'Reward policy':
        return RewardPolicyEditor(service: service);
      case 'Help':
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Make your next byte count.',
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 12),
            const Text(
              'Account services are being configured. You can use the Python playground now; sign-in and saved learning will follow after setup.',
            ),
            const SizedBox(height: 20),
            const ExpansionTile(
              title: Text('Learning as a guest'),
              children: [
                Padding(
                  padding: EdgeInsets.all(16),
                  child: Text(
                    'Guest practice is temporary. Your code, answers, progress, XP and bookmarks are not saved. Sign in before starting if you want learning records to sync.',
                  ),
                ),
              ],
            ),
            const ExpansionTile(
              title: Text('Using the editor'),
              children: [
                Padding(
                  padding: EdgeInsets.all(16),
                  child: Text(
                    'Write Python, open Standard input when needed, and choose Run. Stop cancels execution; Reset clears your temporary code. Each run has a fresh Python environment, with a five-second execution limit.',
                  ),
                ),
              ],
            ),
            const ExpansionTile(
              title: Text('Courses and certificates'),
              children: [
                Padding(
                  padding: EdgeInsets.all(16),
                  child: Text(
                    'The catalog only shows explicitly published course versions. Certificates require a verified server-graded final exam; they do not claim formal accreditation. There are no real courses in this preview.',
                  ),
                ),
              ],
            ),
            const ExpansionTile(
              title: Text('Getting around'),
              children: [
                Padding(
                  padding: EdgeInsets.all(16),
                  child: Text(
                    'Use the menu on phones. Tablets and desktops have a collapsible navigation rail. Search opens the course catalog. The theme button switches light and dark appearance.',
                  ),
                ),
              ],
            ),
            const ExpansionTile(
              title: Text('Your account and privacy'),
              children: [
                Padding(
                  padding: EdgeInsets.all(16),
                  child: Text(
                    'Profiles are private, notifications require opt-in, and the app does not initialize Analytics or advertising. Account deletion is available in Settings after sign-in and backend setup.',
                  ),
                ),
              ],
            ),
          ],
        );
      case 'Course manager':
        return CourseManager(service: service);
      case 'User lookup':
        return OperationForm(
          title: 'Find a registered user',
          fields: const ['Verified email'],
          submit: (v) => service.call('lookup', {'email': v[0]}),
        );
      case 'Tester access':
        return OperationForm(
          title: 'Grant version preview',
          fields: const [
            'Course ID',
            'Version ID',
            'Verified email',
            'Days (1–30)',
          ],
          submit: (v) => service.call('grant', {
            'courseId': v[0],
            'versionId': v[1],
            'email': v[2],
            'days': int.tryParse(v[3]),
          }),
        );
      case 'Notification composer':
        return OperationForm(
          title: 'Send notification',
          fields: const [
            'Title',
            'Message',
            'Internal destination (optional)',
            'Recipient UIDs (comma separated, or all for public broadcast)',
          ],
          confirmSend: true,
          submit: (v) => service.call('notify', {
            'title': v[0],
            'message': v[1],
            'destination': v[2].isEmpty ? null : v[2],
            'broadcast': v[3].trim() == 'all',
            'recipients': v[3].trim() == 'all'
                ? <String>[]
                : v[3].split(',').map((s) => s.trim()).toList(),
            'confirmed': true,
          }),
        );
      case 'Audit log':
      case 'Import reports':
        return RemoteView(
          key: ValueKey('$page-$revision'),
          load: () => service.managementRecords(
            page == 'Audit log' ? 'audit' : 'importReports',
          ),
          builder: (rows) => Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(page, style: Theme.of(context).textTheme.headlineMedium),
              const SizedBox(height: 16),
              if ((rows as List).isEmpty)
                const EmptyState(
                  title: 'No records yet',
                  message: 'Verified management activity will appear here.',
                ),
              ...rows.map(
                (r) => Card(
                  child: ListTile(
                    title: Text(
                      r['action'] ?? '${r['courseId']} / ${r['versionId']}',
                    ),
                    subtitle: Text(
                      page == 'Import reports'
                          ? '${r['status']} · ${r['lessonCount']} lessons · ${r['checksum']}'
                          : '${r['at']}',
                    ),
                  ),
                ),
              ),
            ],
          ),
        );
      case 'Support':
        return Column(
          children: [
            OperationForm(
              title: 'Continue requested account deletion',
              fields: const ['UID from deletion request'],
              submit: (v) => service.call('processDeletion', {'uid': v[0]}),
            ),
            RemoteView(
              load: () => service.call('adminSummary', {}),
              builder: (d) => Column(
                children: [
                  const Notice(
                    'Firebase Spark quotas are shared by all app registrations. Monitor usage in Firebase console. No automatic upgrades.',
                  ),
                  ...((d['feedback'] ?? []) as List).map(
                    (f) => ListTile(
                      title: Text(f['message']),
                      subtitle: Text(f['status']),
                      trailing: TextButton(
                        onPressed: () => action(
                          () => service.call('feedbackStatus', {
                            'id': f['id'],
                            'status': 'resolved',
                          }),
                        ),
                        child: const Text('Resolve'),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        );
    }
    return const SizedBox.shrink();
  }

  Widget signInGate() => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const Text(
        'Sign in to save and sync your learning. Guest activity cannot be transferred.',
      ),
      const SizedBox(height: 20),
      FilledButton(
        onPressed: service.ready && !service.busy
            ? () => action(service.signIn)
            : null,
        child: const Text('Sign in with Google'),
      ),
    ],
  );
}

IconData iconFor(String name) => switch (name) {
  'Insights' => Icons.insights_outlined,
  'Quests' => Icons.flag_outlined,
  'Weekly leaderboard' => Icons.leaderboard_outlined,
  'Gem shop' => Icons.diamond_outlined,
  'Reward policy' => Icons.tune,
  'Dashboard' => Icons.dashboard_outlined,
  'Courses' => Icons.school_outlined,
  'Playground' => Icons.code,
  'Progress' => Icons.insights,
  'Achievements' => Icons.emoji_events_outlined,
  'Bookmarks' => Icons.bookmark_border,
  'Certificates' => Icons.workspace_premium_outlined,
  'Profile' => Icons.person_outline,
  'Settings' => Icons.settings_outlined,
  'Notifications' => Icons.notifications_outlined,
  _ => Icons.tune,
};

class Notice extends StatelessWidget {
  final String text;
  const Notice(this.text, {super.key});
  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.only(bottom: 16),
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: Theme.of(context).colorScheme.surfaceContainerHighest,
      borderRadius: BorderRadius.circular(12),
    ),
    child: Text(text),
  );
}

class EmptyState extends StatelessWidget {
  final String title, message;
  const EmptyState({super.key, required this.title, required this.message});
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 36),
    child: Column(
      children: [
        const Icon(
          Icons.auto_stories_outlined,
          size: 48,
          color: Color(0xff2563eb),
        ),
        const SizedBox(height: 16),
        Text(title, style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 8),
        Text(message, textAlign: TextAlign.center),
      ],
    ),
  );
}

class RemoteView extends StatefulWidget {
  final Future<dynamic> Function() load;
  final Widget Function(dynamic) builder;
  const RemoteView({super.key, required this.load, required this.builder});
  @override
  State<RemoteView> createState() => _RemoteViewState();
}

class _RemoteViewState extends State<RemoteView> {
  late Future<dynamic> data;
  @override
  void initState() {
    super.initState();
    data = widget.load();
  }

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: data,
    builder: (c, s) {
      if (s.connectionState != ConnectionState.done) {
        return const Padding(
          padding: EdgeInsets.all(32),
          child: Center(child: CircularProgressIndicator()),
        );
      }
      if (s.hasError) {
        return Column(
          children: [
            const Notice(
              'Could not load this information. Check your connection and access.',
            ),
            TextButton(
              onPressed: () => setState(() => data = widget.load()),
              child: const Text('Retry'),
            ),
          ],
        );
      }
      return widget.builder(s.data);
    },
  );
}

Future<bool> confirm(BuildContext context, String message) async =>
    await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Please confirm'),
        content: Text(message),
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

class Catalog extends StatefulWidget {
  final PlatformService service;
  const Catalog({super.key, required this.service});
  @override
  State<Catalog> createState() => _CatalogState();
}

class _CatalogState extends State<Catalog> {
  List<Map<String, dynamic>> rows = [];
  bool loading = true;
  String? error;
  String search = '';
  String? selectedScope;
  bool more = false;
  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load({bool next = false}) async {
    setState(() => loading = true);
    try {
      final r = await widget.service.catalog(
        after: next && rows.isNotEmpty ? rows.last['id'] as String : null,
      );
      if (mounted) {
        setState(() {
          rows = next ? [...rows, ...r] : r;
          more = r.length == 20;
          error = null;
        });
      }
    } catch (_) {
      if (mounted) setState(() => error = 'Courses could not be loaded.');
    }
    if (mounted) setState(() => loading = false);
  }

  @override
  Widget build(BuildContext context) {
    final filtered = rows
        .where((d) => selectedScope == null || d['scope'] == selectedScope)
        .where(
          (d) => '${d['title']} ${d['scope']}'.toLowerCase().contains(
            search.toLowerCase(),
          ),
        )
        .toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Explore courses',
          style: Theme.of(context).textTheme.headlineMedium,
        ),
        const SizedBox(height: 8),
        const Text('Find a path that fits your goals.'),
        const SizedBox(height: 20),
        TextField(
          decoration: const InputDecoration(
            labelText: 'Search loaded courses',
            prefixIcon: Icon(Icons.search),
          ),
          onChanged: (s) => setState(() => search = s),
        ),
        const SizedBox(height: 16),
        Wrap(
          spacing: 8,
          children: [
            ChoiceChip(
              label: const Text('All scopes'),
              selected: selectedScope == null,
              onSelected: (_) => setState(() => selectedScope = null),
            ),
            ...rows
                .map((r) => r['scope'] as String)
                .toSet()
                .map(
                  (scope) => ChoiceChip(
                    label: Text(scope),
                    selected: selectedScope == scope,
                    onSelected: (_) => setState(() => selectedScope = scope),
                  ),
                ),
          ],
        ),
        if (loading) const LinearProgressIndicator(),
        if (error != null) ...[
          Notice(error!),
          TextButton(onPressed: load, child: const Text('Retry')),
        ] else if (filtered.isEmpty && !loading)
          EmptyState(
            title: search.isEmpty
                ? 'Your next chapter is on its way'
                : 'No matches',
            message: search.isEmpty
                ? 'No courses have been published yet. Come back soon.'
                : 'Try another search or load more courses.',
          ),
        Wrap(
          spacing: 16,
          runSpacing: 16,
          children: filtered
              .map(
                (d) => SizedBox(
                  width: MediaQuery.sizeOf(context).width < 700
                      ? double.infinity
                      : 330,
                  child: Card(
                    child: Padding(
                      padding: const EdgeInsets.all(20),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Icon(Icons.terminal, color: Color(0xff2563eb)),
                          const SizedBox(height: 12),
                          Text(
                            d['title'],
                            style: Theme.of(context).textTheme.titleLarge,
                          ),
                          const SizedBox(height: 8),
                          Text(d['summary']),
                          Text(
                            (d['ratingCount'] ?? 0) > 0
                                ? '★ ${((d['ratingSum'] as num) / (d['ratingCount'] as num)).toStringAsFixed(1)} (${d['ratingCount']} ratings)'
                                : 'No ratings yet',
                          ),
                          const SizedBox(height: 12),
                          TextButton(
                            onPressed: () => Navigator.push(
                              context,
                              MaterialPageRoute<void>(
                                builder: (_) => CourseScreen(
                                  service: widget.service,
                                  course: d,
                                ),
                              ),
                            ),
                            child: const Text('View curriculum →'),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              )
              .toList(),
        ),
        if (more)
          TextButton(
            onPressed: loading ? null : () => load(next: true),
            child: const Text('Load next 20'),
          ),
      ],
    );
  }
}

class CourseScreen extends StatefulWidget {
  final PlatformService service;
  final Map<String, dynamic> course;
  final String? previewVersion;
  final String? initialLesson;
  const CourseScreen({
    super.key,
    required this.service,
    required this.course,
    this.previewVersion,
    this.initialLesson,
  });
  @override
  State<CourseScreen> createState() => _CourseScreenState();
}

class _CourseScreenState extends State<CourseScreen> {
  @override
  void initState() {
    super.initState();
    if (widget.initialLesson != null) open(widget.initialLesson!);
  }

  String? lesson;
  Map<String, dynamic>? loaded;
  String? error;
  bool busy = false;
  String get version =>
      widget.previewVersion ?? widget.course['publishedVersion'];
  Future<void> open(String id) async {
    setState(() => busy = true);
    try {
      final d = await widget.service.lesson(widget.course['id'], version, id);
      if (mounted) {
        setState(() {
          loaded = d;
          lesson = id;
          error = null;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => error =
              'Lesson is unavailable. Check connection and permissions.',
        );
      }
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(widget.course['title'] ?? 'Course')),
    body: SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (widget.previewVersion != null)
            const Notice(
              'Draft preview. Progress and certificates are disabled.',
            ),
          if (error != null) Notice(error!),
          if (busy) const LinearProgressIndicator(),
          RemoteView(
            load: () => widget.service.version(widget.course['id'], version),
            builder: (v) => Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  v['summary'] ?? '',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                const SizedBox(height: 12),
                Text('Scope: ${v['scope']}'),
                ...((v['modules'] ?? []) as List).map(
                  (m) => ExpansionTile(
                    title: Text(m['title']),
                    children: [
                      ...((m['lessons'] ?? []) as List).map((p) {
                        final id = (p as String)
                            .split('/')
                            .last
                            .replaceAll('.json', '');
                        return ListTile(
                          title: Text(id),
                          trailing: const Icon(Icons.chevron_right),
                          onTap: () => open(id),
                        );
                      }),
                    ],
                  ),
                ),
                ...((v['projects'] ?? []) as List).map(
                  (p) => ExpansionTile(
                    title: Text('Project: ${p['title']}'),
                    children: [
                      Padding(
                        padding: const EdgeInsets.all(16),
                        child: SelectableText(p['brief']),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          if (loaded != null) ...[
            const SizedBox(height: 24),
            Text(
              loaded!['title'],
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 20),
            LessonBlocks(loaded!['blocks'] as List),
            const Playground(),
            const SizedBox(height: 20),
            FilledButton(
              onPressed:
                  widget.previewVersion != null || widget.service.user == null
                  ? null
                  : () async {
                      try {
                        await widget.service.call('completeLesson', {
                          'courseId': widget.course['id'],
                          'versionId': version,
                          'lessonId': lesson,
                        });
                        if (context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Progress saved.')),
                          );
                        }
                      } catch (_) {
                        if (context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                              content: Text('Progress could not be saved.'),
                            ),
                          );
                        }
                      }
                    },
              child: const Text('Mark lesson complete'),
            ),
          ],
          if (widget.previewVersion == null) ...[
            const SizedBox(height: 20),
            Wrap(
              spacing: 12,
              children: [
                TextButton(
                  onPressed: widget.service.user == null
                      ? null
                      : () => widget.service.call('bookmark', {
                          'courseId': widget.course['id'],
                          'enabled': true,
                        }),
                  child: const Text('Bookmark course'),
                ),
                FilledButton(
                  onPressed: widget.service.user == null
                      ? null
                      : () => Navigator.push(
                          context,
                          MaterialPageRoute<void>(
                            builder: (_) => ExamScreen(
                              service: widget.service,
                              courseId: widget.course['id'],
                            ),
                          ),
                        ),
                  child: const Text('Take final exam'),
                ),
              ],
            ),
            OperationForm(
              title: 'Rate this course (1–5)',
              fields: const ['Rating'],
              submit: (v) => widget.service.call('rating', {
                'courseId': widget.course['id'],
                'value': int.tryParse(v[0]),
              }),
            ),
          ],
        ],
      ),
    ),
  );
}

class Playground extends StatelessWidget {
  final bool focus;
  final VoidCallback? onFocus;
  final String? themeId;
  const Playground({super.key, this.focus = false, this.onFocus, this.themeId});
  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      final height = constraints.hasBoundedHeight
          ? constraints.maxHeight
          : 620.0;
      return SizedBox(
        height: height,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (onFocus != null)
              Padding(
                padding: const EdgeInsets.only(left: 16, right: 4),
                child: Row(
                  children: [
                    const Expanded(
                      child: Text(
                        'Python playground',
                        style: TextStyle(fontWeight: FontWeight.w600),
                      ),
                    ),
                    IconButton(
                      tooltip: 'Toggle focus mode',
                      onPressed: onFocus,
                      icon: Icon(
                        focus ? Icons.fullscreen_exit : Icons.fullscreen,
                      ),
                    ),
                  ],
                ),
              ),
            Expanded(child: PythonSurface(themeId: themeId)),
          ],
        ),
      );
    },
  );
}

class OperationForm extends StatefulWidget {
  final String title;
  final List<String> fields;
  final Future<Map<String, dynamic>> Function(List<String>) submit;
  final bool confirmSend;
  const OperationForm({
    super.key,
    required this.title,
    required this.fields,
    required this.submit,
    this.confirmSend = false,
  });
  @override
  State<OperationForm> createState() => _OperationFormState();
}

class _OperationFormState extends State<OperationForm> {
  late List<TextEditingController> controllers;
  String? result;
  bool busy = false;
  @override
  void initState() {
    super.initState();
    controllers = widget.fields.map((_) => TextEditingController()).toList();
  }

  @override
  void dispose() {
    for (final c in controllers) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 20),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(widget.title, style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 12),
        ...widget.fields.asMap().entries.map(
          (e) => Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: TextField(
              controller: controllers[e.key],
              maxLength: 4000,
              decoration: InputDecoration(labelText: e.value),
            ),
          ),
        ),
        FilledButton(
          onPressed: busy
              ? null
              : () async {
                  if (widget.confirmSend &&
                      !await confirm(
                        context,
                        'Preview notification before sending:\n\n${widget.fields.asMap().entries.map((e) => '${e.value}: ${controllers[e.key].text}').join('\n')}\n\nSend to these opted-in devices?',
                      )) {
                    return;
                  }
                  setState(() => busy = true);
                  try {
                    final r = await widget.submit(
                      controllers.map((c) => c.text.trim()).toList(),
                    );
                    if (mounted) {
                      setState(
                        () => result = const JsonEncoder.withIndent(
                          '  ',
                        ).convert(r),
                      );
                    }
                  } catch (e) {
                    if (mounted) setState(() => result = e.toString());
                  }
                  if (mounted) setState(() => busy = false);
                },
          child: Text(busy ? 'Working…' : 'Submit'),
        ),
        if (result != null)
          Padding(
            padding: const EdgeInsets.only(top: 16),
            child: SelectableText(result!),
          ),
      ],
    ),
  );
}

class CourseManager extends StatefulWidget {
  final PlatformService service;
  const CourseManager({super.key, required this.service});
  @override
  State<CourseManager> createState() => _CourseManagerState();
}

class _CourseManagerState extends State<CourseManager> {
  String status = '';
  bool busy = false;
  int revision = 0;
  String selectedCourse = '';
  Future<void> upload() async {
    setState(() => busy = true);
    try {
      final result = await FilePicker.platform.pickFiles(
        type: FileType.custom,
        allowedExtensions: ['zip'],
        withData: true,
      );
      if (result == null) return;
      final f = result.files.single;
      if (f.size > 1000000 || f.bytes == null) {
        throw StateError('ZIP must be at most 1 MB.');
      }
      final r = await widget.service.call('import', {
        'zip': base64Encode(f.bytes!),
      });
      if (mounted) {
        setState(
          () => status =
              'Draft imported: ${r['courseId']} / ${r['versionId']}. Preview before publishing.',
        );
      }
    } catch (e) {
      if (mounted) setState(() => status = e.toString());
    } finally {
      if (mounted) {
        setState(() {
          busy = false;
          revision++;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text('Course manager', style: Theme.of(context).textTheme.headlineMedium),
      const SizedBox(height: 12),
      const Text(
        'Import a validated package into an immutable draft. Nothing publishes automatically.',
      ),
      const SizedBox(height: 16),
      FilledButton(
        onPressed: busy ? null : upload,
        child: Text(
          busy ? 'Validating and importing…' : 'Import ZIP (up to 1 MB)',
        ),
      ),
      if (status.isNotEmpty) Notice(status),
      const SizedBox(height: 20),
      DraftWorkbench(
        service: widget.service,
        initialCourse: selectedCourse,
        onPreview: (courseId, versionId) async {
          final version = await widget.service.version(courseId, versionId);
          if (context.mounted) {
            await Navigator.push(
              context,
              MaterialPageRoute<void>(
                builder: (_) => CourseScreen(
                  service: widget.service,
                  course: {'id': courseId, 'title': version['title']},
                  previewVersion: versionId,
                ),
              ),
            );
          }
        },
      ),
      RemoteView(
        key: ValueKey(revision),
        load: () => widget.service.call('adminSummary', {}),
        builder: (d) => Column(
          children: [
            ...((d['courses'] ?? []) as List).map(
              (c) => ListTile(
                title: Text(c['title']),
                subtitle: Text(c['id']),
                trailing: const Icon(Icons.history),
                onTap: () => setState(() => selectedCourse = c['id']),
              ),
            ),
          ],
        ),
      ),
      OperationForm(
        title: 'Preview draft version',
        fields: const ['Course ID', 'Version ID'],
        submit: (v) async {
          final version = await widget.service.version(v[0], v[1]);
          if (context.mounted) {
            await Navigator.push(
              context,
              MaterialPageRoute<void>(
                builder: (_) => CourseScreen(
                  service: widget.service,
                  course: {'id': v[0], 'title': version['title']},
                  previewVersion: v[1],
                ),
              ),
            );
          }
          return {'status': 'previewed'};
        },
      ),
      OperationForm(
        title: 'Publish or restore immutable version',
        fields: const ['Course ID', 'Version ID'],
        submit: (v) async {
          if (!await confirm(
            context,
            'Publish this version to all learners?',
          )) {
            return {'status': 'cancelled'};
          }
          return widget.service.call('publish', {
            'courseId': v[0],
            'versionId': v[1],
            'confirmed': true,
          });
        },
      ),
      OperationForm(
        title: 'Unpublish course',
        fields: const ['Course ID'],
        submit: (v) async {
          if (!await confirm(
            context,
            'Remove this course from the public catalog?',
          )) {
            return {'status': 'cancelled'};
          }
          return widget.service.call('unpublish', {
            'courseId': v[0],
            'confirmed': true,
          });
        },
      ),
      OperationForm(
        title: 'Archive course',
        fields: const ['Course ID'],
        submit: (v) async {
          if (!await confirm(
            context,
            'Archive this course? Learning records remain.',
          )) {
            return {'status': 'cancelled'};
          }
          return widget.service.call('archive', {
            'courseId': v[0],
            'confirmed': true,
          });
        },
      ),
      OperationForm(
        title: 'Revoke tester access',
        fields: const ['Course ID', 'Version ID', 'Verified email'],
        submit: (v) => widget.service.call('revokeTester', {
          'courseId': v[0],
          'versionId': v[1],
          'email': v[2],
        }),
      ),
    ],
  );
}

class ExamScreen extends StatefulWidget {
  final PlatformService service;
  final String courseId;
  const ExamScreen({super.key, required this.service, required this.courseId});
  @override
  State<ExamScreen> createState() => _ExamScreenState();
}

class _ExamScreenState extends State<ExamScreen> {
  Map<String, dynamic>? attempt;
  final answers = <int, String>{};
  final publicName = TextEditingController();
  String message = '';
  bool busy = false;
  @override
  void dispose() {
    publicName.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Final exam')),
    body: SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Notice(
            'Verified results are graded on the server. Attempts expire and cannot be reset locally. Practical code exams are unavailable.',
          ),
          if (attempt == null)
            FilledButton(
              onPressed: busy
                  ? null
                  : () async {
                      setState(() => busy = true);
                      try {
                        final r = await widget.service.call('startExam', {
                          'courseId': widget.courseId,
                        });
                        if (mounted) setState(() => attempt = r);
                      } catch (e) {
                        if (mounted) setState(() => message = e.toString());
                      }
                      if (mounted) setState(() => busy = false);
                    },
              child: const Text('Start attempt'),
            ),
          if (attempt != null) ...[
            Text(
              'Expires: ${DateTime.fromMillisecondsSinceEpoch(attempt!['expiresAt']).toLocal()}',
            ),
            ...((attempt!['questions'] ?? []) as List).asMap().entries.map(
              (e) => Padding(
                padding: const EdgeInsets.symmetric(vertical: 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(e.value['prompt']),
                    Wrap(
                      spacing: 12,
                      children: (e.value['options'] as List)
                          .map(
                            (o) => ChoiceChip(
                              label: Text(o),
                              selected: answers[e.key] == o,
                              onSelected: (_) =>
                                  setState(() => answers[e.key] = o),
                            ),
                          )
                          .toList(),
                    ),
                  ],
                ),
              ),
            ),
            TextField(
              controller: publicName,
              maxLength: 80,
              decoration: const InputDecoration(
                labelText: 'Optional public certificate name',
                helperText: 'Leave blank to keep your name private.',
              ),
            ),
            const SizedBox(height: 20),
            FilledButton(
              onPressed: busy
                  ? null
                  : () async {
                      setState(() => busy = true);
                      try {
                        final r = await widget.service.call('submitExam', {
                          'attemptId': attempt!['attemptId'],
                          'answers': List.generate(
                            (attempt!['questions'] as List).length,
                            (i) => answers[i] ?? '',
                          ),
                          'publicName': publicName.text.trim().isEmpty
                              ? null
                              : publicName.text.trim(),
                        });
                        if (mounted) {
                          setState(
                            () => message =
                                'Score: ${r['score']}% · ${r['passed'] ? 'Passed' : 'Keep practicing'}${r['certificateId'] != null ? ' · Certificate: ${r['certificateId']}' : ''}',
                          );
                        }
                      } catch (e) {
                        if (mounted) setState(() => message = e.toString());
                      }
                      if (mounted) setState(() => busy = false);
                    },
              child: const Text('Submit for verification'),
            ),
          ],
          const SizedBox(height: 20),
          SelectableText(message),
        ],
      ),
    ),
  );
}

class ResumeCard extends StatelessWidget {
  final PlatformService service;
  const ResumeCard({super.key, required this.service});
  @override
  Widget build(BuildContext context) => RemoteView(
    load: () => service.personal('progress'),
    builder: (rows) {
      final list = List<Map<String, dynamic>>.from(rows as List);
      if (list.isEmpty) return const SizedBox.shrink();
      list.sort(
        (a, b) => ((b['updatedAt']?.millisecondsSinceEpoch ?? 0) as int)
            .compareTo((a['updatedAt']?.millisecondsSinceEpoch ?? 0) as int),
      );
      final p = list.first;
      return Card(
        child: ListTile(
          title: const Text('Continue your journey'),
          subtitle: Text(
            '${p['completed']?.length ?? 0} lessons completed · ${p['streak'] ?? 0} day streak',
          ),
          trailing: FilledButton(
            onPressed: () async {
              try {
                final c = await service.course(p['id']);
                final v = await service.version(c['id'], c['publishedVersion']);
                final completed = List<String>.from(p['completed'] ?? []);
                final next = List<String>.from(
                  v['lessonIds'],
                ).where((l) => !completed.contains(l)).firstOrNull;
                if (context.mounted) {
                  await Navigator.push(
                    context,
                    MaterialPageRoute<void>(
                      builder: (_) => CourseScreen(
                        service: service,
                        course: c,
                        initialLesson: next,
                      ),
                    ),
                  );
                }
              } catch (_) {
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text('This course is currently unavailable.'),
                    ),
                  );
                }
              }
            },
            child: const Text('Resume'),
          ),
        ),
      );
    },
  );
}

class LearningRecords extends StatelessWidget {
  final PlatformService service;
  final String page;
  const LearningRecords({super.key, required this.service, required this.page});
  @override
  Widget build(BuildContext context) {
    final collection = {
      'Progress': 'progress',
      'Achievements': 'progress',
      'Bookmarks': 'bookmarks',
      'Certificates': 'certificates',
    }[page]!;
    return RemoteView(
      load: () => service.personal(collection),
      builder: (rows) {
        final list = rows as List;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(page, style: Theme.of(context).textTheme.headlineMedium),
            const SizedBox(height: 20),
            if (list.isEmpty)
              EmptyState(
                title: 'Nothing here yet',
                message: 'Your ${page.toLowerCase()} will appear as you learn.',
              ),
            ...list.map(
              (d) => Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        d['courseTitle'] ?? d['id'],
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                      if (page == 'Progress') ...[
                        Text(
                          '${d['completed']?.length ?? 0} lessons · ${d['xp'] ?? 0} XP · ${d['streak'] ?? 0} day streak',
                        ),
                        Text(
                          'UTC daily activity. Last awarded under policy v${d['policyVersion'] ?? 1}.',
                        ),
                      ],
                      if (page == 'Achievements')
                        Wrap(
                          spacing: 8,
                          children: [
                            ...List<String>.from(d['achievements'] ?? []).map(
                              (a) => Chip(
                                avatar: const Icon(Icons.emoji_events_outlined),
                                label: Text(a.replaceAll('-', ' ')),
                              ),
                            ),
                          ],
                        ),
                      if (page == 'Bookmarks')
                        Wrap(
                          spacing: 12,
                          children: [
                            TextButton(
                              onPressed: () async {
                                try {
                                  final c = await service.course(d['id']);
                                  if (context.mounted) {
                                    await Navigator.push(
                                      context,
                                      MaterialPageRoute<void>(
                                        builder: (_) => CourseScreen(
                                          service: service,
                                          course: c,
                                        ),
                                      ),
                                    );
                                  }
                                } catch (_) {
                                  if (context.mounted) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(
                                        content: Text(
                                          'Course no longer available.',
                                        ),
                                      ),
                                    );
                                  }
                                }
                              },
                              child: const Text('Open course'),
                            ),
                            TextButton(
                              onPressed: () async {
                                await service.call('bookmark', {
                                  'courseId': d['id'],
                                  'enabled': false,
                                });
                                if (context.mounted) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    const SnackBar(
                                      content: Text(
                                        'Bookmark removed. Reopen bookmarks to refresh.',
                                      ),
                                    ),
                                  );
                                }
                              },
                              child: const Text('Remove'),
                            ),
                          ],
                        ),
                      if (page == 'Certificates') ...[
                        Text('${d['status']} · No formal accreditation'),
                        Wrap(
                          spacing: 12,
                          children: ['png', 'pdf']
                              .map(
                                (format) => TextButton(
                                  onPressed: d['status'] != 'valid'
                                      ? null
                                      : () async {
                                          try {
                                            final r = await service.call(
                                              'downloadCertificate',
                                              {'certificateId': d['id']},
                                            );
                                            await FilePicker.platform.saveFile(
                                              dialogTitle:
                                                  'Save verified certificate',
                                              fileName:
                                                  'OpenByteAcademy-${d['id']}.$format',
                                              bytes: base64Decode(
                                                r[format] as String,
                                              ),
                                            );
                                          } catch (_) {
                                            if (context.mounted) {
                                              ScaffoldMessenger.of(
                                                context,
                                              ).showSnackBar(
                                                const SnackBar(
                                                  content: Text(
                                                    'Certificate export unavailable.',
                                                  ),
                                                ),
                                              );
                                            }
                                          }
                                        },
                                  child: Text(
                                    'Download ${format.toUpperCase()}',
                                  ),
                                ),
                              )
                              .toList(),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}
