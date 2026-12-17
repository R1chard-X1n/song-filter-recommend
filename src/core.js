/* Song Filter Recommend | MIT | AI-assisted development (DeepSeek, Codex) */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SongFilterCore = factory();
})(globalThis, function () {
  'use strict';

  const MAX_QUEUE_DEFAULT = 1000;
  const labels = new Map([
    ['language', '语种'], ['decade', '年代'], ['genre', '曲风'],
    ['likedYear', '红心年份'], ['artist', '歌手']
  ]);

  function values(input) {
    const list = Array.isArray(input) ? input : [input];
    return [...new Set(list.filter(v => v != null).map(v => String(v).trim()).filter(Boolean))];
  }

  function trackId(value) {
    if (typeof value !== 'string' && !Number.isFinite(value)) return '';
    return String(value).trim();
  }

  function likedYear(ms) {
    if (!(Number.isFinite(ms) && ms > 0)) return null;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : String(date.getFullYear());
  }

  // Each track contributes at most once to a tag's count, including collaborations.
  function buildLibrary(songs) {
    if (!Array.isArray(songs)) throw new TypeError('Expected an array of songs');
    const tracks = [];
    const counts = new Map();
    const seen = new Set();
    const stats = { input: songs.length, invalid: 0, unplayable: 0, duplicates: 0, liked: 0 };

    for (const song of songs) {
      const id = trackId(song?.id);
      if (!id) { stats.invalid++; continue; }
      if (song.playable === false) { stats.unplayable++; continue; }
      if (seen.has(id)) { stats.duplicates++; continue; }
      seen.add(id);

      const tags = Object.create(null);
      for (const [key, raw] of Object.entries(song.tags || {})) {
        if (key && key !== 'artist' && key !== 'likedYear') tags[key] = values(raw);
      }
      const year = likedYear(song.likedAt);
      if (year) stats.liked++;
      tags.likedYear = [year || '未红心'];
      tags.artist = values(song.artists);
      if (!tags.artist.length) tags.artist = ['未知歌手'];
      tracks.push({ ...song, id, tags });

      for (const [key, names] of Object.entries(tags)) {
        if (!counts.has(key)) counts.set(key, new Map());
        const group = counts.get(key);
        for (const name of names) group.set(name, (group.get(name) || 0) + 1);
      }
    }

    const categories = [];
    for (const key of new Set([...labels.keys(), ...counts.keys()])) {
      const group = counts.get(key);
      if (!group?.size || (key === 'likedYear' && !stats.liked)) continue;
      const tags = Array.from(group, ([name, count]) => ({ name, count }));
      if (key === 'likedYear') tags.sort((a, b) => (Number(b.name) || 0) - (Number(a.name) || 0));
      if (key === 'artist') tags.sort((a, b) => b.count - a.count);
      categories.push({ key, name: labels.get(key) || key, tags });
    }
    return { tracks, categories, stats };
  }

  // OR inside one dimension, AND between dimensions. Unknown filters match nothing.
  function filterTracks(library, selection = {}) {
    const groups = Object.entries(selection)
      .map(([key, raw]) => [key, new Set(values(raw))])
      .filter(([, names]) => names.size);
    return library.tracks.filter(track => groups.every(([key, names]) =>
      track.tags[key]?.some(name => names.has(name))
    ));
  }

  function createRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Fisher–Yates on a copy: shuffle the entire candidate pool before limiting it.
  function planPlayback(matches, { maxQueue = MAX_QUEUE_DEFAULT, seed } = {}) {
    if (!Number.isSafeInteger(maxQueue) || maxQueue < 1) throw new RangeError('Invalid maxQueue');
    if (seed === undefined) seed = Math.floor(Math.random() * 4294967296);
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xFFFFFFFF) throw new RangeError('Invalid seed');
    const rand = createRng(seed);
    const pool = matches.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const selected = pool.slice(0, maxQueue);
    return {
      selected,
      orderedIds: selected.map(item => trackId(item.id)),
      totalMatched: pool.length,
      omitted: pool.length - selected.length,
      queueLimit: maxQueue,
      seed
    };
  }

  return { buildLibrary, filterTracks, planPlayback, MAX_QUEUE_DEFAULT };
});
