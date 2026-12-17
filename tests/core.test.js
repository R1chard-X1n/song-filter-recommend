'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildLibrary, filterTracks, planPlayback } = require('..');

const songs = [
  { id: 1, artists: ['A', 'B', 'A'], tags: { language: ['粤语', '粤语'], genre: '流行' }, likedAt: Date.UTC(2022, 6, 1) },
  { id: '2', artists: 'B', tags: { language: '华语', genre: '流行' } },
  { id: '3', artists: ['C'], tags: { language: '粤语', genre: ['民谣', '摇滚'] }, likedAt: Date.UTC(2025, 6, 1) },
  { id: '4', artists: ['D'], tags: { language: '英语' }, playable: false },
  { id: '1' }, null, { id: ' ' }
];
const library = buildLibrary(songs);
const ids = selection => filterTracks(library, selection).map(t => t.id);
const tags = key => library.categories.find(group => group.key === key).tags;

test('numeric and string IDs are compared by value, keeping the first playable entry', () => {
  assert.deepEqual(ids({}), ['1', '2', '3']);
  assert.deepEqual(library.stats, { input: 7, duplicates: 1, invalid: 2, unplayable: 1, liked: 2 });
  assert.equal(buildLibrary([{ id: 0, playable: false }, { id: '0' }]).tracks.length, 1);
});

test('counts unique songs, not occurrences or number of collaborators', () => {
  assert.deepEqual(tags('language'), [{ name: '粤语', count: 2 }, { name: '华语', count: 1 }]);
  assert.deepEqual(tags('artist')[0], { name: 'B', count: 2 });
  assert.deepEqual(ids({ artist: 'B' }), ['1', '2']);
  for (const { key, tags } of library.categories) {
    for (const { name, count } of tags) assert.equal(ids({ [key]: name }).length, count);
  }
});

test('OR within groups and AND between groups', () => {
  assert.deepEqual(ids({ language: ['粤语', '华语'], genre: '流行' }), ['1', '2']);
  assert.deepEqual(ids({ language: '粤语', genre: ['流行', '摇滚'] }), ['1', '3']);
  assert.deepEqual(ids({ language: '粤语', artist: 'B' }), ['1']);
  assert.deepEqual(ids({ artist: 'A', genre: '摇滚' }), []);
});

test('missing and unknown tags never silently expand a selection', () => {
  assert.deepEqual(ids({ langauge: '粤语' }), []);
  assert.deepEqual(ids({ genre: '无此标签' }), []);
  assert.deepEqual(ids({ language: [], genre: [' ', null] }), ['1', '2', '3']);
});

test('year comes from the liked timestamp, ignoring labels with reserved names', () => {
  assert.deepEqual(tags('likedYear').map(t => t.name), ['2025', '2022', '未红心']);
  assert.deepEqual(ids({ likedYear: 2022 }), ['1']);
  assert.deepEqual(ids({ likedYear: '未红心' }), ['2']);
  const noLikes = buildLibrary([{ id: 1, likedAt: -1, tags: { likedYear: '2099', artist: 'Fake' } }]);
  assert.deepEqual(noLikes.categories.map(t => t.key), ['artist']);
  assert.deepEqual(noLikes.tracks[0].tags.artist, ['未知歌手']);
});

test('custom dimensions support multiple values and unusual keys', () => {
  const special = buildLibrary([{ id: 'a', tags: { 场景: ['晨跑', '公路'], constructor: '自定义' } }]);
  assert.equal(filterTracks(special, { 场景: '公路', constructor: '自定义' }).length, 1);
  assert.equal(filterTracks(special, { toString: '自定义' }).length, 0);
});

test('empty library and no matches produce empty queues', () => {
  assert.deepEqual(buildLibrary([]).categories, []);
  assert.deepEqual(planPlayback([]).orderedIds, []);
});

test('same seed reproduces the order without modifying the input', () => {
  const input = Array.from({ length: 60 }, (_, i) => ({ id: i }));
  for (const seed of [0, 10, 0xffffffff]) {
    const plan = planPlayback(input, { seed });
    assert.deepEqual(planPlayback(input, { seed }).orderedIds, plan.orderedIds);
    assert.deepEqual(new Set(plan.orderedIds), new Set(input.map(t => String(t.id))));
  }
  assert.notDeepEqual(planPlayback(input, { seed: 1 }).orderedIds, planPlayback(input, { seed: 2 }).orderedIds);
  assert.ok(input.every((item, index) => item.id === index));
  assert.deepEqual(songs[0].artists, ['A', 'B', 'A']);
});

test('shuffle before limiting the queue, including candidates past index 1000', () => {
  const input = Array.from({ length: 2500 }, (_, i) => ({ id: i + 1 }));
  const plan = planPlayback(input, { seed: 42 });
  assert.equal(plan.selected.length, 1000);
  assert.equal(plan.totalMatched, 2500);
  assert.equal(plan.omitted, 1500);
  assert.equal(new Set(plan.orderedIds).size, 1000);
  assert.ok(plan.selected.some(t => t.id > 1000));
  assert.deepEqual(planPlayback(input, { seed: 42, maxQueue: 5 }).orderedIds, plan.orderedIds.slice(0, 5));
});

test('invalid queue limits and random seeds are rejected', () => {
  for (const maxQueue of [0, -1, 0.5, Infinity, NaN]) assert.throws(() => planPlayback([], { maxQueue }), RangeError);
  for (const seed of [-1, 0.5, 0x100000000]) assert.throws(() => planPlayback([], { seed }), RangeError);
});
