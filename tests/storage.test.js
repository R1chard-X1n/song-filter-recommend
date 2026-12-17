'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createStorage } = require('..');

function fixture() {
  const files = new Map();
  const store = {
    async getItem(key) { return files.get(key) ?? null; },
    async setItem(key, text) { files.set(key, text); },
    async removeItem(key) { files.delete(key); }
  };
  return { files, store, storage: createStorage(store, 'demo') };
}
const valid = value => Array.isArray(value?.ids);
const data = { ids: ['1', '2'] };

test('write and read back a snapshot, then remove both copies', async () => {
  const { storage, files } = fixture();
  assert.equal(await storage.load(valid), null);
  await storage.save(data);
  assert.equal(files.size, 2);
  assert.deepEqual(await storage.load(valid), { original: data, fromBackup: false });
  await storage.clear();
  assert.equal(files.size, 0);
});

for (const corrupt of ['{', '', 'null', '{"version":1,"original":{}}', '{"version":2}']) {
  test('fallback when primary is ' + JSON.stringify(corrupt), async () => {
    const { storage, files } = fixture();
    await storage.save(data);
    files.set('demo:session', corrupt);
    assert.deepEqual(await storage.load(valid), { original: data, fromBackup: true });
  });
}

test('invalid snapshots never look like an empty store', async () => {
  const { storage, files } = fixture();
  files.set('demo:session', '{');
  await assert.rejects(storage.load(valid), /RECOVERY_UNREADABLE/);
  files.set('demo:session:backup', '{}');
  await assert.rejects(storage.load(valid), /RECOVERY_UNREADABLE/);
});

test('rejected read is distinguished from a missing key', async () => {
  const { storage, store } = fixture();
  store.getItem = () => { throw new Error('IO failure'); };
  await assert.rejects(storage.load(valid), /RECOVERY_UNREADABLE/);
});

test('a silently truncated primary fails verification and leaves a backup', async () => {
  const { storage, files, store } = fixture();
  store.setItem = (key, text) => files.set(key, key.endsWith(':backup') ? text : '{');
  await assert.rejects(storage.save(data), /RECOVERY_WRITE_FAILED/);
  assert.deepEqual((await storage.load(valid)).original, data);
});

test('a failed removal leaves the recovery point available for retry', async () => {
  const { storage, store } = fixture();
  await storage.save(data);
  store.removeItem = () => {};
  await assert.rejects(storage.clear(), /RECOVERY_CLEAR_FAILED/);
  assert.deepEqual((await storage.load(valid)).original, data);
});

test('namespaces isolate different players in a shared store', async () => {
  const { storage, store } = fixture();
  await storage.save(data);
  const other = createStorage(store, 'another-player');
  assert.equal(await other.load(valid), null);
  await other.clear();
  assert.deepEqual((await storage.load(valid)).original, data);
});
