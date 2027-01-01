# Capy 汉化（capy-zh）

给 [Capy](https://capy.ai) 桌面版加中文界面。**不修改安装目录、不打包替换任何文件**，用运行时注入的方式把界面文案翻成简体中文。

- 词典 4172 条，覆盖设置页、项目、会话、右键菜单、各类弹窗、上下文面板、用量面板
- 一键启动，装完从桌面或开始菜单的 Capy 图标进就和平时一样用
- Capy 更新后一般是重新双击一次图标即可恢复，不需要重新装

## 环境要求

- Windows 10 / 11
- 已安装 Capy 桌面版（Electron 版，默认装在 `%LOCALAPPDATA%\Programs\Capy`）
- PowerShell 5.1 或更新（系统自带，无需装任何东西）
- 不需要管理员权限

## 安装

1. 下载本仓库（`Code` → `Download ZIP`，或 `git clone https://github.com/peterzhz/capy-zh.git`），解压到任意目录，**路径里尽量不要带空格**
2. 在该目录打开 PowerShell：
   - Windows 11：在资源管理器地址栏输入 `powershell` 回车；或打开「终端」后 `cd` 到该目录
   - Windows 10：在该目录空白处按住 `Shift` 右键 → `在此处打开 PowerShell 窗口`
3. 运行：

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

4. 桌面会多一个 **Capy 汉化版** 图标；开始菜单里的 **Capy** 和 **Capy 汉化版** 也会指向汉化启动器（原版快捷方式另存为 **Capy 原版**）

> 安装脚本只在桌面和开始菜单建快捷方式。不改注册表、不改系统设置、不装任何服务。

## 使用

- 双击桌面 **Capy 汉化版** 或开始菜单的 **Capy** → 自动启动 Capy 并开启汉化
- 已经开着的 Capy 会被关掉再重开一次（带调试端口启动，已有实例时参数不生效，这是 Electron 的限制）
- 关闭 Capy 后注入器会自动退出

手动启动（不用快捷方式）：

```powershell
powershell -ExecutionPolicy Bypass -File .\src\start-capy-zh.ps1
```

## 工作原理

1. 用 `--remote-debugging-port=9333` 启动 Capy
2. `src/injector.ps1` 通过 Chrome DevTools Protocol 连上页面
3. 把 `src/dict.json` 塞进 `src/inject.js`，在页面里执行：
   - 文本节点整句匹配 → 模板规则（日期、时长、`3 行新增` 这类）→ 逐词兜底
   - `MutationObserver` 监听新增节点；页面可见且节点数不超过 15000 时每 5 秒兜底全量重扫（长会话页面只靠增量处理）
   - `title` / `aria-label` / `placeholder` / `alt` 一起翻
   - 等宽字体区域（代码、变量名、命令）**一律不翻**
   - 记住每个节点的英文原文，词典更新后能重译旧节点
4. 注入器每 2 秒检查 `dict.json` / `inject.js` 的时间戳：文件一保存，就把带新版本号的新词典重新注入页面，旧实例先拆除再按新词典重译旧节点（热更新）

因为只改运行中的页面，Capy 的签名、自动更新、安装目录都不受影响。

## 文件结构

```
install.ps1              建桌面与开始菜单快捷方式
src/start-capy-zh.ps1    启动器：拉起 Capy + 注入器
src/injector.ps1         注入器：CDP 连接、注入、保活
src/inject.js            注入模板（__DICT__ / __VERSION__ 占位）
src/dict.json            词典，英文原文 → 中文
tools/check-dict.js      词典与脚本引用自检
.github/workflows/check.yml  推送与 PR 时自动运行自检
```

## 词典自检

```bash
node tools/check-dict.js
```

词典由 PowerShell 读取，而 **PowerShell 的 JSON 解析不区分大小写**——`Tokens` 和 `tokens` 同时存在会让整个词典读不进去、注入器直接退出。提交前跑一次自检可以避免这个问题。

自检会检查 JSON 合法性、精确重复键与大小写重复键、空值、键首尾空白、`inject.js` 的 `__DICT__` / `__VERSION__` 占位符、防重复注入守卫与热重载支持、`src/*.ps1` 引用到的文件是否都在 `src/` 里、`*.ps1` 是否带 UTF-8 BOM。任意一项失败退出码非零。向 GitHub 推送或提 PR 时，`.github/workflows/check.yml` 也会自动跑一遍，另外检查中英文 README 提到的日志路径与注入器一致。

## 常见问题

**界面还是英文？**
先看 `src/capy-zh.log`，正常应该有 `载入词典 N 条` 和 `注入成功`。如果写着"Capy 已退出"，说明从别的方式启动了 Capy，改从桌面或开始菜单的 Capy 图标启动一次。日志写在仓库目录里、每次启动追加，不会自动轮转，排查完可以直接删掉。

**某个地方没翻译？**
截图发 issue（附原文和所在页面）。词典是按英文原文精确匹配的，新版本新增的句子通常还没收录。

**改了词典怎么生效？**
直接编辑 `src/dict.json`（或 `src/inject.js` 里的模板/逐词表）并保存即可：注入器每 2 秒检查文件时间戳，发现变化后自动重载并把新词典推到所有打开的窗口，已显示的文案也会按新词典重译，不需要重启 Capy 或注入器。日志里会出现 `载入词典`、`检测到词典/脚本变更，热更新` 和 `热更新成功`；如果保存时 JSON 写坏了，日志会记录 `热更新读取失败` 并继续沿用旧词典，修好后保存即可。

**Capy 自动更新后失效？**
重新从桌面或开始菜单的 Capy 图标启动。绝大多数条目按原文匹配，不受版本影响。

**为什么代码、分支名、路径不翻译？**
这些是程序标识或数据，翻了会让人对不上仓库和文件。变量名翻译错（比如把 `attempt` 译成"尝试"）甚至会误导阅读，所以按等宽字体整体跳过。

**端口 9333 被占用？**
`src/start-capy-zh.ps1` 和 `src/injector.ps1` 都支持 `-Port` 参数，启动器会自动把端口转给注入器。桌面快捷方式默认用 9333；要换端口，右键快捷方式 → 属性，在「目标」末尾追加 `-Port 9334`，或手动运行：

```powershell
powershell -ExecutionPolicy Bypass -File .\src\start-capy-zh.ps1 -Port 9334
```

**杀毒软件报警？**
脚本只做三件事：启动进程、连本地 9333 端口的 WebSocket、在 Capy 页面里执行 JS。没有联网下载、没有改系统设置。不放心可以逐行读，全部是纯文本 PowerShell。

## 已知限制

- 只支持 Capy **桌面版**（Electron），网页版用浏览器插件更合适
- 新版本新增的文案会先显示英文，需要补词
- 中文只影响界面文案，不影响模型输出、会话内容和你的文件
- 系统托盘（任务栏通知区）图标的右键菜单由 Capy 主进程用 Electron 原生 Menu 构建：Capy 的 Electron fuse 关掉了 `--inspect`，启动器启动前会把这个 fuse 开关位翻回开启（只改 Capy.exe 的 1 个字节；Capy 更新后 exe 会被还原，下次从启动器启动时自动重新应用），用 `--inspect` 启动后注入器通过主进程 inspector 包装 `Menu.buildFromTemplate` 来翻译这些菜单项（New Thread、Needs you、Unread、View all threads…、Quit Capy 等）。窗口内由页面 DOM 渲染的右键菜单走页面注入翻译；不是页面渲染的原生菜单（如文本框系统菜单）保持系统语言

## 免责声明

本项目是非官方社区汉化，与 Capy / Scrapybara, Inc. 没有任何关系。

- 不修改、不重打包、不破解 Capy 的任何文件，不绕过任何授权与计费
- `dict.json` 中的英文原文来自软件界面本身，仅用于界面本地化；Capy 软件及其文案版权归 Scrapybara, Inc. 所有
- 仅供个人学习与本地化便利使用。因使用本工具产生的任何问题由使用者自行承担
- 如果版权方提出异议，本项目会立即停止分发

## License

MIT（仅适用于本项目代码），详见 [LICENSE](LICENSE)；界面文案版权说明见 [THIRD-PARTY-NOTICE.md](THIRD-PARTY-NOTICE.md)。

## 贡献

欢迎补词条，见 [CONTRIBUTING.md](CONTRIBUTING.md)。
