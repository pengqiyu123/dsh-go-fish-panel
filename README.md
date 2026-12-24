# 鱼·观测台 · dsh-fish 在 DSH Go 的原生面板

[上游：27Synthesis/dsh-go-fish-panel](https://github.com/27Synthesis/dsh-go-fish-panel) · MIT
原型：[mochi-fish/dsh-fish](https://github.com/mochi-fish/dsh-fish) 1.4.3

给 [DSH Go](https://github.com/deepseek-ai) 手机 App 用的原生插件：把 **dsh-fish（大肥鱼）** 在手机上原本看不到的状态、日记、事件、判决账、纸条、请求、作品、日志和设置，搬进四个原生面板。

本仓库基于上游 `dsh-go-fish-panel` 0.4.1 扩展；保留上游的 MIT 署名与历史（见 `LICENSE`、`THIRD_PARTY.md`）。

## 现在能做什么

### 1. 鱼·观测台（主面板）

- 状态：现在在做什么、成长第几天、阶段、判断/很牢/矛盾/疤、立场、身份文档、冷落天数、规则授权；
- 健康摘要：dsh-fish 的 `examine()` 体检；
- B 站登录状态（只显示是否登录、昵称，**不显示 cookie**）；
- 最近她说的话、最近成长记录；
- 四个常用开关：上 B 站、做梦、写日记、主动找你；
- 侧边栏座位开关；
- 直接打开「生活 / 设置 / 数据」面板。

### 2. 鱼·生活（只读）

目录 + 10 个子页：日记（遵守 `diary.visible`）、最近事件、判决账、小纸条、请求、作品、梦、看过的视频、出门状态、每日报告。只读，不写 `events.jsonl` 或任何历史文件。

### 3. 鱼·设置

六个设置页、**113 项设置**，对齐 dsh-fish 1.4.3 的 `DEFAULTS` / `LIMITS`：

- 鱼·作息：成长周期、醒来时段、每天醒几次、事件配额、对话热窗、日记、作品版本、回头想、主动性、兴趣、梦、称呼；
- 鱼·上网：B 站总闸、自动逛、翻视频参数、字幕、看画面、屏蔽词/UP 主/时长、请求节奏；
- 鱼·评论区：评论、楼中楼回复、看回复时段、@ 设置、认识群里的其他人；
- 鱼·主动：主动开口、主动做事、提醒、旧话匹配、提示词排序；
- 鱼·记忆：会话轮换/携带、时区/时间显示、群房轮换、身份文档预算、记忆偏好、规矩；
- 鱼·更多：自动备份、云端备份的节奏开关、灵魂/心情/画面/原文档案、更新通道、观测路由、网页版观测站、隐私、桥接端口、工具面。

保存行为：

- 只写真的改了的键；没有改动不写盘；
- 走 dsh-fish 自己的 `updateConfig()`：文件锁、坏配置拒绝覆盖、归一化、阶段留痕；
- 数值按 dsh-fish 的上下限夹紧；时段起止相同、非法枚举、非法 IANA 时区会被拦下；
- 写盘失败会在面板里提示，不会静默成功。

### 4. 鱼·数据

版本、数据目录、事件数、配置状态、备份/日志是否存在、B 站登录、身份文档字数；最近 30 行运行日志；体检摘要；网页版专属操作清单。

### 状态条

输入框上方显示当前成长摘要（例如 `鱼 第3天 · 信任`），点开进入观测台。读取失败退回 `鱼·观测台`。

## 原生与网页版的边界

原生面板负责「看 + 日常设置」；以下操作仍回网页版 **设置 → 大肥鱼**（DSH Go 的网页版入口）：

- B 站扫码登录、粘贴/测试 cookie；
- 手动备份/从文件恢复、云端目标与口令、日志导出、搬家目录选择；
- 工具白名单/处境文案、记忆后端切换/迁移、工具面收窄需要的重启；
- 出门/请神的开始/结束/核对、重置/导入、插件自更新安装；
- 记忆星图、内置说明 wiki、SVG 放大拖动等浏览器交互。

这些在「鱼·数据 → 关于」和对应页面里有提示。原生面板不会碰 `owner.json` 里的 cookie，也不会把任何凭据放进视图或日志。

## 数据来源与安全

- 读：直接 import dsh-fish 的 `store / settings / derive / status / health / report / decisions / works / history / ask / dream / inbox / outing / selfdoc / stance / unlock` 等内部模块；找不到 `@ssamurias/dsh-fish` 时降级为文件读取并显示「不可用」，面板不崩。
- 写：只通过 dsh-fish 的 `updateConfig()` 改 `config.json`；不改 `events.jsonl`、不直接写历史文件。
- 数据根遵循 `DSH_FISH_HOME` 与 `~/.dsh-fish-location.json` 的迁移指针，不硬编码 `~/.dsh-fish`。
- 当前适配锁定 dsh-fish **1.4.3**；dsh-fish 升级后若内部模块/字段变化，需要重新跑检查并更新 `settings-schema.js`。

## 安装

当前 profile：

```sh
dsh plugin --profile web add /root/.dsh/dsh-go/plugins/local-fish-panel
```

本地开发时 `lib/` 改动后，在 App 的「引擎」页重启引擎（或重载插件）才会生效；清单 `package.json` 改动会自动重读。

## 检查

```sh
node /root/.dsh/skills/dsh-go-plugin/kit/bin/check.mjs . --load
```

检查器会校验清单、处理函数和初始视图；子页视图由测试脚本遍历校验（`lib/index.js` 的翻页动作）。

## fish 生态索引

本仓库只维护原生面板，不复制其他 fish 插件代码。生态清单与适配优先级见 [docs/fish-ecosystem.md](docs/fish-ecosystem.md)；第三方署名见 [THIRD_PARTY.md](THIRD_PARTY.md)。

## 许可与署名

- 本仓库基于 `27Synthesis/dsh-go-fish-panel`（MIT，Copyright (c) 2026 27Synthesis），完整保留 `LICENSE` 与上游历史；
- dsh-fish 为 `mochi-fish/dsh-fish`（MIT），本仓库只通过其公开/内部接口读取与改配置，未复制其源码；
- 其他 fish 生态仓库的许可与适配状态见 `docs/fish-ecosystem.md`；其中 `vrc-body` 为 AGPL-3.0，本仓库只链接、不并入代码。
