/// Only public Firebase client settings may cross the web configuration boundary.
class FirebaseClientConfig {
  static const fields = {
    'FIREBASE_API_KEY',
    'FIREBASE_APP_ID',
    'FIREBASE_PROJECT_ID',
    'FIREBASE_MESSAGING_SENDER_ID',
    'FIREBASE_AUTH_DOMAIN',
    'APP_CHECK_SITE_KEY',
    'GOOGLE_WEB_CLIENT_ID',
    'API_ORIGIN',
    'FCM_VAPID_KEY',
  };

  static Map<String, String> parseWeb(
    Object? input, {
    required String origin,
    required bool admin,
  }) {
    if (input is! Map<String, dynamic> ||
        input.keys.any((k) => !fields.contains(k) && k != 'PRODUCT') ||
        input['PRODUCT'] != (admin ? 'admin' : 'student') ||
        fields.any((k) => input[k] is! String)) {
      throw const FormatException('Invalid public configuration.');
    }
    final values = {for (final k in fields) k: input[k] as String};
    final project = values['FIREBASE_PROJECT_ID']!;
    final sender = values['FIREBASE_MESSAGING_SENDER_ID']!;
    final uri = Uri.tryParse(values['API_ORIGIN']!);
    if (!RegExp(r'^[a-z][a-z0-9-]{4,29}$').hasMatch(project) ||
        !RegExp(r'^\d+$').hasMatch(sender) ||
        !RegExp(
          '^1:$sender:web:[a-zA-Z0-9]+\$',
        ).hasMatch(values['FIREBASE_APP_ID']!) ||
        values['FIREBASE_AUTH_DOMAIN'] != '$project.firebaseapp.com' ||
        uri == null ||
        uri.scheme != 'https' ||
        uri.origin != origin ||
        uri.toString() != origin ||
        !RegExp(
          r'^AIza[0-9A-Za-z_-]{35}$',
        ).hasMatch(values['FIREBASE_API_KEY']!) ||
        !RegExp(
          r'^[A-Za-z0-9_-]{20,200}$',
        ).hasMatch(values['APP_CHECK_SITE_KEY']!) ||
        (values['GOOGLE_WEB_CLIENT_ID']!.isNotEmpty &&
            !RegExp(
              r'^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$',
            ).hasMatch(values['GOOGLE_WEB_CLIENT_ID']!)) ||
        !RegExp(r'^B[A-Za-z0-9_-]{86}$').hasMatch(values['FCM_VAPID_KEY']!)) {
      throw const FormatException('Mismatched public configuration.');
    }
    return Map.unmodifiable(values);
  }
}
