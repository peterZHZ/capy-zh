# 更新日志

## 未发布

新增：`install.ps1` 除了桌面「Capy 汉化版」，还会把开始菜单里的「Capy」快捷方式接到同一个汉化启动器（原版快捷方式备份为「Capy 原版」），并同步创建开始菜单的「Capy 汉化版」；习惯从开始菜单点 Capy 的话不用改习惯。

- 修：快捷方式原来直接指向 `conhost.exe`/`powershell.exe`，Windows 在「固定到开始」时会把快捷方式归到系统程序上（表现为固定出来的是原版 Capy）。安装脚本改为编译一个无窗口的 `capy-zh-launcher.exe` 作为快捷方式目标。
- 修：快捷方式没有自己的 AppUserModelID，固定到「开始」会被 Windows 认成原版 Capy 的应用身份（原版快捷方式带 `ai.capy.desktop`）。安装脚本给汉化版快捷方式写入独立 AUMID `CapyZh.Desktop`，并删掉开始菜单里重复的「Capy」快捷方式（原版备份为「Capy 原版」），开始菜单里只有「Capy 汉化版」。

代码审计修复。

- 补：地区限制停止提示（`… stopped: region unsupported` 模板与免费版仅限部分国家/地区的整句）。

- 补：组织角色/权限页文案（`Restrict Members`、`New projects from the app and imports`、`Everything a Member can do, and only Admins can`、`Built-in` 等 27 条）。

- 补：智能体配置/评审指令页文案（`How thorough Capy is…`、`Write the best practices Capy should follow…`、示例指令 3 条等 6 条）。

- 补：免费模型地区限制弹窗被拆成文本片段的两段英文（`The free `、`with ads isn't available in your region,`）。

- 统一术语：24 条把 Issue 译作「工单」的条目改为「问题」，与「新建问题」「问题状态」等保持一致。

- 补：用户菜单与年度回顾（`Finish setting up`、`Your 2026 in Capy` 模板）、侧栏提示、组织/项目设置、表单校验等 51 条文案（`Read-only`/`Read-write`、`Show built-in view`、`Signed out`、`Paste a link`、`Save anyway`、`Submit for approval` 等）。

- 补：新手引导「连接 Slack 或 Linear」步骤文案（`Skip this step`、`Start threads from Slack messages or Linear issues`、`Connect Slack or Linear`）。

- 补：会话因额度暂停提示模板（`（会话） is held for Capy credits`、`N crew threads are held …` 及各种暂停原因）。

- 修：颜色主题名被误翻（主题 `Absolutely`→「当然」、`Hub`→「中心」、`One`→「一个」），移除这 3 条词典，主题名保持原文。

- 补：已安装插件详情页文案（`On in every member's threads`、`Not checked`、`… from the marketplace, added …`、`by …, listed by Capy`、`Turn … off for everyone?` 等 10 条 + 模板）。

- 补：插件详情页模板（`Set up …`、`Switch on …`、`Installed in …`、`Needs …`、`Signs in to … after Install`、`Connects to …`、`N MCP server(s)`、`No sign in, runs on each thread's machine`、`First listing in Explore, at the pinned commit` 等）。

- 新增：托盘右键菜单汉化（主进程原生 Menu）：Capy 的 Electron fuse 关闭了 Node inspector，启动器启动前把 Capy.exe 的 EnableNodeCliInspectArguments fuse 翻回开启（只改 1 个字节；Capy 自动更新后 exe 会还原，下次从启动器启动时自动再翻），以 `--inspect` 启动，注入器连主进程把 `Menu.buildFromTemplate` 包一层翻译菜单项（`New Thread`、`Needs you`、`Unread`、`View all threads…`、`Stop computer use`、`Keeping awake · …`、`Quit Capy` 等）。
- 补：Captain 设置 → Slack 页与 Slack 指令、Captain 目标/限制/规则、Slack 快捷键说明等 38 条文案（`Mention Capy with captain=… in any channel or DM`、`Directives like captain= and model= you can write in Slack`、`Message … from Slack and follow its replies there` 模板等）。

- 补：服务器无法运行提示（`No machine can run this server now`）。

- 补：消息操作提示（`Read when the current response finishes`、`Sends when the current run finishes`）。

- 补：探索分类下拉（`Categories`、`Monitoring`、`Deployment`、`Database`、`Design`、`Payments`、`Productivity`）。

- 补：已安装插件详情、插件更新、MCP 服务器配置页与 Captain 列表文案（`No update is waiting for review`、`Roll back`、`Loading plugins and MCP servers`、`Server updated`、`Your connection`、`Test changes` 等 71 条）。

- 补：托盘退出确认对话框文案（`Quit Capy?`、`Threads can’t use this PC’s folders until you reopen Capy`、`Don’t ask when no threads are running`、`Quit anyway` 等 11 条 + 模板）。

