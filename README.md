# Song Filter Recommend

Filter a large music library, shuffle the matches into a temporary queue, and restore the original order and playback state when you are done.

从几千首收藏里组合筛选、随机试听，再恢复原来的队列和播放状态。零运行时依赖，附带可离线打开的交互演示。

**[Live Demo](https://r1chard-x1n.github.io/song-filter-recommend/)** · [Download ZIP](https://github.com/R1chard-X1n/song-filter-recommend/archive/refs/heads/main.zip) · [Quick start](#quick-start) · [中文文档](#中文文档) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [MIT](LICENSE)

![Offline demo: Cantonese and 1990s filters selected, with a shuffled three-track queue](assets/demo.png)

The screenshot shows the offline demo after selecting **粤语** and **90 年代**, then generating a random queue. Filtering only changes the match count; the original eight-track queue stays available until you restore it.

## Highlights

- **Combine filters** — OR within one dimension, AND across dimensions. Empty filters match the whole library. A misspelled dimension or tag matches nothing, so a typo cannot silently replace the full queue.
- **Seeded shuffle** — Fisher–Yates on a copy of every match, then the first *N* tracks. The default cap is 1000. The same input order and 32-bit unsigned seed reproduce the same queue.
- **Restore playback** — the first apply saves queue IDs, current track, mode, play/pause, and volume. Later shuffles keep that original recovery point. Restore succeeds only after those fields match again.
- **Works offline** — open [`examples/demo.html`](examples/demo.html) or the [root demo](index.html) in a browser. Eight fictional tracks, in-memory state, no account, network, or install step.
- **Small integration surface** — provide `capture`, `replace`, and `restore`. Optional storage uses `getItem` / `setItem` / `removeItem`. Callers supply songs, tags, and the player.

> **Scope** — reusable logic extracted from a personal music plugin. No platform adapters, client installers, or audio. Track metadata and tags come from the caller. Parts of the code were generated with AI tools such as DeepSeek and Codex.

## Quick start

Clone the repository, then run the snippet below from the repo root with Node.js 22 or 24. No `npm install` is required.

```sh
git clone https://github.com/R1chard-X1n/song-filter-recommend.git
cd song-filter-recommend
node
```

```js
const { buildLibrary, filterTracks, planPlayback } = require('./');

const library = buildLibrary([
  { id: 1, name: '月台以南', artists: ['蓝湾'], tags: { language: '粤语', decade: '90 年代' } },
  { id: 2, name: '雨天手记', artists: ['远行电台'], tags: { language: '华语', decade: '00 年代' } },
  { id: 3, name: '半山夜班车', artists: ['南线'], tags: { language: '粤语', decade: '90 年代' } }
]);

const hits = filterTracks(library, { language: ['粤语', '华语'], decade: '90 年代' });
const plan = planPlayback(hits, { seed: 42, maxQueue: 1000 });
console.log(plan.totalMatched, plan.orderedIds); // 2 matches, IDs as strings
```

To try the UI, open [`examples/demo.html`](examples/demo.html) locally, or visit the **[Live Demo](https://r1chard-x1n.github.io/song-filter-recommend/)**. Enable GitHub Pages from the `main` branch and the repository root (`/`) so that URL serves [`index.html`](index.html).

| Demo action | What you should see |
| --- | --- |
| Select **粤语** and **90 年代** | 3 matches; the original queue still has 8 tracks |
| Click **随机生成队列** | The queue becomes the three matching tracks, in random order |
| Click **清空条件** | Match count returns to 8; the visible queue still has 3 tracks |
| Change filters and generate again | A new order; the original 8 tracks can still be restored |
| Click **恢复原队列** | The original order returns; the current filters stay selected |

The demo shows queue changes only. It does not play audio. Refreshing the page clears demo state.

## Integrate with a player

Pass a player object with `capture`, `replace`, and `restore`. This snippet can continue from the Node.js session above.

```js
const { createQueueSession } = require('./');

let playerState = {
  ids: ['10', '11'], currentId: '11', mode: 'repeat', playing: false, volume: 35
};
const session = createQueueSession({
  capture: () => playerState,
  replace(ids) {
    playerState = { ...playerState, ids, currentId: ids[0], mode: 'sequence', playing: true };
  },
  restore(original) { playerState = original; }
});

await session.apply(hits, { seed: 42 });
await session.apply(hits, { seed: 7 });
await session.restore();
console.log(playerState.ids); // ['10', '11']
```

See the [Chinese documentation](#中文文档) for library fields, reserved tags, recovery checks, and storage notes. Browser usage is in [`examples/demo.js`](examples/demo.js). Run `npm run check` to syntax-check the demo script and execute the test suite.

This project is released under the [MIT License](LICENSE). [Third-party notices](THIRD-PARTY-NOTICES.md) record the project origin.

---

# 中文文档

想从几千首收藏里挑出「90 年代的粤语歌」，随机听一会儿，再接着原来的队列听？这组 JavaScript 模块可以把筛选结果变成一条临时队列，并在结束时恢复原来的曲目顺序和播放状态。

[在线演示](https://r1chard-x1n.github.io/song-filter-recommend/) · [下载源码与离线演示](https://github.com/R1chard-X1n/song-filter-recommend/archive/refs/heads/main.zip) · [使用示例](#在-nodejs-中试用) · [贡献指南](CONTRIBUTING.md) · [更新记录](CHANGELOG.md) · [MIT 许可](LICENSE)

> **项目范围**　这是从个人音乐插件中提取的通用逻辑。它不包含音乐平台适配器、客户端安装包或音频。歌曲和标签由调用方提供。项目部分代码由 DeepSeek 和 Codex 等 AI 工具辅助生成。

## 先试一遍

打开 [在线演示](https://r1chard-x1n.github.io/song-filter-recommend/)，或解压上面的 ZIP、保留目录结构，直接用浏览器打开 [`examples/demo.html`](examples/demo.html) 或仓库根目录的 [`index.html`](index.html)。演示里有 8 首虚构歌曲，全部操作都在内存中完成，无需账号、联网或安装依赖。

若要用 GitHub Pages 发布演示，请在仓库设置中选择 `main` 分支和根目录 `/`。根目录的 `index.html` 与 `examples/demo.html` 使用同一套演示脚本；`examples/demo.html` 仍按原来的相对路径加载 `src/`，本地直接打开即可。

| 操作 | 可以看到什么 |
| --- | --- |
| 选择「粤语」和「90 年代」 | 匹配 3 首，原队列依然有 8 首 |
| 点击「随机生成队列」 | 队列变成《月台以南》《半山夜班车》《同路人》，顺序随机 |
| 点击「清空条件」 | 匹配数回到 8，正在查看的队列仍有 3 首 |
| 换一组条件，再次生成队列 | 得到新的顺序，最初的 8 首仍然可以恢复 |
| 点击「恢复原队列」 | 8 首曲目按最初的顺序排列，筛选条件保留 |

演示只展示队列变化，不播放声音。刷新页面会清空演示状态。

## 在 Node.js 中试用

在仓库根目录运行 `node`，粘贴以下代码。无需 `npm install`。

```js
const { buildLibrary, filterTracks, planPlayback } = require('./');

const library = buildLibrary([
  { id: 1, name: '月台以南', artists: ['蓝湾'], tags: { language: '粤语', decade: '90 年代' } },
  { id: 2, name: '雨天手记', artists: ['远行电台'], tags: { language: '华语', decade: '00 年代' } },
  { id: 3, name: '半山夜班车', artists: ['南线'], tags: { language: '粤语', decade: '90 年代' } }
]);

const hits = filterTracks(library, { language: ['粤语', '华语'], decade: '90 年代' });
const plan = planPlayback(hits, { seed: 42, maxQueue: 1000 });
console.log(plan.totalMatched, plan.orderedIds); // 命中 2 首，ID 为字符串
```

- **筛选**　同一维度内取并集，不同维度间取交集。空条件匹配全部歌曲。拼错维度或标签会得到空结果，避免意外替换整单。
- **数据**　`id` 为数字或非空字符串，按字符串去重，保留第一条可用记录。`playable: false` 会跳过该曲。传入 `artists` 和毫秒时间戳 `likedAt` 后会得到歌手和本地时区的红心年份。两者对应的 `artist`、`likedYear` 是保留维度。
- **标签**　`tags` 可以使用 `language`、`decade`、`genre`，也可以自定义「场景」等维度。值可以是单个标签或数组。`library.categories` 给出整份曲库内各标签的歌曲数。
- **洗牌**　Fisher–Yates 在副本上打乱所有匹配项，再取前 N 首。默认最多 1000 首。相同输入顺序和相同的 32 位无符号种子会生成相同队列。独立洗牌之间可能重复，也不保证相邻歌曲来自不同歌手。

## 接入自己的播放器

把播放操作交给一个具有 `capture`、`replace` 和 `restore` 三个方法的对象。以下示例可接着上一段在 Node.js 交互环境中运行。

```js
const { createQueueSession } = require('./');

let playerState = {
  ids: ['10', '11'], currentId: '11', mode: 'repeat', playing: false, volume: 35
};
const session = createQueueSession({
  capture: () => playerState,
  replace(ids) {
    playerState = { ...playerState, ids, currentId: ids[0], mode: 'sequence', playing: true };
  },
  restore(original) { playerState = original; }
});

await session.apply(hits, { seed: 42 });
await session.apply(hits, { seed: 7 });
await session.restore();
console.log(playerState.ids); // ['10', '11']
```

三个方法都可以返回 Promise。播放器应在状态实际生效后再完成操作。队列 ID 必须是非空字符串，`currentId` 应属于队列，或为 `null`。模式是非空字符串，音量范围为 0 到 100。这里不保存曲内播放进度。

第一次应用前会写入并回读两份恢复数据。之后反复换条件仍使用最初的恢复点。`restore()` 核对队列、当前曲目、播放模式、播放或暂停状态及音量，全部一致才清理。没有恢复点时返回 `false`。如果播放器中途出错，请先查看 `await session.recoveryPoint()`，确认后重试恢复。

### 保存与隐私

默认使用内存，关闭页面或退出程序后恢复点消失。如需跨重启恢复，可把 `createStorage(store, 'my-player')` 作为 `createQueueSession` 的第二个参数。存储对象需实现 `getItem`、`setItem` 和 `removeItem`，缺失的键返回 `null`。浏览器中可按需使用 `localStorage`，参见 [存储测试](tests/storage.test.js)。

持久化会以明文保存歌曲 ID 和上述播放状态。给每个播放器与用户组合设置独立前缀，不要让多个标签页同时写同一份数据。主副本都损坏时会阻止覆盖。反馈问题时请使用虚构数据。

## 开发与许可

推荐 Node.js 22 或 24。运行 `npm run check` 检查演示脚本语法并执行全部测试。浏览器中的调用方式见 [demo.js](examples/demo.js)。

本项目采用 [MIT 许可](LICENSE)。[第三方声明](THIRD-PARTY-NOTICES.md) 记录了项目来源。
