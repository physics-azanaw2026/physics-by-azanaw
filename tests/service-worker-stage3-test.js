const fs = require('fs');
const vm = require('vm');
const path = require('path');
const assert = require('assert');

const workerPath = path.join(
  'android-app', 'app', 'src', 'main', 'assets', 'www',
  'service-worker.js'
);
const source = fs.readFileSync(workerPath, 'utf8');

const handlers = {};
const CACHE_BASE_URL = 'https://appassets.androidplatform.net/assets/www/service-worker.js';
const cacheStore = new Map();
const deletedCaches = [];

class MockCache {
  constructor(name) {
    this.name = name;
    this.entries = new Map();
  }

  async addAll(files) {
    for (const file of files) {
      this.entries.set(new URL(file, CACHE_BASE_URL).pathname, { url: new URL(file, CACHE_BASE_URL).href, cached: true });
    }
  }

  async match(request) {
    const key = new URL(typeof request === 'string' ? request : request.url, CACHE_BASE_URL).pathname;
    return this.entries.get(key) || null;
  }

  async put(request, response) {
    const key = new URL(typeof request === 'string' ? request : request.url, CACHE_BASE_URL).pathname;
    this.entries.set(key, response);
  }
}

const caches = {
  async open(name) {
    if (!cacheStore.has(name)) cacheStore.set(name, new MockCache(name));
    return cacheStore.get(name);
  },

  async keys() {
    return [...cacheStore.keys()];
  },

  async match(request) {
    for (const cache of cacheStore.values()) {
      const result = await cache.match(request);
      if (result) return result;
    }
    return null;
  },

  async delete(name) {
    deletedCaches.push(name);
    return cacheStore.delete(name);
  }
};

const self = {
  location: { origin: 'https://appassets.androidplatform.net' },
  clients: {
    async claim() { self.claimed = true; }
  },
  skipWaiting() { self.skippedWaiting = true; },
  addEventListener(type, callback) {
    handlers[type] = callback;
  }
};

let networkAvailable = true;

const context = {
  self,
  caches,
  URL,
  fetch: async (request) => {
    if (!networkAvailable) throw new Error('Simulated offline network');
    return {
      ok: true,
      clone() { return this; },
      url: request.url,
      network: true
    };
  },
  console
};

vm.runInNewContext(source, context);

async function runLifecycleEvent(type) {
  const pending = [];
  handlers[type]({
    waitUntil(promise) { pending.push(promise); }
  });
  await Promise.all(pending);
}

async function runFetch(url, mode = 'navigate') {
  const pending = [];
  let responsePromise;

  const request = {
    method: 'GET',
    url,
    mode
  };

  handlers.fetch({
    request,
    respondWith(promise) { responsePromise = promise; },
    waitUntil(promise) { pending.push(promise); }
  });

  const response = await responsePromise;
  await Promise.all(pending);
  return response;
}

(async () => {
  const stage2 = 'physics-by-azanaw-v21-stage2-learning-backup';
  const oldShell = 'physics-by-azanaw-v21-shell-old';
  const unrelated = 'physics-by-azanaw-other-module-cache';
  const current = 'physics-by-azanaw-v21-shell-stage3';

  await caches.open(stage2);
  await caches.open(oldShell);
  await caches.open(unrelated);

  await runLifecycleEvent('install');

  const currentCache = await caches.open(current);
  const expected = [
    './index.html',
    './manifest.json',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './grade10-unit1.html',
    './grade10-unit2.html'
  ];

  for (const file of expected) {
    assert.ok(await currentCache.match(file), `Missing cached file: ${file}`);
  }
  console.log('PASS: install pre-caches all six required files');

  assert.ok(self.skippedWaiting, 'skipWaiting was not called');
  console.log('PASS: install requests immediate activation');

  await runLifecycleEvent('activate');

  assert.ok(self.claimed, 'clients.claim was not called');
  assert.ok(!cacheStore.has(stage2), 'Stage 2 cache was not removed');
  assert.ok(!cacheStore.has(oldShell), 'Old V2.1 shell cache was not removed');
  assert.ok(cacheStore.has(unrelated), 'Unrelated cache was removed');
  assert.ok(cacheStore.has(current), 'Current Stage 3 cache was removed');
  console.log('PASS: activation cleanup is restricted to designated V2.1 caches');

  const lesson = await runFetch(
    'https://appassets.androidplatform.net/assets/www/grade10-unit1.html'
  );
  assert.ok(lesson, 'Grade 10 Unit 1 was not returned');
  console.log('PASS: cached Grade 10 lesson is retrievable');

  networkAvailable = false;
  const fallback = await runFetch(
    'https://appassets.androidplatform.net/assets/www/unavailable-page.html'
  );
  assert.ok(fallback, 'Offline navigation fallback was not returned');
  assert.ok(new URL(fallback.url).pathname.endsWith('/index.html'), 'Fallback did not return index.html');
  console.log('PASS: offline navigation falls back to index.html');

  console.log('\nALL STAGE 3 SIMULATION TESTS PASSED');
})().catch((error) => {
  console.error('\nTEST FAILED:', error);
  process.exitCode = 1;
});
