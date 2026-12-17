'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildLibrary, filterTracks, createQueueSession, createStorage } = require('..');

const library = buildLibrary([
  { id: 1, artists: 'A', tags: { language: '粤语' } },
  { id: 2, artists: 'B', tags: { language: '华语' } },
  { id: 3, artists: 'A', tags: { language: '华语' } }
]);
const input = filterTracks(library, { artist: 'A' });

function fixture(playing = true) {
  const original = { ids: ['6', '5', '7'], currentId: '5', mode: 'repeat', playing, volume: 35 };
  const state = structuredClone(original);
  const player = {
    capture: () => state,
    replace(ids) {
      Object.assign(state, { ids, currentId: ids[0], mode: 'sequence', playing: true });
    },
    restore(snapshot) { Object.assign(state, snapshot); }
  };
  const storage = createStorage();
  const restart = () => createQueueSession(player, storage);
  return { player, storage, state, original, session: restart(), restart };
}

for (const playing of [true, false]) {
  test('reshuffle, recreate the session and restore the initial ' + (playing ? 'playing' : 'paused') + ' queue', async () => {
    const { state, original, session, restart } = fixture(playing);
    const plan = await session.apply(input, { seed: 1 });
    assert.deepEqual(state.ids, plan.orderedIds);
    assert.deepEqual(await session.recoveryPoint(), { original, fromBackup: false });
    await session.apply(library.tracks, { maxQueue: 1 });
    assert.equal(state.ids.length, 1);
    state.volume = 10;
    const next = restart();
    assert.equal(await next.restore(), true);
    assert.deepEqual(state, original);
    assert.equal(await next.recoveryPoint(), null);
    assert.equal(await next.restore(), false);
  });
}

test('capture retains only the queue and playback fields, never incidental metadata', async () => {
  const { player, session, original } = fixture();
  player.capture = () => ({ ...original, listener: 'example', artwork: 'example' });
  await session.apply(input);
  const point = await session.recoveryPoint();
  assert.deepEqual(point.original, original);
  point.original.ids.pop();
  assert.deepEqual((await session.recoveryPoint()).original, original);
});

test('missing matches or invalid IDs do not change playback', async () => {
  const { session, state, original } = fixture();
  for (const invalid of [[], [{}], [{ id: null }]]) {
    await assert.rejects(session.apply(invalid), /NO_VALID_QUEUE/);
  }
  assert.deepEqual(state, original);
  assert.equal(await session.recoveryPoint(), null);
});

test('an inconsistent playback snapshot blocks queue replacement', async () => {
  const { player, session, state, original } = fixture();
  player.capture = () => ({ ...state, currentId: 'missing' });
  await assert.rejects(session.apply(input), /INVALID_PLAYER_STATE/);
  assert.deepEqual(state, original);
});

test('storage failure blocks playback changes and allows retry', async () => {
  const { session, storage, state, original } = fixture();
  const save = storage.save;
  storage.save = async () => { throw new Error('IO failure'); };
  await assert.rejects(session.apply(input), /IO failure/);
  assert.deepEqual(state, original);
  storage.save = save;
  await session.apply(input);
  assert.equal(await session.restore(), true);
});

test('a player error after replacement does not discard the recovery point', async () => {
  const { player, session, state, original } = fixture();
  player.replace = () => { state.playing = false; throw new Error('Player offline'); };
  await assert.rejects(session.apply(input), /Player offline/);
  assert.ok(await session.recoveryPoint());
  await session.restore();
  assert.deepEqual(state, original);
});

for (const [field, value] of Object.entries({
  ids: ['5', '6', '7'], currentId: '6', mode: 'single', playing: false, volume: 10
})) {
  test('unconfirmed ' + field + ' keeps the recovery point until the next successful restore', async () => {
    const { session, player, original } = fixture();
    await session.apply(input);
    const restore = player.restore;
    player.restore = copy => {
      copy[field] = value;
      restore(copy);
    };
    await assert.rejects(session.restore(), /RESTORE_UNCONFIRMED/);
    assert.deepEqual((await session.recoveryPoint()).original, original);
    player.restore = restore;
    assert.equal(await session.restore(), true);
  });
}

test('overlapping operations on one queue session are rejected', async () => {
  const { session, player } = fixture();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  player.replace = () => gate;
  const applying = session.apply(input);
  await assert.rejects(session.apply(input), /QUEUE_BUSY/);
  await assert.rejects(session.restore(), /QUEUE_BUSY/);
  release();
  await applying;
  assert.equal(await session.restore(), true);
});
