import { mkdir, writeFile, rm } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { androidConfig, webConfig, dartConfig } from './firebase-config.mjs';

const prop = s => s.replaceAll('\\', '\\\\').replaceAll('\n', '\\n').replaceAll('\r', '\\r').replaceAll('=', '\\=').replaceAll(':', '\\:').replaceAll(' ', '\\ ').replaceAll('\t', '\\t').replaceAll('\f', '\\f').replaceAll('#', '\\#').replaceAll('!', '\\!').replace(/[^\x20-\x7e]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
export async function restoreConfig(env, root = '.') {
  const pending = [], projects = new Set(), webIds = new Set();
  for (const [product, prefix] of [['student', 'STUDENT'], ['admin', 'ADMIN']]) {
    const names = ['KEYSTORE_B64', 'KEYSTORE_PASSWORD', 'KEY_PASSWORD', 'KEY_ALIAS', 'ANDROID', 'WEB', 'SERVICES'];
    if (names.some(n => !env[`${prefix}_${n}`])) throw Error(`Missing ${product} owner configuration.`);
    const encoded = env[`${prefix}_KEYSTORE_B64`].replaceAll(/\s/g, '');
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded) || !encoded) throw Error('Invalid signing input.');
    pending.push([`android/${product}-upload.jks`, Buffer.from(encoded, 'base64')]);
    pending.push([`android/${product}-key.properties`, `storeFile=../${product}-upload.jks\nstorePassword=${prop(env[`${prefix}_KEYSTORE_PASSWORD`])}\nkeyPassword=${prop(env[`${prefix}_KEY_PASSWORD`])}\nkeyAlias=${prop(env[`${prefix}_KEY_ALIAS`])}\n`]);
    const services = JSON.parse(env[`${prefix}_SERVICES`]);
    const projectId = services.project_info?.project_id;
    projects.add(projectId);
    const expected = androidConfig(services, product, projectId);
    for (const target of ['android', 'web']) {
      const content = env[`${prefix}_${target.toUpperCase()}`], c = JSON.parse(content);
      if (c.FIREBASE_CONFIGURED !== true || !new RegExp(`^1:[0-9]+:${target}:[a-zA-Z0-9]+$`).test(c.FIREBASE_APP_ID ?? '')) throw Error('Invalid release Firebase configuration.');
      if (c.FIREBASE_PROJECT_ID !== projectId || c.FIREBASE_MESSAGING_SENDER_ID !== expected.messagingSenderId) throw Error('Release project mismatch.');
      const sdk = target === 'android' ? expected : webConfig({ projectId, appId: c.FIREBASE_APP_ID, apiKey: c.FIREBASE_API_KEY, messagingSenderId: c.FIREBASE_MESSAGING_SENDER_ID, authDomain: c.FIREBASE_AUTH_DOMAIN }, projectId);
      dartConfig(sdk, { platform: target, origin: c.API_ORIGIN, siteKey: c.APP_CHECK_SITE_KEY, vapidKey: c.FCM_VAPID_KEY, googleWebClientId: c.GOOGLE_WEB_CLIENT_ID, enable: true });
      if (target === 'android' && (c.FIREBASE_API_KEY !== expected.apiKey || c.GOOGLE_WEB_CLIENT_ID !== expected.googleWebClientId)) throw Error('Android SDK values mismatch.');
      if (target === 'web') {
        if (webIds.has(c.FIREBASE_APP_ID)) throw Error('Distinct web registrations required.');
        webIds.add(c.FIREBASE_APP_ID);
      }
      pending.push([`config/${product}-${target}.json`, content]);
    }
    const android = JSON.parse(env[`${prefix}_ANDROID`]);
    const client = services.client?.find(c => c.client_info?.android_client_info?.package_name === `com.openbyteacademy.${product}`);
    if (!client || client.client_info.mobilesdk_app_id !== android.FIREBASE_APP_ID || services.project_info?.project_id !== android.FIREBASE_PROJECT_ID) throw Error('Release SDK configuration mismatch.');
    pending.push([`android/app/src/${product}/google-services.json`, env[`${prefix}_SERVICES`]]);
  }
  if (projects.size !== 1) throw Error('One shared Firebase project required.');
  const signing = pending.filter(([p]) => p.endsWith('.jks')).map(([, value]) => value);
  if (signing[0].equals(signing[1])) throw Error('Separate student/admin signing keys required.');
  try {
    for (const [path, value] of pending) {
      const target = resolve(root, path);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, value, { mode: 0o600 });
    }
  } catch (error) {
    await Promise.all(pending.filter(([p]) => p.endsWith('.jks') || p.endsWith('-key.properties')).map(([p]) => rm(resolve(root, p), { force: true })));
    throw error;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) restoreConfig(process.env).catch(() => { console.error('Owner release configuration rejected; credentials are not printed.'); process.exitCode = 1; });
