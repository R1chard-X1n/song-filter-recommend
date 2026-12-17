/* Song Filter Recommend | MIT */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SongFilterStorage = factory();
})(globalThis, function () {
  'use strict';

  // A fresh in-memory store is the default. Callers opt into persistence explicitly.
  function memoryStore() {
    const data = new Map();
    return {
      getItem: key => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
      removeItem: key => data.delete(key)
    };
  }

  function createStorage(store = memoryStore(), prefix = 'song-filter') {
    for (const method of ['getItem', 'setItem', 'removeItem']) {
      if (typeof store?.[method] !== 'function') throw new TypeError('Missing store.' + method);
    }
    const primary = prefix + ':session';
    const backup = primary + ':backup';

    async function load(validate = value => value != null) {
      const errors = [];
      for (const key of [primary, backup]) {
        try {
          const text = await store.getItem(key);
          if (text == null) continue;
          const value = JSON.parse(text);
          if (value?.version !== 1 || !validate(value.original)) throw new Error('Invalid snapshot');
          return { original: value.original, fromBackup: key === backup };
        } catch (error) {
          errors.push(error);
        }
      }
      // Never silently replace unreadable history with the current, filtered queue.
      if (errors.length) throw new AggregateError(errors, 'RECOVERY_UNREADABLE');
      return null;
    }

    async function writeVerified(key, text) {
      await store.setItem(key, text);
      if (await store.getItem(key) !== text) throw new Error('RECOVERY_WRITE_FAILED');
    }

    async function save(original) {
      const text = JSON.stringify({ version: 1, original });
      await writeVerified(backup, text);
      await writeVerified(primary, text);
    }

    async function clear() {
      for (const key of [backup, primary]) {
        await store.removeItem(key);
        if (await store.getItem(key) != null) throw new Error('RECOVERY_CLEAR_FAILED');
      }
    }

    return { load, save, clear };
  }

  return { createStorage };
});
