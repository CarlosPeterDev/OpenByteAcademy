import 'dart:async';
import 'dart:convert';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_app_check/firebase_app_check.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:http/http.dart' as http;
import 'package:uuid/uuid.dart';
import 'firebase_client_config.dart';

class PlatformService extends ChangeNotifier {
  bool ready = false;
  bool owner = false;
  bool busy = false;
  bool _pushOptedIn = false;
  Map<String, dynamic>? learningSnapshot;
  final requestIds = PendingRequestIds();
  StreamSubscription<String>? _refresh;
  String? error;
  User? get user => ready ? FirebaseAuth.instance.currentUser : null;
  Map<String, String> _config = const {
    'FIREBASE_API_KEY': String.fromEnvironment('FIREBASE_API_KEY'),
    'FIREBASE_APP_ID': String.fromEnvironment('FIREBASE_APP_ID'),
    'FIREBASE_PROJECT_ID': String.fromEnvironment('FIREBASE_PROJECT_ID'),
    'FIREBASE_MESSAGING_SENDER_ID': String.fromEnvironment(
      'FIREBASE_MESSAGING_SENDER_ID',
    ),
    'FIREBASE_AUTH_DOMAIN': String.fromEnvironment('FIREBASE_AUTH_DOMAIN'),
    'APP_CHECK_SITE_KEY': String.fromEnvironment('APP_CHECK_SITE_KEY'),
    'GOOGLE_WEB_CLIENT_ID': String.fromEnvironment('GOOGLE_WEB_CLIENT_ID'),
    'API_ORIGIN': String.fromEnvironment('API_ORIGIN'),
    'FCM_VAPID_KEY': String.fromEnvironment('FCM_VAPID_KEY'),
  };
  String get apiOrigin => _config['API_ORIGIN']!;
  static const setupPreview = bool.fromEnvironment('SETUP_PREVIEW');
  static const configured =
      bool.fromEnvironment('FIREBASE_CONFIGURED') && !setupPreview;
  final bool admin;
  PlatformService({required this.admin});
  Future<void> initialize() async {
    if (!configured) return;
    try {
      if (kIsWeb && const bool.fromEnvironment('FIREBASE_RUNTIME_CONFIG')) {
        final response = await http
            .get(Uri.base.resolve('/firebase-client-config.json'))
            .timeout(const Duration(seconds: 15));
        if (response.statusCode != 200 || response.bodyBytes.length > 8192) {
          throw const FormatException('Public configuration unavailable.');
        }
        _config = FirebaseClientConfig.parseWeb(
          jsonDecode(response.body),
          origin: Uri.base.origin,
          admin: admin,
        );
      }
      await Firebase.initializeApp(
        options: FirebaseOptions(
          apiKey: _config['FIREBASE_API_KEY']!,
          appId: _config['FIREBASE_APP_ID']!,
          messagingSenderId: _config['FIREBASE_MESSAGING_SENDER_ID']!,
          projectId: _config['FIREBASE_PROJECT_ID']!,
          authDomain: _config['FIREBASE_AUTH_DOMAIN'],
        ),
      );
      await FirebaseAppCheck.instance.activate(
        providerWeb: ReCaptchaEnterpriseProvider(
          _config['APP_CHECK_SITE_KEY']!,
        ),
        providerAndroid: const AndroidPlayIntegrityProvider(),
      );
      // Activate attestation before any product SDK uses Firebase services.
      // No Firestore disk persistence, including public course content.
      FirebaseFirestore.instance.settings = const Settings(
        persistenceEnabled: false,
      );
      if (kIsWeb) {
        await FirebaseAuth.instance.setPersistence(Persistence.SESSION);
      }
      ready = true;
      await FirebaseMessaging.instance.setAutoInitEnabled(false);
      _refresh = FirebaseMessaging.instance.onTokenRefresh.listen((
        token,
      ) async {
        if (_pushOptedIn && user != null) {
          try {
            await call('device', {'token': token, 'enabled': true});
          } catch (_) {
            error = 'Notification registration needs retry.';
            notifyListeners();
          }
        }
      });
      if (user != null) await refreshIdentity();
    } catch (_) {
      error = 'Connection setup is incomplete. Please try again later.';
    }
    notifyListeners();
  }

  Future<void> refreshIdentity() async {
    owner = false;
    learningSnapshot = null;
    if (user == null) return;
    try {
      if (admin) {
        await call('adminSummary', {});
        owner = true;
      } else {
        await call('profile', {});
      }
    } catch (_) {
      owner = false;
      if (admin) {
        error = 'Access denied. This account is not the provisioned owner.';
      }
    }
  }

  Future<void> signIn() async {
    if (!ready) {
      error = 'Google sign-in will be available after Firebase setup.';
      notifyListeners();
      return;
    }
    busy = true;
    error = null;
    notifyListeners();
    try {
      if (kIsWeb) {
        await FirebaseAuth.instance.signInWithPopup(GoogleAuthProvider());
      } else {
        await GoogleSignIn.instance.initialize(
          serverClientId: _config['GOOGLE_WEB_CLIENT_ID'],
        );
        final account = await GoogleSignIn.instance.authenticate();
        final token = account.authentication.idToken;
        await FirebaseAuth.instance.signInWithCredential(
          GoogleAuthProvider.credential(idToken: token),
        );
      }
      await refreshIdentity();
    } catch (_) {
      error = 'Sign-in could not be completed. Please try again.';
    }
    busy = false;
    notifyListeners();
  }

  Future<void> signOut() async {
    if (_pushOptedIn) {
      try {
        await notifications(false);
      } catch (_) {
        try {
          await FirebaseMessaging.instance.deleteToken();
        } catch (_) {
          /* Sign-out must still revoke the local session. */
        }
      }
    }
    _pushOptedIn = false;
    learningSnapshot = null;
    requestIds.clear();
    if (ready) await FirebaseAuth.instance.signOut();
    owner = false;
    error = null;
    notifyListeners();
  }

