// Offline shell contract tested with the real sw.js and a mocked Cache API.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const base = 'https://radio.example.test/apps/radio/';
const metadata = JSON.parse(fs.readFileSync(path.join(root, 'boiler-room.json'), 'utf8'));
const version = metadata.version;
const listeners = new Map();
const entries = new Map();
const deleted = [];
let installed = false, claimed = false, offline = false, fetchCount = 0;
const key = request => typeof request === 'string' ? request : request.url;
const cache = {
  async addAll(requests) {
    for (const request of requests) {
      assert.equal(request.cache, 'reload');
      const relative = new URL(request.url).pathname.slice(new URL(base).pathname.length);
      assert.ok(fs.existsSync(path.join(root, relative)), relative);
      entries.set(request.url, new Response(fs.readFileSync(path.join(root, relative))));
    }
  },
  async put(request, response) { entries.set(key(request), response); },
};
const self = {
  location: new URL('sw.js', base),
  addEventListener: (type, handler) => listeners.set(type, handler),
  skipWaiting: async () => { installed = true; },
  clients: { claim: async () => { claimed = true; } },
};
const caches = {
  open: async () => cache,
  keys: async () => ['other-app', 'radio-shell-2026-12-v24', `radio-shell-2026-12-v${version}`],
  delete: async name => { deleted.push(name); return true; },
  match: async request => entries.get(key(request))?.clone(),
};
vm.runInNewContext(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), {
  self, caches, URL, Request, Response, Set, Promise,
  fetch: async () => {
    fetchCount++;
    if (offline) throw Error('offline');
    return new Response('fresh index');
  },
});
async function dispatch(type, request) {
  const waits = [];
  let response;
  listeners.get(type)({ request, waitUntil: p => waits.push(p), respondWith: p => { response = p; } });
  const result = await response;
  await Promise.all(waits);
  return result;
}
function request(url, mode = 'cors', method = 'GET') { return { url, mode, method }; }
(async () => {
  await dispatch('install');
  assert.ok(installed);
  assert.equal(entries.size, metadata.files.length);
  console.log('PASS precache: all shell resources under nested deployment URL');
  await dispatch('activate');
  assert.ok(claimed);
  assert.deepEqual(deleted, ['radio-shell-2026-12-v24']);
  console.log('PASS activation: only old Radio caches removed');
  offline = true;
  let response = await dispatch('fetch', request(base, 'navigate'));
  assert.match(await response.text(), /<!DOCTYPE html>/i);
  for (const file of metadata.files.filter(x => /\.(js|css)$/.test(x))) {
    response = await dispatch('fetch', request(`${base}${file}?v=${version}`));
    assert.equal(await response.text(), fs.readFileSync(path.join(root, file), 'utf8'));
  }
  assert.equal(fetchCount, 1); // only the network-first navigation attempted fetch
  console.log('PASS offline navigation and all versioned scripts/styles from cache');
  assert.equal(await dispatch('fetch', request('https://stream.example.test/live.mp3')), undefined);
  assert.equal(await dispatch('fetch', request('https://de1.api.radio-browser.info/json/stations')), undefined);
  assert.equal(await dispatch('fetch', request(base + 'live.mp3')), undefined);
  assert.equal(await dispatch('fetch', request(base, 'cors', 'POST')), undefined);
  console.log('PASS live streams, API and unrelated requests not intercepted');
})().catch(error => { console.error(error); process.exitCode = 1; });
