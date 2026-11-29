import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

function identity(c, platform, projectId) {
  if (!projectId || c.projectId !== projectId || !/^\d+$/.test(c.messagingSenderId)) throw Error('Project mismatch or missing sender ID.');
  if (!new RegExp(`^1:${c.messagingSenderId}:${platform}:[a-zA-Z0-9]+$`).test(c.appId) || !c.apiKey) throw Error('Mismatched Firebase app identity.');
  return c;
}
export function androidConfig(services, product, projectId) {
  if (!['student', 'admin'].includes(product)) throw Error('Unknown product.');
  const clients = (services.client ?? []).filter(c => c.client_info?.android_client_info?.package_name === `com.openbyteacademy.${product}`);
  if (clients.length !== 1) throw Error('Expected exactly one matching Android client.');
  const c = clients[0];
  const ids = [...new Set((c.oauth_client ?? []).filter(o => o.client_type === 3).map(o => o.client_id))];
  if (ids.length > 1) throw Error('Ambiguous Web Client ID.');
  return identity({ projectId: services.project_info?.project_id, messagingSenderId: String(services.project_info?.project_number ?? ''),
    apiKey: c.api_key?.[0]?.current_key ?? '', appId: c.client_info?.mobilesdk_app_id ?? '', googleWebClientId: ids[0] ?? '' }, 'android', projectId);
}
export function webConfig(input, projectId) {
  const source = input.result?.sdkConfig ?? input.sdkConfig ?? input;
  const c = Object.fromEntries(['apiKey', 'appId', 'projectId', 'messagingSenderId', 'authDomain'].map(k => [k, String(source[k] ?? '')]));
  identity(c, 'web', projectId);
  if (c.authDomain !== `${projectId}.firebaseapp.com`) throw Error('Custom auth domains require separate review.');
  return c;
}
export function httpsOrigin(value = '') {
  if (!value) return '';
  const u = new URL(value);
  if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash || !['', '/'].includes(u.pathname)) throw Error('Exact HTTPS origin required.');
  return u.origin;
}
export function dartConfig(sdk, { platform, origin = '', siteKey = '', vapidKey = '', googleWebClientId = '', enable = false }) {
  if (!['android', 'web'].includes(platform)) throw Error('Unknown platform.');
  const c = { FIREBASE_CONFIGURED: false, FIREBASE_API_KEY: sdk.apiKey, FIREBASE_APP_ID: sdk.appId,
    FIREBASE_PROJECT_ID: sdk.projectId, FIREBASE_MESSAGING_SENDER_ID: sdk.messagingSenderId,
    FIREBASE_AUTH_DOMAIN: platform === 'web' ? sdk.authDomain : '', APP_CHECK_SITE_KEY: platform === 'web' ? siteKey : '',
    GOOGLE_WEB_CLIENT_ID: googleWebClientId || sdk.googleWebClientId || '', API_ORIGIN: httpsOrigin(origin), FCM_VAPID_KEY: platform === 'web' ? vapidKey : '' };
  if (c.GOOGLE_WEB_CLIENT_ID && !/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(c.GOOGLE_WEB_CLIENT_ID)) throw Error('Invalid public Google Web Client ID.');
  if (c.FCM_VAPID_KEY && !/^B[A-Za-z0-9_-]{86}$/.test(c.FCM_VAPID_KEY)) throw Error('Expected public VAPID key.');
  const required = ['FIREBASE_API_KEY', 'FIREBASE_APP_ID', 'FIREBASE_PROJECT_ID', 'FIREBASE_MESSAGING_SENDER_ID', 'API_ORIGIN',
    ...(platform === 'web' ? ['FIREBASE_AUTH_DOMAIN', 'APP_CHECK_SITE_KEY', 'FCM_VAPID_KEY'] : ['GOOGLE_WEB_CLIENT_ID'])];
  if (enable && required.some(k => !c[k])) throw Error('Incomplete configuration cannot be enabled.');
  c.FIREBASE_CONFIGURED = enable;
  return c;
}
export async function configure({ projectId, services, web = {}, origins = {}, siteKeys = {}, vapidKey = '', googleWebClientId = '', enable = false, root = '.' }) {
  const outputs = [], webIds = new Set();
  for (const product of ['student', 'admin']) {
    const original = services[product], sdk = androidConfig(original, product, projectId);
    if (googleWebClientId && sdk.googleWebClientId && sdk.googleWebClientId !== googleWebClientId) throw Error('Web Client ID mismatch.');
    outputs.push([`android/app/src/${product}/google-services.json`, original]);
    outputs.push([`config/${product}-android.json`, dartConfig(sdk, { platform: 'android', origin: origins[product], googleWebClientId, enable })]);
    if (web[product]) {
      const w = webConfig(web[product], projectId);
      if (webIds.has(w.appId)) throw Error('Distinct web registrations required.');
      webIds.add(w.appId);
      outputs.push([`config/${product}-web.json`, dartConfig(w, { platform: 'web', origin: origins[product], siteKey: siteKeys[product], vapidKey, enable })]);
    } else if (enable) throw Error('Both web SDK configs required before enabling.');
  }
  // Validate all inputs before writing; never infer a web registration from Android.
  for (const [path, value] of outputs) {
    const target = resolve(root, path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
  }
  return outputs.map(([path]) => path);
}
async function main() {
  const options = {}, args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--enable') { options.enable = true; continue; }
    if (!/^--[a-z-]+$/.test(args[i]) || !args[i + 1] || args[i + 1].startsWith('--')) throw Error('Expected --option value.');
    options[args[i].slice(2)] = args[++i];
  }
  if (!options.project || !options.services) throw Error('Provide --project and --services. Optional: --student-web, --admin-web, --student-origin, --admin-origin, --student-site-key, --admin-site-key, --vapid-key, --google-web-client-id, --enable.');
  const read = async p => JSON.parse(await readFile(p, 'utf8'));
  const services = await read(options.services);
  const files = await configure({ projectId: options.project, services: { student: services, admin: services },
    web: { student: options['student-web'] ? await read(options['student-web']) : null, admin: options['admin-web'] ? await read(options['admin-web']) : null },
    origins: { student: options['student-origin'], admin: options['admin-origin'] }, siteKeys: { student: options['student-site-key'], admin: options['admin-site-key'] },
    vapidKey: options['vapid-key'], googleWebClientId: options['google-web-client-id'], enable: !!options.enable });
  for (const file of files) console.log(`Wrote ${file}`);
  console.log(options.enable ? 'Client enabled; backend launch gates and live verification are separate.' : 'Client configuration remains disabled until setup is verified.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main().catch(() => { console.error('Firebase configuration rejected. Check project/app identity and completeness; credentials are not printed.'); process.exitCode = 1; });