- 补：插件详情/添加页与探索详情文案（`Marketplace, listed by Capy`、`Made by`、`The MCP servers this plugin runs`、`Runs in the cloud`、`On for every member, admins manage it`、`Leave blank to keep current`、`Send report` 等 68 条），以及插件运行方式与密钥说明模板。

- 补：探索页文案（`Search Explore`、`Search plugins`、`Recommended for your stack`、`Recently added`、`Loading Explore` 等 19 条）及 `Matches … in your projects` 模板。

- 补：密钥粘贴对话框文案（`N secrets in this paste`、`Encrypt the values for this thread…`、`Paste as is`、`Store for this thread`、`Storing`、`Variable name`、`Check before pasting` 等 16 条 + 模板）。

- 补：反馈确认卡片文案（`Send this feedback to the Capy team?`、`Includes your name and a link to this thread`、`Feedback`）。

- 补：环境变量请求卡片文案（`Paste value`、`Save to project`、`Save all`、`Values go to the machines, never the chat`、`Needs you, the run waits on this`、`Retry loading instructions` 等）及 `Add VAR` / `Value of VAR` 模板。

- 修：启动器把 `::1:9333` 上监听的浏览器（msedge）误判为端口被占，导致每次重开 Capy 都弹出「端口 9333 已被其他程序占用」；现在只检查 IPv4 监听，且 `Test-Cdp` 已就绪时直接跳过端口检查；属主查不到时按残留监听处理，不再拦截。
- 修：被杀进程留下的残留 IPv4 监听（`127.0.0.1:9333` 属主已不存在）会让 Capy 无法绑定调试端口、汉化不生效；启动器检测到这种监听时自动改用下一个空闲端口（9334 起）。

- 修：逐词兜底会翻译带连字符的名字/路径（如 `my-project` 被译成「我的-项目」），现在这类标识保持原文。
- 修：模板拼出的中文之间残留空格（如「关闭 设置」），统一折叠。
- 修：带时区的操作记录模板丢掉了时区，并补上 `Jan 5, 2026` 这种日期格式。
- 修：`Send-Cdp` 超时后残留未完成的 `ReceiveAsync`，下一次请求会报错重连；改为把接收任务保存在连接状态里继续等待。
- 修：词典写坏时每 2 秒重复记录「热更新读取失败」，现在同一内容戳只记一次；启动等待期的「已注入，等待就绪」也只记一次。
- 修：启动器只在类型不存在时注册 `CapyZhWin`，检测已有注入器时同时识别 `pwsh`。
- 优化：等宽字体判断按元素缓存，减少每次扫描的 `getComputedStyle` 次数。
- 自检：新增注入引擎回归检查（模板可编译、词典每条都能命中、关键模板样例）。
- 补：登录失败弹窗与主进程提示（`Could not reach the sign-in service…`、`The passkey request was cancelled`、`Your session on this computer ended…`、`Relaunch Capy` 等 27 条）及「The sign-in service answered N…」模板。

补齐活动摘要、状态提示、操作菜单与错误提示文案，词典 2236 → 3909 条。

- 补：活动摘要模板（`Exploring 2 files`、`Ran 2 searches and 1 check`、`Read 2 files, running 1 search and 2 checks`、`Creating and starting 2 subagents` 等），以及 `Thought`、`Writing`、`Running a script`、`Running tests`、`Searching the web` 等活动状态文案。
- 补：状态与操作提示（`Machine asleep`、`File not found`、`Preview unavailable`、`Add plugin`、`Sign in with GitHub`、`Copy to Drive`、`No matches` 等）。
- 补：设置、插件、集成、问题、自动化、云盘、身份验证等页面的菜单项与按钮文案（如 `Base branch`、`Auto-merge`、`Back to Explore`、`Add to Home Screen`、`Sign in with single sign-on`、`OAuth client secret`、`Machine not responding`、`Preview not found or expired` 等），以及全部 `Could not …` / `Couldn't …` 操作失败提示。
- 补：忽略请求（`Reopen a dismissed ask`、`N dismissed`、`The ask was not dismissed` 等）与设置、集成、云盘、通知、身份验证等页面剩余的低频文案（`AI triage`、`Base branch`、`Connection mode`、`Custom webhook triage`、`Import open issues from a Linear team into a project`、`Identity Provider Single Sign-On URL` 等）。

新增词典热更新：保存词典或注入模板后自动生效，无需重启 Capy。