  Future<Map<String, dynamic>> call(
    String operation,
    Map<String, dynamic> data, {
    String? requestId,
  }) async {
    if (!ready || user == null || apiOrigin.isEmpty) {
      throw StateError('Sign in and complete setup first.');
    }
    final uri = Uri.parse(apiOrigin);
    if (uri.scheme != 'https' || uri.path.isNotEmpty && uri.path != '/') {
      throw StateError('HTTPS API origin required.');
    }
    final token = await user!.getIdToken();
    final check = await FirebaseAppCheck.instance.getToken();
    final response = await http
        .post(
          uri.resolve('/api/platform'),
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer $token',
            'X-Firebase-AppCheck': check ?? '',
          },
          body: jsonEncode({
            'operation': operation,
            'data': data,
            'requestId': requestId ?? requestIds.begin(operation, data),
          }),
        )
        .timeout(const Duration(seconds: 30));
    final result = Map<String, dynamic>.from(jsonDecode(response.body) as Map);
    if (response.statusCode != 200) {
      throw StateError(result['error'] as String? ?? 'Request failed');
    }
    requestIds.succeeded(operation, data);
    return result;
  }

  Future<List<Map<String, dynamic>>> catalog({String? after}) async {
    if (!ready) return [];
    Query<Map<String, dynamic>> q = FirebaseFirestore.instance
        .collection('catalog')
        .orderBy(FieldPath.documentId)
        .limit(20);
    if (after != null) q = q.startAfter([after]);
    final result = await q.get(const GetOptions(source: Source.server));
    return result.docs.map((d) => {'id': d.id, ...d.data()}).toList();
  }

  Future<Map<String, dynamic>> version(String course, String version) async {
    if (!RegExp(r'^[a-zA-Z0-9_-]{1,80}$').hasMatch(course) ||
        !RegExp(r'^[a-zA-Z0-9_-]{1,80}$').hasMatch(version)) {
      throw StateError('Invalid course reference.');
    }
    final result = await FirebaseFirestore.instance
        .doc('courses/$course/versions/$version')
        .get(const GetOptions(source: Source.server));
    if (!result.exists) throw StateError('Course version not available.');
    return result.data()!;
  }

  Future<Map<String, dynamic>> lesson(
    String course,
    String version,
    String lesson,
  ) async {
    final result = await FirebaseFirestore.instance
        .doc('courses/$course/versions/$version/lessons/$lesson')
        .get(const GetOptions(source: Source.server));
    if (!result.exists) throw StateError('Lesson not available.');
    return result.data()!;
  }

  Future<Map<String, dynamic>> course(String id) async {
    final d = await FirebaseFirestore.instance
        .doc('catalog/$id')
        .get(const GetOptions(source: Source.server));
    if (!d.exists) throw StateError('Course is no longer published.');
    return {'id': d.id, ...d.data()!};
  }

  Future<List<Map<String, dynamic>>> managementRecords(
    String collection,
  ) async {
    if (!{'audit', 'importReports'}.contains(collection)) {
      throw StateError('Unsupported view.');
    }
    final r = await FirebaseFirestore.instance
        .collection(collection)
        .orderBy('at', descending: true)
        .limit(20)
        .get(const GetOptions(source: Source.server));
    return r.docs.map((d) => {'id': d.id, ...d.data()}).toList();
  }

  Future<List<Map<String, dynamic>>> announcements() async {
    if (!ready) return [];
    final r = await FirebaseFirestore.instance
        .collection('announcements')
        .where('public', isEqualTo: true)
        .limit(20)
        .get(const GetOptions(source: Source.server));
    return r.docs.map((d) => {'id': d.id, ...d.data()}).toList();
  }

  Future<List<Map<String, dynamic>>> personal(String collection) async {
    if (user == null) return [];
    final result = await FirebaseFirestore.instance
        .collection('users/${user!.uid}/$collection')
        .limit(20)
        .get(const GetOptions(source: Source.server));
    return result.docs.map((d) => {'id': d.id, ...d.data()}).toList();
  }

  @override
  void dispose() {
    _refresh?.cancel();
    super.dispose();
  }

  Future<void> notifications(bool enable) async {
    if (user == null) throw StateError('Sign in to manage notifications.');
    final messaging = FirebaseMessaging.instance;
    if (enable) {
      final permission = await messaging.requestPermission();
      if (permission.authorizationStatus != AuthorizationStatus.authorized) {
        throw StateError('Notification permission was not granted.');
      }
    }
    if (enable) await messaging.setAutoInitEnabled(true);
    final token = await messaging.getToken(
      vapidKey: kIsWeb ? _config['FCM_VAPID_KEY'] : null,
    );
    if (token != null) {
      await call('device', {'token': token, 'enabled': enable});
    }
    _pushOptedIn = enable;
    if (!enable) {
      await messaging.deleteToken();
      await messaging.setAutoInitEnabled(false);
    }
  }
}

class PendingRequestIds {
  final _pending = <String, String>{};
  String begin(String operation, Map<String, dynamic> data) {
    if (!{'notify', 'startExam', 'buyItem'}.contains(operation)) {
      return const Uuid().v4();
    }
    final key = '$operation:${jsonEncode(data)}';
    if (_pending.length >= 20 && !_pending.containsKey(key)) {
      _pending.remove(_pending.keys.first);
    }
    return _pending.putIfAbsent(key, () => const Uuid().v4());
  }

  void succeeded(String operation, Map<String, dynamic> data) =>
      _pending.remove('$operation:${jsonEncode(data)}');
  void clear() => _pending.clear();
}
