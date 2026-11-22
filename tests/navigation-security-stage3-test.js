const fs = require('fs');
const assert = require('assert');

const source = fs.readFileSync(
  'android-app/app/src/main/java/com/physicsbyazanaw/app/MainActivity.java',
  'utf8'
);

// Confirm that the Android source contains all required restrictions.
assert(source.includes('if (isTrustedAppUri(uri))'));
assert(source.includes('"https".equalsIgnoreCase(uri.getScheme())'));
assert(source.includes('APP_ASSET_HOST.equalsIgnoreCase(uri.getHost())'));
assert(source.includes('(port == -1 || port == 443)'));
assert(source.includes('uri.getUserInfo() == null'));
assert(source.includes('path.startsWith("/assets/")'));

// Confirm the JavaScript click handler applies matching restrictions.
assert(source.includes("u.origin==='https://appassets.androidplatform.net'"));
assert(source.includes("u.username===''"));
assert(source.includes("u.password===''"));
assert(source.includes("u.pathname.indexOf('/assets/')===0"));

console.log('PASS: Native and JavaScript navigation restrictions are present.');

// Exercise representative URL cases using Node's URL parser.
// These are simulations of the intended policy, not Java runtime tests.
function trusted(urlText) {
  const u = new URL(urlText);
  return u.protocol === 'https:' &&
    u.hostname.toLowerCase() === 'appassets.androidplatform.net' &&
    (u.port === '' || u.port === '443') &&
    u.username === '' &&
    u.password === '' &&
    u.pathname.startsWith('/assets/');
}

const cases = [
  ['https://appassets.androidplatform.net/assets/www/index.html', true],
  ['https://appassets.androidplatform.net:443/assets/lesson.html', true],
  ['http://appassets.androidplatform.net/assets/lesson.html', false],
  ['https://example.com/assets/lesson.html', false],
  ['https://appassets.androidplatform.net:8443/assets/lesson.html', false],
  ['https://appassets.androidplatform.net/outside/lesson.html', false],
  ['https://user@appassets.androidplatform.net/assets/lesson.html', false],
  ['https://user:pass@appassets.androidplatform.net/assets/lesson.html', false]
];

for (const [url, expected] of cases) {
  assert.strictEqual(trusted(url), expected, `Unexpected result for ${url}`);
  console.log(`PASS: ${url}`);
}

console.log('\nALL NAVIGATION POLICY SIMULATION TESTS PASSED');
