import 'dart:convert';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'platform_service.dart';

class LearningDashboard extends StatefulWidget {
  final PlatformService service;
  final bool questsOnly;
  const LearningDashboard({
    super.key,
    required this.service,
    this.questsOnly = false,
  });
  @override
  State<LearningDashboard> createState() => _LearningDashboardState();
}

class _LearningDashboardState extends State<LearningDashboard> {
  Map<String, dynamic>? data;
  bool busy = false;
  String? error;
  @override
  void initState() {
    super.initState();
    if (widget.service.user != null) load();
  }

  Future<void> load() async {
    final accountUid = widget.service.user?.uid;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final value = await widget.service.call('learningStats', {});
      if (!mounted || widget.service.user?.uid != accountUid) return;
      widget.service.learningSnapshot = value;
      if (mounted) setState(() => data = value);
    } catch (_) {
      if (mounted) {
        setState(
          () => error =
              'Your learning snapshot could not be loaded. Try again when the connection is available.',
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (widget.service.user == null) {
      return Card(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                widget.questsOnly
                    ? 'Small goals. Real progress.'
                    : 'Your learning, in one place.',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 8),
              const Text(
                'Sign in with Google after setup to sync XP, streaks, earned gems, quests and course progress across your devices. Guest activity is temporary.',
              ),
              const SizedBox(height: 12),
              const Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  Chip(
                    avatar: Icon(Icons.bolt),
                    label: Text('XP & milestones'),
                  ),
                  Chip(
                    avatar: Icon(Icons.local_fire_department_outlined),
                    label: Text('At your own pace'),
                  ),
                  Chip(
                    avatar: Icon(Icons.diamond_outlined),
                    label: Text('Earned gems'),
                  ),
                ],
              ),
            ],
          ),
        ),
      );
    }
    final d = data;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                widget.questsOnly ? 'Your quests' : 'Learning snapshot',
                style: Theme.of(context).textTheme.headlineSmall,
              ),
            ),
            IconButton(
              tooltip: 'Refresh learning snapshot',
              onPressed: busy ? null : load,
              icon: const Icon(Icons.refresh),
            ),
          ],
        ),
        if (busy) const LinearProgressIndicator(),
        if (error != null)
          Padding(padding: const EdgeInsets.all(12), child: Text(error!)),
        if (d != null) ...[
          if (!widget.questsOnly) ...[
            const SizedBox(height: 16),
            LayoutBuilder(
              builder: (context, size) {
                final columns = size.maxWidth >= 680 ? 4 : 2;
                final width = (size.maxWidth - 12 * (columns - 1)) / columns;
                return Wrap(
                  spacing: 12,
                  runSpacing: 12,
                  children: [
                    metric('Total XP', '${d['totalXp']}', Icons.bolt, width),
                    metric(
                      'Gem balance',
                      '${d['gems']}',
                      Icons.diamond_outlined,
                      width,
                    ),
                    metric(
                      'Day streak',
                      '${d['streak']}',
                      Icons.local_fire_department_outlined,
                      width,
                    ),
                    metric(
                      'XP level',
                      '${d['level']}',
                      Icons.auto_awesome_outlined,
                      width,
                    ),
                  ],
                );
              },
            ),
            const SizedBox(height: 16),
            Text(
              '${d['levelXp']} / 100 XP toward the next level · ${d['totalLessons']} new lessons completed',
            ),
            LinearProgressIndicator(
              value: (d['levelXp'] as num).toDouble() / 100,
            ),
            const SizedBox(height: 20),
            Text(
              '${d['weeklyLessons']} / ${d['weeklyGoal']} new lessons this week · ${d['weeklyXp']} weekly XP',
            ),
            LinearProgressIndicator(
              value: ((d['weeklyLessons'] as num) / (d['weeklyGoal'] as num))
                  .clamp(0, 1)
                  .toDouble(),
            ),
            TextButton(
              onPressed: busy ? null : () => goals(context, d),
              child: const Text('Set my learning goals'),
            ),
            const SizedBox(height: 12),
            const Text(
              'Last 7 days · UTC',
              style: TextStyle(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 12),
            activityChart(
              List<Map<String, dynamic>>.from(d['activity'] as List),
            ),
            const SizedBox(height: 8),
            Text(
              'Best streak: ${d['bestStreak']} days. Taking a break never removes your XP or course progress.',
            ),
            const SizedBox(height: 24),
          ],
          ...List<Map<String, dynamic>>.from(d['quests'] as List).map(
            (q) => Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(child: Text(q['title'])),
                        Icon(
                          q['claimed'] == true
                              ? Icons.check_circle
                              : Icons.flag_outlined,
                          color: Theme.of(context).colorScheme.primary,
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    LinearProgressIndicator(
                      value: ((q['progress'] as num) / (q['target'] as num))
                          .clamp(0, 1)
                          .toDouble(),
                    ),
                    Text(
                      '${q['progress']} / ${q['target']} · ${q['reward']} gems · ${q['claimed'] == true ? 'Reward earned' : 'Awarded automatically on completion'}',
                    ),
                  ],
                ),
              ),
            ),
          ),
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Text(
              'Rewards come from distinct published lesson completions. The first 30 new lessons per UTC day can earn XP and gems; learning itself stays unlimited. Weekly goals reset on Monday UTC.',
            ),
          ),
        ],
      ],
    );
  }

  Widget metric(String title, String value, IconData icon, double width) =>
      SizedBox(
        width: width,
        child: Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(icon, color: Theme.of(context).colorScheme.primary),
                const SizedBox(height: 10),
                Text(value, style: Theme.of(context).textTheme.headlineMedium),
                Text(title),
              ],
            ),
          ),
        ),
      );
  Widget activityChart(List<Map<String, dynamic>> rows) {
    final maxXp = rows.fold<num>(
      1,
      (n, d) => (d['xp'] as num) > n ? d['xp'] : n,
    );
    return SizedBox(
      height: 130,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: rows
            .map(
              (d) => Expanded(
                child: Tooltip(
                  message:
                      '${d['day']}: ${d['xp']} XP, ${d['lessons']} lessons',
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 3),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        Text(
                          '${d['xp']}',
                          style: Theme.of(context).textTheme.labelSmall,
                        ),
                        const SizedBox(height: 4),
                        Container(
                          height: 8 + 70 * (d['xp'] as num) / maxXp,
                          decoration: BoxDecoration(
                            color: Theme.of(context).colorScheme.primary,
                            borderRadius: BorderRadius.circular(6),
                          ),
                        ),
                        Text(
                          (d['day'] as String).substring(5),
                          style: Theme.of(context).textTheme.labelSmall,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            )
            .toList(),
      ),
    );
  }

  Future<void> goals(BuildContext context, Map<String, dynamic> d) async {
    double daily = (d['dailyGoal'] as num).toDouble(),
        weekly = (d['weeklyGoal'] as num).toDouble();
    final save = await showDialog<bool>(
      context: context,
      builder: (c) => StatefulBuilder(
        builder: (c, update) => AlertDialog(
          title: const Text('Your pace, your goals'),
          content: SizedBox(
            width: 360,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text('${daily.round()} new lessons per day'),
                Slider(
                  value: daily,
                  min: 1,
                  max: 10,
                  divisions: 9,
                  onChanged: (v) => update(() => daily = v),
                ),
                Text('${weekly.round()} new lessons per week'),
                Slider(
                  value: weekly,
                  min: 1,
                  max: 50,
                  divisions: 49,
                  onChanged: (v) => update(() => weekly = v),
                ),
                const Text(
                  'Personal goals do not change quest rewards or award XP by themselves.',
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(c, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(c, true),
              child: const Text('Save goals'),
            ),
          ],
        ),
      ),
    );
    if (save != true || !mounted) return;
    try {
      await widget.service.call('setLearningPreferences', {
        'dailyGoal': daily.round(),
        'weeklyGoal': weekly.round(),
        'leaderboardEnabled': d['leaderboardEnabled'],
      });
      await load();
    } catch (_) {
      if (mounted) setState(() => error = 'Goals could not be saved.');
    }
  }
}

class WeeklyLeaderboard extends StatefulWidget {
  final PlatformService service;
  const WeeklyLeaderboard({super.key, required this.service});
  @override
  State<WeeklyLeaderboard> createState() => _WeeklyLeaderboardState();
}

class _WeeklyLeaderboardState extends State<WeeklyLeaderboard> {
  Map<String, dynamic>? stats, board;
  bool busy = false;
  String? error;
  @override
  void initState() {
    super.initState();
    if (widget.service.user != null) load();
  }

  Future<void> load() async {
    setState(() => busy = true);
    try {
      final values = await Future.wait([
        widget.service.call('learningStats', {}),
        widget.service.call('weeklyLeaderboard', {}),
      ]);
      if (mounted) {
        setState(() {
          stats = values[0];
          board = values[1];
          error = null;
        });
      }
    } catch (_) {
      if (mounted) setState(() => error = 'Rankings could not be loaded.');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text(
        'Weekly leaderboard',
        style: Theme.of(context).textTheme.headlineMedium,
      ),
      const SizedBox(height: 12),
      const Text(
        'Optional friendly competition, Monday–Sunday UTC. Only a generated alias, weekly XP and an equipped badge are shared. Your Google name, email and learning history stay private. You can leave at any time.',
      ),
      const SizedBox(height: 16),
      if (widget.service.user == null)
        const Text(
          'Sign in after setup to join. There are no preview players or invented rankings.',
        ),
      if (stats != null)
        SwitchListTile(
          title: const Text('Join this week’s ranking'),
          subtitle: const Text(
            'Opting out removes your current ranking entry.',
          ),
          value: stats!['leaderboardEnabled'] == true,
          onChanged: busy
              ? null
              : (enabled) async {
                  setState(() => busy = true);
                  try {
                    await widget.service.call('setLearningPreferences', {
                      'dailyGoal': stats!['dailyGoal'],
                      'weeklyGoal': stats!['weeklyGoal'],
                      'leaderboardEnabled': enabled,
                    });
                    await load();
                  } catch (_) {
                    if (mounted) {
                      setState(() {
                        busy = false;
                        error = 'Your preference could not be saved.';
                      });
                    }
                  }
                },
        ),
      if (busy) const LinearProgressIndicator(),
      if (error != null) Text(error!),
      if (board?['joined'] == true) ...[
        Text('Week of ${board!['week']} · Your weekly XP: ${board!['ownXp']}'),
        const SizedBox(height: 12),
        if ((board!['rows'] as List).isEmpty)
          const Text(
            'No ranked activity yet this week. Complete a new published lesson to get started.',
          ),
        ...List<Map<String, dynamic>>.from(board!['rows'] as List).map(
          (row) => Card(
            child: ListTile(
              leading: Text('#${row['rank']}'),
              title: Text(
                '${row['alias']}${row['isYou'] == true ? ' · You' : ''}',
              ),
              subtitle: Text('${row['xp']} XP'),
              trailing: Icon(
                row['badge'] == 'orbit-badge'
                    ? Icons.public
                    : row['badge'] == 'byte-badge'
                    ? Icons.code
                    : Icons.school_outlined,
              ),
            ),
          ),
        ),
        const Text(
          'Showing up to 20 learners. Positions beyond this list are not estimated.',
        ),
      ],
      const SizedBox(height: 16),
      const Text(
        'XP reflects recorded lesson completions, not a verified skill qualification. Exams and certificates are assessed separately.',
      ),
    ],
  );
}

class GemShop extends StatefulWidget {
  final PlatformService service;
  const GemShop({super.key, required this.service});
  @override
  State<GemShop> createState() => _GemShopState();
}

class _GemShopState extends State<GemShop> {
  List<Map<String, dynamic>> items = [];
  Map<String, dynamic>? stats;
  String? message;
  bool busy = false;
  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    final accountUid = widget.service.user?.uid;
    setState(() => busy = true);
    try {
      final catalog = widget.service.user == null
          ? jsonDecode(await rootBundle.loadString('schemas/shop-v1.json'))
                as Map
          : await widget.service.call('shopCatalog', {});
      final value = widget.service.user == null
          ? null
          : await widget.service.call('learningStats', {});
      if (!mounted || widget.service.user?.uid != accountUid) return;
      widget.service.learningSnapshot = value;
      if (mounted) {
        setState(() {
          items = List<Map<String, dynamic>>.from(catalog['items'] as List);
          stats = value;
        });
      }
    } catch (_) {
      if (mounted) setState(() => message = 'The shop could not be loaded.');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> act(String operation, String itemId) async {
    final item = items.firstWhere((i) => i['id'] == itemId);
    if (operation == 'buyItem') {
      final accepted = await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          title: const Text('Spend earned gems?'),
          content: Text(
            'Buy ${item['title']} for ${item['price']} earned gems? Gems have no cash value.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(c, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(c, true),
              child: const Text('Confirm purchase'),
            ),
          ],
        ),
      );
      if (accepted != true || !mounted) return;
    }
    setState(() => busy = true);
    try {
      final result = await widget.service.call(operation, {
        'itemId': itemId,
        if (operation == 'buyItem') 'expectedPrice': item['price'],
      });
      if (mounted) {
        setState(
          () => message = operation == 'equipItem'
              ? 'Appearance equipped.'
              : result['status'] == 'already_owned'
              ? 'You already own this item.'
              : 'Purchase confirmed.',
        );
      }
      await load();
    } catch (_) {
      if (mounted) {
        setState(() {
          busy = false;
          message =
              'Not completed. Check your gem balance or connection, then retry. Rest-day tokens are limited to two.';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text('Gem shop', style: Theme.of(context).textTheme.headlineMedium),
      const SizedBox(height: 12),
      const Text(
        'Earn gems through new lessons and quests. Spend them on optional appearance items and rest-day tokens. No real-money purchases, random rewards or paid learning access.',
      ),
      const SizedBox(height: 16),
      if (stats == null)
        const Text(
          'Browse the actual item catalog below. Sign in after setup to earn gems and make purchases.',
        ),
      if (stats != null)
        Text(
          '${stats!['gems']} gems · ${stats!['restDays']} rest-day tokens',
          style: Theme.of(context).textTheme.titleLarge,
        ),
      if (busy) const LinearProgressIndicator(),
      if (message != null)
        Padding(padding: const EdgeInsets.all(12), child: Text(message!)),
      ...items.map((item) {
        final owned =
            (stats?['ownedItems'] as List? ?? []).contains(item['id']) &&
            item['kind'] != 'restDay';
        final equipped =
            stats?['activeTheme'] == item['id'] ||
            stats?['activeBadge'] == item['id'];
        return Card(
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(
                      item['kind'] == 'editorTheme'
                          ? Icons.palette_outlined
                          : item['kind'] == 'restDay'
                          ? Icons.spa_outlined
                          : Icons.workspace_premium_outlined,
                      color: Theme.of(context).colorScheme.primary,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        item['title'],
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(item['description']),
                const SizedBox(height: 12),
                if (item['kind'] == 'editorTheme')
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(16),
                    margin: const EdgeInsets.only(bottom: 12),
                    color: item['id'] == 'ocean-editor'
                        ? const Color(0xff082f49)
                        : const Color(0xff1e1635),
                    child: const Text(
                      '# Your editor, your style',
                      style: TextStyle(
                        fontFamily: 'monospace',
                        color: Color(0xffdbeafe),
                      ),
                    ),
                  ),
                Wrap(
                  spacing: 12,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text('${item['price']} gems'),
                    FilledButton.tonal(
                      onPressed:
                          busy ||
                              stats == null ||
                              equipped ||
                              item['kind'] == 'restDay' &&
                                  (stats?['restDays'] ?? 0) >= 2
                          ? null
                          : () => act(
                              owned ? 'equipItem' : 'buyItem',
                              item['id'],
                            ),
                      child: Text(
                        equipped
                            ? 'Equipped'
                            : owned
                            ? 'Equip'
                            : stats == null
                            ? 'Sign-in required'
                            : 'Buy with gems',
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      }),
    ],
  );
}
