# Song Filter Recommend · 歌单筛选与随机队列

想从几千首收藏里挑出「90 年代的粤语歌」，随机听一会儿，再接着原来的队列听？这组 JavaScript 模块可以把筛选结果变成一条临时队列，并在结束时恢复原来的曲目顺序和播放状态。

[下载源码与离线演示](https://github.com/R1chard-X1n/song-filter-recommend/archive/refs/heads/main.zip) · [使用示例](#在-nodejs-中试用) · [贡献指南](CONTRIBUTING.md) · [更新记录](CHANGELOG.md) · [MIT 许可](LICENSE)

> **项目范围**　这是从个人音乐插件中提取的通用逻辑。它不包含音乐平台适配器、客户端安装包或音频。歌曲和标签由调用方提供。项目部分代码由 DeepSeek 和 Codex 等 AI 工具辅助生成。

## 先试一遍

解压上面的 ZIP，保留目录结构，直接用浏览器打开 [`examples/demo.html`](examples/demo.html)。演示里有 8 首虚构歌曲，全部操作都在内存中完成，无需账号、联网或安装依赖。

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
