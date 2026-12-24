# fish 生态与 DSH Go 适配索引

本文件只做索引与适配状态记录，不复制其他仓库的代码。最后核对：2026-12-24。

| 仓库 | 用途 | 许可 | DSH Go 适配状态 |
|---|---|---|---|
| [mochi-fish/dsh-fish](https://github.com/mochi-fish/dsh-fish) | 人格诞生与自主成长；数据在 `~/.dsh-fish` | MIT | **主攻/原型**；本面板直接读它的内部模块与数据，写设置走 `updateConfig` |
| [27Synthesis/dsh-go-fish-panel](https://github.com/27Synthesis/dsh-go-fish-panel) | 鱼·观测台上游原生插件 | MIT | 本仓库的上游；保留历史与署名 |
| [mochi-fish/fish-sessionless](https://github.com/mochi-fish/fish-sessionless) | 单会话架构、fish-bridge、fish-ledger、IM 桥 | MIT | 暂缓；需要外部进程/IM 桥，手机端后续可做 ledger 只读 |
| [mochi-fish/trillion-context](https://github.com/mochi-fish/trillion-context) | 陪伴向上下文压缩/检索代理 | MIT（fork 自 billion-context，需保留署名） | 暂缓；后续可做只读健康/水位状态 |
| [mochi-fish/vrc-body](https://github.com/mochi-fish/vrc-body) | VRChat 桌面身体控制 | AGPL-3.0-only | 不适配 DSH Go；只链接，绝不并入本仓库 |
| [mochi-fish/.github](https://github.com/mochi-fish/.github) | 组织资料页 | MIT | 无插件 |

## 本仓库的原生适配范围

以 dsh-fish 1.4.3 为原型：

- 原生面板：观测台、生活、设置、数据；
- 设置：113 项，覆盖 dsh-fish 设置页的大部分日常项；
- 只读：状态、体检、日记、事件、判决账、纸条、请求、作品、梦、视频记录、出门、日报、日志、B 站登录状态、身份文档、规则摘要；
- 网页版保留：B 站扫码/ cookie、手动备份与恢复、云端目标/口令、工具白名单、记忆后端切换、出门/请神、重置/导入、自更新安装。

后续若把其他 fish 配套纳入，只做低成本只读或明确的配置入口，不改写 dsh-fish 的历史文件。