- 新增：注入器每 2 秒检查 `dict.json` / `inject.js` 的时间戳，发现变化后重新载入词典并生成新版本号（内容戳）；版本号写入 `inject.js` 的 `__VERSION__` 占位符。
- 新增：`inject.js` 每次安装带版本号与代号（`__capyZhVersion` / `__capyZhGen`）：同版本重复注入直接跳过；版本变化时先调用 `__capyZhTeardown` 拆掉旧实例的观察器、定时器与排队任务，再按新词典重译页面上已有的节点（含属性与标题），新词典删除的条目会还原英文。
- 新增：保存出坏 JSON 时注入器只记录 `热更新读取失败` 并继续使用旧词典，文件修好后自动恢复热更新；注入器不再因单次读取失败退出。
- 新增：`tools/check-dict.js` 校验 `__VERSION__` 占位符、热重载守卫与注入器的文件变更检测。
- 文档：中英文 README 补充热更新说明与常见问题。

修复运行时审计的 P0/P1 问题。

- 修：注入器读取的文件名改为 `dict.json`、`inject.js`、`capy-zh.log`，与仓库实际文件及 README 一致；缺少文件时会写日志并退出。
- 修：启动器给注入器脚本路径加引号，仓库路径含空格也能正常启动。
- 修：逐词兜底不再翻译含否定词的句子（保留英文）；新增 `Can not / Cannot / Can't / Couldn't` 整句模板，避免「可以不…」这类否定反转。
- 修：动态变化的 `title` / `aria-label` / `placeholder` / `alt` 会按新原文重新翻译；应用写入的真实中文不再被旧译文回滚。
- 修：注入失败时清掉 `__capyZhBoot` 占位并允许重试，只有成功启动后才置 `__capyZh`。
- 修：`Settle`、`Settle thread`、`Settle or un-settle` 统一译作「归档」「归档会话」「归档 / 取消归档」，与 `Archive` 一致。
- 修：逐词兜底不再输出半英半中或语序错误的译文，补齐 `Turn on / Turn off / Unable to / Read only` 等模板与词条；`WORD` 的 `link / release / turn / memory / everyone / total` 高风险译法已修正，重复键已合并。
- 修：日期模板校验月份，不再输出 `undefined`；日期时间改为「上午 / 下午」格式；模板捕获组统一翻译，`Share link`、`Invite link` 等已有整句词条。
- 修：长页面扫描改为可续扫队列，5 秒兜底始终刷新标题与属性，并监听 `title` / `aria-label` / `placeholder` / `alt` 属性变化；`doAttrs` 尊重跳过规则，原文记忆改用 `WeakMap`。
- 修：注入器 `Send-Cdp` 复用同一次 `ReceiveAsync` 并检查发送结果；连接与注入失败分开计数、记录异常详情和日志轮转；支持多窗口页面；启动器检查端口占用进程、关闭 Capy 前询问并优先正常退出、按脚本路径与端口识别已有注入器。
- 词典 1337 → 1399 条：统一 Token/令牌、抵扣金、零数据留存、自动充值、置顶、Capy 云盘等术语；修正 `Created project / Created organization` 等误译；补 `Saving / Discard changes / Save changes / Unsaved changes / Copied to clipboard / Failed to load / Delete forever` 等高频词条；移除硬编码个人账号 `peterZHZ` 的键并改用模板。
- 补：配对设备弹窗与「设置 → 设备」整页漏翻文案，词典 1399 → 1512 条（`Approve a machine asking to join Capy`、`Pairing code`、`Pairing help`、`Agent access`、`Worktree folder`、`Default folder`、`Danger` 等），并新增「This {设备} … / What this {PC} shares / Where Capy creates a worktree…」等模板。
- 补：桌面应用「在登录」页托盘选项与设置各页覆盖补漏，词典 1512 → 1790 条（`Open a window, or start hidden in the system tray`、`Stay in system tray`、`Stay in menu bar` 以及账单、用量、模型、集成、快捷键等页剩余文案），另补编辑器描述模板。
- 补：设备权限弹窗与等待/重连状态文案，词典 1790 → 1833 条（`Capy wants to use {设备}`、`Capy retries this once you allow`、`Covers crew threads that start later too`、`All your threads on {设备}` 等），并新增 `{名字} and its crew, then asks again`、`Waiting on {设备} to reconnect` 等模板。
- 补：设备详情页字段与状态文案，词典 1833 → 1851 条（`Paired`、`Keep awake while agents are running`、`Type`、`Chip`、`Queued since {时间}`、`Message {名字}`、`Waiting on installing … via winget` 等），并补齐同页 `What this PC shares`、`Where this PC clones…`、`Where Capy creates a worktree…`、`Stops this PC…` 的整句词条。
- 补：菜单与确认框/提示文案专项，词典 1859 → 2011 条（`Cancel keep awake`、`Confirm overwrite`、`Discard unsaved changes?`、`Restore this version`、`Disconnect workspace app?`、`Keep new work off Capy's cloud?`、`Remove trigger`、`Delete instruction?` 等），并新增 `Delete {名称}`、`Close {名称}`、`Connect {名称} to continue`、`Archive {N} threads` 等动态模板。
- 补：剩余人工可读界面文案（弹窗/确认/错误提示短句），词典 2015 → 2231 条（`Account deleted`、`Failed, retrying`、`Something went wrong, try again`、`The command was cancelled because you switched threads`、`Sync failed, retrying`、`Only the original owner can undo` 等 216 条）。

