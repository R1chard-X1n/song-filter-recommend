'use strict';

// Synthetic tracks only. No account, audio files, network or persistent storage.
const songs = [
  ['月台以南', '蓝湾', '粤语', '90 年代', '流行', 2024],
  ['雨天手记', '远行电台', '华语', '00 年代', '民谣', 2025],
  ['半山夜班车', '南线', '粤语', '90 年代', '摇滚', 2025],
  ['等一次日出', '林边', '华语', '90 年代', '流行', 2024],
  ['01:40 AM', 'June Room', '英语', '10 年代', '摇滚'],
  ['橙色的海', '蓝湾', '粤语', '00 年代', '流行', 2025],
  ['同路人', '远行电台', '粤语', '90 年代', '民谣'],
  ['Night Ferry', 'June Room', '英语', '00 年代', '流行', 2024]
].map(([name, artist, language, decade, genre, year], i) => ({
  id: String(i + 1), name, artists: [artist],
  likedAt: year ? Date.UTC(year, 5, 1) : null,
  tags: { language, decade, genre }
}));

const el = id => document.getElementById(id);
const { buildLibrary, filterTracks } = window.SongFilterCore;
const { createQueueSession } = window.SongFilterController;
const library = buildLibrary(songs);
const tracks = new Map(library.tracks.map(track => [track.id, track]));
const selection = Object.create(null);
const buttons = [];
let state = {
  ids: [...tracks.keys()], currentId: '2', mode: 'repeat', playing: false, volume: 35
};
const session = createQueueSession({
  capture: () => state,
  replace(ids) {
    state = { ...state, ids, currentId: ids[0], mode: 'sequence', playing: true };
  },
  restore(original) { state = original; }
});

function renderQueue() {
  const rows = state.ids.map(id => {
    const song = tracks.get(id);
    const li = document.createElement('li');
    const info = document.createElement('div');
    const title = document.createElement('strong');
    const meta = document.createElement('span');
    title.textContent = song.name;
    meta.textContent = [song.artists[0], song.tags.language[0], song.tags.decade[0], song.tags.genre[0]].join(' · ');
    info.append(title, meta);
    li.append(info);
    return li;
  });
  el('tracks').replaceChildren(...rows);
}

function updateFilters() {
  for (const { button, key, name } of buttons) {
    button.setAttribute('aria-pressed', String(selection[key]?.includes(name) || false));
  }
  const count = filterTracks(library, selection).length;
  el('summary').textContent = '匹配 ' + count + ' / ' + songs.length + ' 首';
  el('apply').disabled = count === 0;
  el('clear').disabled = Object.keys(selection).length === 0;
}

for (const category of library.categories) {
  const { key } = category;
  const group = document.createElement('fieldset');
  const label = document.createElement('legend');
  const row = document.createElement('div');
  label.textContent = category.name;
  group.append(label, row);
  for (const { name, count } of category.tags) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name + ' · ' + count;
    button.addEventListener('click', () => {
      const current = new Set(selection[key]);
      if (current.has(name)) current.delete(name);
      else current.add(name);
      if (current.size) selection[key] = [...current];
      else delete selection[key];
      updateFilters();
    });
    row.append(button);
    buttons.push({ button, key, name });
  }
  el('filters').append(group);
}

el('clear').addEventListener('click', () => {
  for (const key of Object.keys(selection)) delete selection[key];
  updateFilters();
});

el('apply').addEventListener('click', async () => {
  const plan = await session.apply(filterTracks(library, selection));
  el('heading').textContent = '随机队列 · ' + plan.orderedIds.length + ' 首';
  el('status').textContent = '原始队列已保存。可再洗一次，或换一组条件。';
  el('apply').textContent = '重新生成队列';
  el('restore').disabled = false;
  renderQueue();
});

el('restore').addEventListener('click', async () => {
  await session.restore();
  el('heading').textContent = '原始队列';
  el('status').textContent = '已恢复原来的曲目顺序和暂停状态，筛选条件仍然保留。';
  el('apply').textContent = '随机生成队列';
  el('restore').disabled = true;
  renderQueue();
});

renderQueue();
updateFilters();
