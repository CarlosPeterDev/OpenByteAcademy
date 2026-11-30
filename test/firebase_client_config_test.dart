import 'package:flutter_test/flutter_test.dart';
import 'package:openbyteacademy/src/firebase_client_config.dart';

Map<String, dynamic> valid() => {
  'PRODUCT': 'student',
  'FIREBASE_API_KEY': 'AIza${'a' * 35}',
  'FIREBASE_APP_ID': '1:123:web:student',
  'FIREBASE_PROJECT_ID': 'demo-openbyteacademy',
  'FIREBASE_MESSAGING_SENDER_ID': '123',
  'FIREBASE_AUTH_DOMAIN': 'demo-openbyteacademy.firebaseapp.com',
  'APP_CHECK_SITE_KEY': 'synthetic_public_site_key',
  'GOOGLE_WEB_CLIENT_ID': '',
  'API_ORIGIN': 'https://student.test',
  'FCM_VAPID_KEY': 'B${'a' * 86}',
};

void main() {
  test(
    'public web configuration requires matching product, identity and origin',
    () {
      final c = FirebaseClientConfig.parseWeb(
        valid(),
        origin: 'https://student.test',
        admin: false,
      );
      expect(c['FIREBASE_APP_ID'], '1:123:web:student');
      expect(
        () => c['API_ORIGIN'] = 'https://other.test',
        throwsUnsupportedError,
      );
      for (final change in [
        {'PRODUCT': 'admin'},
        {'FIREBASE_APP_ID': '1:456:web:student'},
        {'FIREBASE_AUTH_DOMAIN': 'other.test'},
        {'API_ORIGIN': 'https://other.test'},
        {'API_ORIGIN': 'https://student.test/extra'},
        {'API_ORIGIN': 'http://student.test'},
        {'FIREBASE_API_KEY': ''},
        {'APP_CHECK_SITE_KEY': ''},
        {'private_key': 'synthetic-private-material'},
        {'ADMIN_UID': 'synthetic-owner'},
        {'FIREBASE_CONFIGURED': true},
      ]) {
        expect(
          () => FirebaseClientConfig.parseWeb(
            {...valid(), ...change},
            origin: 'https://student.test',
            admin: false,
          ),
          throwsFormatException,
        );
      }
    },
  );
}