## 0.1.4 — 2026-12-28

修一个会翻错意思的提示，并补云端相关词条。

- 修：`Can not move to the cloud` 曾被逐词拼成「可以不移动到云端」，否定被翻反。现在固定为「无法移动到云端」（补 `Can not / Can't / Cannot / Couldn't move to the cloud` 四条与模板规则）。
- 补：`Not enough credits for a cloud machine` → 云机器额度不足、`Not enough credits` → 额度不足、`Not enough credits for a cloud device` → 云设备额度不足。
- 词典 1295 → 1302 条。

## 0.1.3 — 2026-12-28

补完 Captain 设置面板（指令 / 共享 / 目标 / 限制 / 自动化 / 环境六页）。

- 词典 1256 → 1295 条：`Goals`、`Alias`、`Budget`、`Spent`、`Refills`、`Accounts`、`Active goals`、`No instructions yet`、`Write it yourself`、`Where it runs`、`Connected accounts`、`Open its working folder on this Mac` 等 39 条。
- 新增模板规则，把项目名自动带进句子：`What {项目} and its crew follow, and what it keeps for itself`、`Goals {项目} is working toward…`、`Ask {项目} for a goal…`、`What {项目} and the crew can spend and run…`、`Stops {项目} and the crew when reached`、`{项目} and the crew can use any model…`、`Scheduled and triggered runs that report to {项目}`、`Where {项目} and its crew work…`、`Tell {项目} a rule in the chat and it writes it here`。
- 翻译 Radix 拖动提示（`To pick up a draggable item…`）与 `Loading conversation`。

## 0.1.2 — 2026-12-27

修复一个会把应用拖死的注入循环，建议所有 v0.1.1 用户升级。

- 修复：v0.1.1 引入“等界面渲染完成再翻译”后，注入器仍按 `window.__capyZh` 判断是否已注入；启动阶段该标志还没置位，于是每 2 秒重复注入一次，脚本和观察器不断堆积，界面一直停在 “Loading conversation”。现在脚本一进来就置 `__capyZhBoot` 占位，注入器也改为检查 `__capyZh || __capyZhBoot`，一次启动只注入一次。
- 词典 1253 → 1256 条：`crew thread(s)` → 队员会话，`Scroll to end` → 滚动到底部，另加模板规则 `N crew threads`。

## 0.1.1 — 2026-12-27

修复与增补。

- 修复：超长会话（百万级 token、数千条消息）在冷启动时会一直停在 “Loading conversation”。原因是注入层在应用 hydration 阶段就改写 DOM，且首次渲染时逐节点同步扫描，主线程被占满。现在改为等界面真正渲染完成（`readyState=complete` 且不再是加载占位文案）后再注入，并把变更处理改成批处理 + 单次扫描时间预算；长页面（节点数 > 15000）不再做 5 秒全量兜底扫描，交给 `MutationObserver` 增量处理。
- 词典 1240 → 1253 条：
  - 输入框占位符改版后的写法（`Ask anything, @ to mention, / for commands` 及其分段）
  - 用量面板：`Charged by Capy`、`Cost`、`Token types`、`Cached`、`Cache write`、`By cost`，模板规则 `Charged by …`、`N% cache hit`
  - 上下文面板：`Context`、`System prompt`、`Native tools`、`Codemode catalog`、`Conversation`、`Compact at`、`Applies to this thread only`、`Reset to default`、`Save as my default`、`Token/Tokens`，模板规则 `默认 400,000，最高 1,048,576 个令牌`、`N tokens`、`N used (x%)`、`N / M tokens`
- 等宽字体判断按元素缓存，避免每次扫描重复 `getComputedStyle`。

## 0.1.0 — 2026-12-27

首个公开版本。

- 词典 1240 条，覆盖：
  - 设置页全部子页（常规、安全、通知、账单、快捷键、动态、设备）
  - 项目与配置、仓库访问、来源选择、文件夹选择、评审人、添加域名、自动续费、通行密钥等弹窗
  - 会话右键菜单、会话列表菜单、分享权限下拉、上下文面板
  - 日期、相对时间、时长、行数统计等模板规则
- 注入层特性：
  - 整句 → 模板 → 逐词三级匹配
  - `MutationObserver` + 兜底重扫（页面不大时）
  - `title` / `aria-label` / `placeholder` / `alt` 翻译
  - 等宽字体区域整体跳过，避免翻译代码和变量名
  - 原文记忆，词典更新后可重译旧节点
- 工具：`install.ps1` 建桌面快捷方式；`tools/check-dict.js` 词典自检
