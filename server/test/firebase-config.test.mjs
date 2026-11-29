import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { androidConfig, webConfig, dartConfig, configure, httpsOrigin } from '../../scripts/firebase-config.mjs';
import { restoreConfig } from '../../scripts/restore-ci-config.mjs';

const projectId = 'demo-openbyteacademy';
const services = { project_info: { project_id: projectId, project_number: '123' }, client: ['student', 'admin'].map(product => ({
  client_info: { mobilesdk_app_id: `1:123:android:${product}`, android_client_info: { package_name: `com.openbyteacademy.${product}` } },
  api_key: [{ current_key: 'synthetic-public-key' }], oauth_client: [{ client_type: 3, client_id: '123-synthetic.apps.googleusercontent.com' }],
})) };
const web = product => ({ projectId, appId: `1:123:web:${product}`, apiKey: 'synthetic-public-key', messagingSenderId: '123', authDomain: `${projectId}.firebaseapp.com` });
const temp = async fn => { const root = await mkdtemp(join(tmpdir(), 'oba-config-')); try { await fn(root); } finally { await rm(root, { recursive: true, force: true }); } };

test('Android SDK selects package, rejects wrong project and ambiguous clients', () => {
  assert.equal(androidConfig(services, 'student', projectId).appId, '1:123:android:student');
  assert.equal(androidConfig(services, 'admin', projectId).appId, '1:123:android:admin');
  assert.throws(() => androidConfig(services, 'admin', 'other-project'));
  assert.throws(() => androidConfig({ ...services, client: [...services.client, services.client[0]] }, 'student', projectId));
});
test('web config only accepts a real web identity and reviewed project auth domain', () => {
  assert.equal(webConfig({ result: { sdkConfig: web('student') } }, projectId).appId, '1:123:web:student');
  assert.throws(() => webConfig({ ...web('student'), appId: '1:123:android:student' }, projectId));
  assert.throws(() => webConfig({ ...web('student'), authDomain: 'attacker.test' }, projectId));
});
test('config cannot enable without origin, App Check or public VAPID; secrets are not copied', () => {
  const sdk = { ...web('student'), private_key: 'synthetic-not-a-real-secret' };
  assert.throws(() => dartConfig(sdk, { platform: 'web', enable: true }));
  assert.throws(() => dartConfig(sdk, { platform: 'web', origin: 'https://student.test', siteKey: 'public-site-key', enable: true }));
  assert.throws(() => httpsOrigin('https://student.test/extra'));
  assert.throws(() => httpsOrigin('https://user:password@student.test'));
  const c = dartConfig(sdk, { platform: 'web', origin: 'https://student.test/', siteKey: 'public-site-key', vapidKey: 'B' + 'a'.repeat(86), enable: true });
  assert.equal(c.API_ORIGIN, 'https://student.test');
  assert.equal(c.FIREBASE_CONFIGURED, true);
  assert.equal(c.private_key, undefined);
});
test('invalid config validates before writing any target files', async () => temp(async root => {
  await assert.rejects(configure({ projectId, services: { student: services, admin: services }, web: { student: web('same'), admin: web('same') }, root }));
  assert.deepEqual(await readdir(root), []);
  await assert.rejects(configure({ projectId, services: { student: services, admin: services }, enable: true, root }));
  assert.deepEqual(await readdir(root), []);
}));
test('config writer preserves disabled gate and writes distinct platform IDs', async () => temp(async root => {
  await configure({ projectId, services: { student: services, admin: services }, web: { student: web('student'), admin: web('admin') }, root });
  for (const product of ['student', 'admin']) for (const platform of ['android', 'web']) {
    const path = join(root, `config/${product}-${platform}.json`);
    const c = JSON.parse(await readFile(path));
    assert.equal(c.FIREBASE_CONFIGURED, false);
    assert.equal(c.FIREBASE_APP_ID, `1:123:${platform}:${product}`);
    assert.equal((await stat(path)).mode & 0o777, 0o600);
  }
}));
function releaseEnv() {
  const env = {};
  for (const product of ['student', 'admin']) {
    const p = product.toUpperCase();
    env[`${p}_KEYSTORE_B64`] = Buffer.from(`synthetic-${product}-keystore`).toString('base64');
    env[`${p}_KEYSTORE_PASSWORD`] = ` ${product}:\\=#\n\r\t!عربي`;
    env[`${p}_KEY_PASSWORD`] = 'synthetic-key-password';
    env[`${p}_KEY_ALIAS`] = 'upload';
    env[`${p}_ANDROID`] = JSON.stringify(dartConfig(androidConfig(services, product, projectId), { platform: 'android', origin: `https://${product}.test`, enable: true }));
    env[`${p}_WEB`] = JSON.stringify(dartConfig(web(product), { platform: 'web', origin: `https://${product}.test`, siteKey: 'public-site-key', vapidKey: 'B' + 'a'.repeat(86), enable: true }));
    env[`${p}_SERVICES`] = JSON.stringify(services);
  }
  return env;
}
test('release restores separate keystores/properties with restrictive permissions', async () => temp(async root => {
  await restoreConfig(releaseEnv(), root);
  for (const product of ['student', 'admin']) {
    assert.equal(await readFile(join(root, `android/${product}-upload.jks`), 'utf8'), `synthetic-${product}-keystore`);
    const path = join(root, `android/${product}-key.properties`);
    const props = await readFile(path, 'utf8');
    assert.match(props, new RegExp(`storeFile=../${product}-upload.jks`));
    assert.ok(props.includes('\\u0639'));
    assert.ok(props.includes('\\r'));
    assert.equal((await stat(path)).mode & 0o777, 0o600);
  }
  await assert.rejects(readFile(join(root, 'android/upload.jks')));
}));
test('release rejects shared keys, missing secrets and swapped SDK files before writing', async () => temp(async root => {
  const shared = releaseEnv(); shared.ADMIN_KEYSTORE_B64 = shared.STUDENT_KEYSTORE_B64;
  await assert.rejects(restoreConfig(shared, root));
  const missing = releaseEnv(); delete missing.ADMIN_KEYSTORE_PASSWORD;
  await assert.rejects(restoreConfig(missing, root));
  const swapped = releaseEnv(); swapped.ADMIN_ANDROID = swapped.STUDENT_ANDROID;
  await assert.rejects(restoreConfig(swapped, root));
  const blankSiteKey = releaseEnv(); blankSiteKey.ADMIN_WEB = JSON.stringify({ ...JSON.parse(blankSiteKey.ADMIN_WEB), APP_CHECK_SITE_KEY: '' });
  await assert.rejects(restoreConfig(blankSiteKey, root));
  const duplicateWeb = releaseEnv(); duplicateWeb.ADMIN_WEB = duplicateWeb.STUDENT_WEB;
  await assert.rejects(restoreConfig(duplicateWeb, root));
  assert.deepEqual(await readdir(root), []);
}));
