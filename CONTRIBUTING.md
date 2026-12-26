# 参与贡献

欢迎提交可复现的问题、测试和改进。这个仓库维护可独立运行的歌单筛选、洗牌和队列恢复逻辑。请用本地构造的数据和模拟播放器演示问题。

## 开发环境

仓库没有第三方运行时依赖。建议使用 Node.js 22 或 24。

```sh
git clone https://github.com/R1chard-X1n/song-filter-recommend.git
cd song-filter-recommend
npm run check
```

如需提交改动，请先 Fork，基于自己的分支向 `main` 提交 Pull Request。标题简要说明行为变化。欢迎用中文或英文交流。

| 位置 | 修改时关注的行为 |
| --- | --- |
| `src/core.js` | 去重、标签计数、组合条件、洗牌及队列上限 |
| `src/controller.js` | 播放器状态、重复应用、并发调用和恢复确认 |
| `src/storage.js` | 写入校验、损坏回退、存储隔离和清理失败 |
| `examples/`、`index.html` | 打开 `examples/demo.html` 或根目录 `index.html`，按 README 中的 8 → 3 → 8 流程检查 |
| `tests/` | 使用 Node.js 自带的测试框架，随机相关断言请固定种子 |

## 提交之前

- 修复问题时优先加入能复现它的测试。改动公开接口时同步更新 README 和示例。
- 运行 `npm run check`。涉及界面时补充浏览器和实际操作结果，说明没有验证的环境。
- 不要提交真实听歌记录、账号信息、令牌、恢复文件、平台内部接口、客户端适配器或第三方二进制文件。
- 引用外部代码时请注明来源并保留许可。提交贡献前请确认有权以本项目的 MIT 许可提供这些改动。

遇到可能泄露隐私的问题，请先阅读 [SECURITY.md](SECURITY.md)。
