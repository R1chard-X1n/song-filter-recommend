/* Song Filter Recommend | MIT */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./core.js'), require('./storage.js'));
  } else {
    root.SongFilterController = factory(root.SongFilterCore, root.SongFilterStorage);
  }
})(globalThis, function (core, storageApi) {
  'use strict';

  // Preserve only player state, never an entire song object or the player's internals.
  function validSnapshot(s) {
    return s != null && Array.isArray(s.ids) &&
      s.ids.every(id => typeof id === 'string' && id.trim().length > 0) &&
      (s.currentId === null || s.ids.includes(s.currentId)) &&
      typeof s.mode === 'string' && s.mode.length > 0 &&
      typeof s.playing === 'boolean' &&
      Number.isFinite(s.volume) && s.volume >= 0 && s.volume <= 100;
  }

  function snapshot(state) {
    if (!validSnapshot(state)) throw new Error('INVALID_PLAYER_STATE');
    const { ids, currentId, mode, playing, volume } = state;
    return { ids: ids.slice(), currentId, mode, playing, volume };
  }

  function restored(actual, target) {
    return actual.ids.length === target.ids.length &&
      actual.ids.every((id, i) => id === target.ids[i]) &&
      actual.mode === target.mode && actual.playing === target.playing &&
      actual.currentId === target.currentId && actual.volume === target.volume;
  }

  function createQueueSession(player, storage = storageApi.createStorage()) {
    for (const method of ['capture', 'replace', 'restore']) {
      if (typeof player?.[method] !== 'function') throw new TypeError('Missing player.' + method);
    }
    let busy = false;

    async function exclusive(operation) {
      if (busy) throw new Error('QUEUE_BUSY');
      busy = true;
      try { return await operation(); } finally { busy = false; }
    }

    async function recoveryPoint() {
      const saved = await storage.load(validSnapshot);
      return saved ? { original: snapshot(saved.original), fromBackup: saved.fromBackup } : null;
    }

    function apply(matches, options) {
      return exclusive(async () => {
        const plan = core.planPlayback(matches, options);
        if (!plan.orderedIds.length || plan.orderedIds.some(id => !id)) throw new Error('NO_VALID_QUEUE');
        // Subsequent shuffles share the same starting point, even after a restart.
        if (!(await recoveryPoint())) await storage.save(snapshot(await player.capture()));
        await player.replace(plan.orderedIds.slice());
        return plan;
      });
    }

    function restore() {
      return exclusive(async () => {
        const saved = await recoveryPoint();
        if (!saved) return false;
        // A player may mutate its input. Compare against an independent copy.
        await player.restore(snapshot(saved.original));
        if (!restored(snapshot(await player.capture()), saved.original)) {
          throw new Error('RESTORE_UNCONFIRMED');
        }
        await storage.clear();
        return true;
      });
    }

    return { apply, restore, recoveryPoint };
  }

  return { createQueueSession };
});
