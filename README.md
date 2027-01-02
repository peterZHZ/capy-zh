# Capy 汉化（capy-zh）

给 [Capy](https://capy.ai) 桌面版加简体中文界面。

- 词典 **4258 条**：覆盖设置各页、项目、会话、右键菜单、各类弹窗、上下文/用量面板、插件与探索页、托盘右键菜单等
- 装好后和平时一样从图标启动，自动带汉化
- 词典热更新：保存 `src/dict.json` 后自动生效，不用重启 Capy
- Capy 自动更新后，从「Capy 汉化版」图标重新启动一次即可恢复

> 原理是运行时注入（连上 Capy 的调试端口，在页面里把界面文案换成中文），不重打包、不替换安装目录里的文件。唯一会碰到安装目录的操作：为了翻译托盘右键菜单，启动器会把 `Capy.exe` 里一个开关位（Electron 的 Node inspector fuse）翻转 1 个字节，见文末「已知限制」。

## 环境要求

- Windows 10 / 11
- 已安装 Capy 桌面版（Electron 版，默认装在 `%LOCALAPPDATA%\Programs\Capy`）
- PowerShell 5.1 或更新（系统自带，无需安装任何东西）
- 不需要管理员权限

## 安装

1. 下载本仓库（页面右上角 `Code` → `Download ZIP`，或 `git clone https://github.com/peterzhz/capy-zh.git`），解压到任意目录（路径里尽量不要有空格）
2. 在仓库目录打开 PowerShell：
   - Windows 11：在资源管理器地址栏输入 `powershell` 回车，或打开「终端」后 `cd` 到该目录
   - Windows 10：在该目录空白处按住 `Shift` 右键 → `在此处打开 PowerShell 窗口`
3. 运行安装脚本：

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

4. 装好后：
   - 桌面出现 **Capy 汉化版** 图标
   - 开始菜单出现 **Capy 汉化版**（原版快捷方式已改名为 **Capy 原版**）
   - 快捷方式已写入独立的 AppUserModelID，**可以放心固定到「开始」或任务栏**，固定出来的就是汉化版

> 安装脚本只做两件事：生成一个无窗口启动器 `capy-zh-launcher.exe`，并在桌面和开始菜单创建快捷方式。不改注册表、不改系统设置、不装服务。

## 怎么用

**日常启动：直接双击桌面或开始菜单里的「Capy 汉化版」图标。**

- 如果 Capy 已经在运行，会弹窗：「需要重启已运行的 Capy 才能启用调试端口（未保存的内容请先保存）。现在重启？」→ 点 **是**
- 等几秒，Capy 会关闭并自动重新打开，界面就是中文了
- 之后正常使用即可，翻译自动生效；代码块、命令、路径、变量名保持英文原文

**退出**：正常关闭/退出 Capy 就行，注入器会跟着退出。

**想用回英文原版**：从开始菜单的 **Capy 原版** 图标启动。

**Capy 自动更新之后**：自动更新会把 Capy 重启成不带调试端口的实例，汉化会暂时失效。只要再从「Capy 汉化版」图标启动一次即可恢复（不需要重新安装）。

**本工具更新之后**：重新 `git pull` 或下载 ZIP 后，再运行一次 `install.ps1`。

### 手动启动（不用快捷方式）

```powershell
powershell -ExecutionPolicy Bypass -File .\src\start-capy-zh.ps1
```

### 开箱即用的翻译范围

- 界面文本、`title` / `aria-label` / `placeholder` / `alt` 属性
- 日期、时长、行数统计、`N secrets in this paste` 这类带变量的句子（模板匹配）
- 原生托盘右键菜单、退出确认弹窗、主进程提示（需要启动器带 `--inspect`）
- 等宽字体区域（代码、命令、变量名、路径）统一跳过，不翻译

## 常见问题

**界面还是英文？**
先看仓库里的 `src/capy-zh.log`：正常应有 `载入词典 N 条`、`注入成功`（或 `热更新成功`）。如果写着 `Capy 已退出`，说明 Capy 不是从「Capy 汉化版」图标启动的（比如系统自动更新后自己重启了）——关掉再从「Capy 汉化版」图标启动一次。日志每次启动追加，不会自动清理，可以随时删掉。

**托盘右键菜单还是英文？**
托盘菜单需要启动器带 `--inspect` 启动并注入主进程；请确认是**从「Capy 汉化版」图标启动的**（日志里会有 `托盘菜单汉化已注入`）。如果重启后仍然英文，把菜单截图发 issue。

**某个地方没翻译？**
截图发 issue（附英文原文和所在页面）。词典按英文原文匹配，新版本新增的句子、插件自带描述通常还没有收录。

**改了词典怎么生效？**
编辑 `src/dict.json`（或 `src/inject.js` 里的模板/逐词表）并保存即可：注入器每 2 秒检查文件时间戳，发现变化后自动重载并把新词典推到所有打开的窗口，已经显示的文案也会重新翻译，不需要重启。日志会出现 `检测到词典/脚本变更，热更新` 和 `热更新成功`；如果 JSON 写坏了，日志会记录 `热更新读取失败` 并沿用旧词典，修好保存即可。

**为什么代码、分支名、路径不翻译？**
这些是程序标识或数据，翻了会让人对不上仓库和文件，所以按等宽字体整体跳过。

**端口 9333 被占用？**
启动器会检测 IPv4 端口占用并自动改用下一个空闲端口（9334 起）；也可以手动指定：

```powershell
powershell -ExecutionPolicy Bypass -File .\src\start-capy-zh.ps1 -Port 9334
```

**杀毒软件报警？**
脚本只做：启动/关闭 Capy 进程、连本机调试端口的 WebSocket、在 Capy 页面里执行 JS、翻转 Capy.exe 的 1 个 fuse 字节。没有联网下载、不改系统设置，全部是纯文本 PowerShell，可以逐行检查。

## 工作原理

1. 启动器以 `--remote-debugging-port=9333 --inspect=127.0.0.1:9433` 启动 Capy
2. `src/injector.ps1` 通过 Chrome DevTools Protocol 连上每个页面
3. 把 `src/dict.json` 拼进 `src/inject.js`，在页面里执行：
   - 文本节点：整句匹配 → 模板规则（日期、时长、`3 行新增` 等）→ 逐词兜底
   - `MutationObserver` 监听新增/变化的节点，属性（`title` / `aria-label` / 等）单独处理
   - 等宽字体区域跳过；记住每个节点原文，词典更新后重译旧节点
4. 注入器同时连接主进程的 inspector，包装 `Menu.buildFromTemplate`，把托盘右键菜单的标签翻成中文
5. 注入器每 2 秒检查 `dict.json` / `inject.js` 的时间戳，保存后自动热更新

## 文件结构

```
install.ps1              建启动器与快捷方式（桌面 + 开始菜单）
src/start-capy-zh.ps1    启动器：翻 fuse、拉起 Capy + 注入器
src/injector.ps1         注入器：CDP 连接、注入、热更新、主进程菜单汉化
src/inject.js            页面注入脚本（含 __DICT__ / __VERSION__ 占位）
src/dict.json            词典：英文原文 → 中文
tools/check-dict.js      词典与脚本引用自检
.github/workflows/check.yml  推送与 PR 时自动运行自检
```

## 词典自检

```bash
node tools/check-dict.js
```

词典由 PowerShell 读取，而 PowerShell 的 JSON 解析不区分大小写——`Tokens` 和 `tokens` 同时存在会让整个词典读不进去。自检会检查 JSON 合法性、精确/大小写重复键、空值、键首尾空白、占位符、注入引擎可加载性、模板样例、`src/*.ps1` 引用文件和 UTF-8 BOM。推送到 GitHub 或提 PR 时 CI 也会跑一遍。

## 已知限制

- 只支持 Capy **桌面版**（Electron）；网页版请用浏览器翻译
- 新版本新增的文案可能先显示英文，需要补词；插件/技能/主题的名称和描述属于内容数据，不翻译
- 中文只影响界面文案，不影响模型输出、会话内容和你的文件
- 系统托盘右键菜单是主进程原生 Menu：Capy 的 Electron fuse 关掉了 `--inspect`，启动器启动前会把 `Capy.exe` 里对应的开关位翻回 1（改 1 个字节）；Capy 更新后 exe 会被还原，下次从启动器启动时会自动再翻
- 非页面渲染的原生菜单（比如输入框的右键菜单）跟随系统语言，无法翻译

## 免责声明

本项目是非官方社区汉化，与 Capy / Scrapybara, Inc. 没有任何关系。

- 不重打包、不替换 Capy 的安装文件、不绕过任何授权与计费；为了托盘菜单翻译会翻转 `Capy.exe` 的 1 个 Electron fuse 字节
- `dict.json` 中的英文原文来自软件界面本身，仅用于界面本地化；Capy 软件及其文案版权归 Scrapybara, Inc. 所有
- 仅供个人学习与本地化便利使用，因使用本工具产生的任何问题由使用者自行承担
- 如果版权方提出异议，本项目会立即停止分发

## License

MIT（仅适用于本项目代码），详见 [LICENSE](LICENSE)；界面文案版权说明见 [THIRD-PARTY-NOTICE.md](THIRD-PARTY-NOTICE.md)。

## 贡献

欢迎补词条，见 [CONTRIBUTING.md](CONTRIBUTING.md)。
