# capy-zh

**Unofficial Chinese (Simplified) UI localization for the [Capy](https://capy.ai) desktop app on Windows.**

It does **not** modify, repack, or replace any file inside the Capy installation. A small PowerShell injector attaches to the running app over the Chrome DevTools Protocol and translates the UI at runtime, using a curated dictionary of 4260 entries.

- 4260 dictionary entries covering settings, projects, threads, context menus, dialogs, the context panel, and the usage panel
- One-command install; after that, launch from the desktop or Start menu Capy shortcut as usual
- After a Capy update, relaunching from the shortcut usually restores localization — no reinstall needed

## Requirements

- Windows 10 / 11
- Capy desktop app installed (default: `%LOCALAPPDATA%\Programs\Capy`)
- Windows PowerShell 5.1+ (built in, nothing else to install)
- No admin rights

## Install

1. Download this repository (`Code` → `Download ZIP`, or `git clone https://github.com/peterzhz/capy-zh.git`) and extract it anywhere. **Avoid spaces in the path.**
2. Open PowerShell in that directory:
   - Windows 11: type `powershell` in the File Explorer address bar and press Enter, or open Windows Terminal and `cd` into the directory
   - Windows 10: Shift+right-click in the directory → `Open PowerShell window here`
3. Run:

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

4. A **Capy 汉化版** shortcut appears on the desktop, and the **Capy** and **Capy 汉化版** shortcuts in the Start menu are rewired to the localized launcher (the original is kept as **Capy 原版**). Launch from them from then on.

> The installer only creates desktop and Start menu shortcuts. It does not touch the registry or system settings and installs no service.

## Usage

- Double-click the **Capy 汉化版** shortcut → starts Capy with the injector attached
- An already running Capy is closed and reopened once (it must start with the debugging port; the flag is ignored when an instance is already running — an Electron limitation)
- The injector exits automatically when Capy closes

Manual start (without the shortcut):

```powershell
powershell -ExecutionPolicy Bypass -File .\src\start-capy-zh.ps1
```

## How it works

1. Starts Capy with `--remote-debugging-port=9333`
2. `src/injector.ps1` connects to the page over the Chrome DevTools Protocol
3. Inlines `src/dict.json` into `src/inject.js` and evaluates it in the page:
   - exact-string dictionary → regex templates (dates, durations, `3 added lines`, etc.) → word-level fallback
   - `MutationObserver` watches for new nodes; when the page is visible and has at most 15000 nodes, a full rescan runs every 5 seconds as a fallback (long threads rely on incremental updates only)
   - also translates `title` / `aria-label` / `placeholder` / `alt`
   - monospace regions (code, variable names, commands) are **never** translated
   - remembers each node's original English text so updated dictionaries can retranslate old nodes
4. The injector checks `dict.json` / `inject.js` timestamps every 2 seconds: as soon as a file is saved, it re-injects the new dictionary with a fresh version tag — the old instance is torn down and existing nodes are retranslated with the new dictionary (hot reload)

Because it only touches the live page, Capy's code signing, auto-update, and installation directory are unaffected.

## File layout

```
install.ps1              create desktop and Start menu shortcuts
src/start-capy-zh.ps1    launcher: start Capy + injector
src/injector.ps1         injector: CDP connection, injection, keep-alive
src/inject.js            injection template (__DICT__ / __VERSION__ placeholders)
src/dict.json            dictionary, English source → Chinese
tools/check-dict.js      dictionary and script-reference self-check
.github/workflows/check.yml  runs the self-check on push and PR
```

## Dictionary self-check

```bash
node tools/check-dict.js
```

PowerShell reads the dictionary, and **PowerShell's JSON parser is case-insensitive** — having both `Tokens` and `tokens` breaks the whole dictionary and the injector exits. Running the self-check before committing catches this.

The check verifies JSON validity, exact duplicate keys and case-insensitive duplicate keys, empty values, leading/trailing whitespace in keys, the `__DICT__` / `__VERSION__` placeholders, startup re-injection guard, and hot-reload support in `inject.js`, whether every file referenced by `src/*.ps1` exists in `src/`, whether `*.ps1` files start with a UTF-8 BOM, and whether the log path in both READMEs matches the injector. Any failure exits non-zero. On every push and pull request, `.github/workflows/check.yml` runs it automatically.

## Troubleshooting

**The UI is still in English.**
Check `src/capy-zh.log` first; it should contain `载入词典 N 条` and `注入成功`. If it says "Capy 已退出", Capy was started some other way — launch it again from the desktop or Start menu Capy shortcut. The log lives inside the repository directory, is appended on each run, and never rotates; delete it whenever you like.

**Some text is untranslated.**
Open an issue with a screenshot, the English source text, and the screen where it appears. Matching is exact on the English source, so newly added strings are often not in the dictionary yet.

**How do dictionary edits take effect?**
Just edit `src/dict.json` (or the templates/word table in `src/inject.js`) and save: the injector checks both files' timestamps every 2 seconds, reloads them on change, and pushes the new dictionary to every open window. Text already on screen is retranslated with the new dictionary, with no restart of Capy or the injector. The log shows `载入词典`, `检测到词典/脚本变更，热更新` and `热更新成功`; if the saved JSON is broken, it logs `热更新读取失败` and keeps using the previous dictionary until the file is valid again.

**Localization stopped after a Capy update.**
Relaunch from the desktop or Start menu Capy shortcut. Most entries match by source text and are unaffected by version updates.

**Why aren't code, branch names, or paths translated?**
Those are identifiers or data; translating them makes it hard to match repositories and files. Mistranslated variable names (e.g. `attempt` → "尝试") even mislead reading, so monospace regions are skipped as a whole.

**Port 9333 is already in use.**
Both `src/start-capy-zh.ps1` and `src/injector.ps1` accept `-Port`; the launcher forwards the port to the injector. The desktop shortcut uses 9333 by default. To change it, right-click the shortcut → Properties and append `-Port 9334` to the end of `Target`, or run manually:

```powershell
powershell -ExecutionPolicy Bypass -File .\src\start-capy-zh.ps1 -Port 9334
```

**Antivirus flags the scripts.**
They do three things only: start a process, connect to the local WebSocket on port 9333, and evaluate JS in the Capy page. Nothing is downloaded and no system settings are changed. You can read all of it — plain text PowerShell.

## Known limitations

- Only supports the Capy **desktop** app (Electron); the web version is better served by a browser extension
- New strings added in later Capy versions appear in English until the dictionary is updated
- Chinese only affects UI labels; model output, thread content, and your files are untouched
- The system tray icon's right-click menu is built by Capy's main process with Electron's native Menu: Capy's Electron fuse disables `--inspect`, so before launching the launcher flips that fuse bit back on (one byte in Capy.exe; Capy updates restore it and the launcher re-applies it on the next launch), then starts Capy with `--inspect` and the injector wraps `Menu.buildFromTemplate` over the main-process inspector, so those items are translated (New Thread, Needs you, Unread, View all threads…, Quit Capy, and so on). Right-click menus rendered in the page DOM are translated by page injection; native menus that are not rendered by the page (such as the system text-field menu) stay in the system language

## Disclaimer

Unofficial community localization, not affiliated with Capy / Scrapybara, Inc. in any way.

- Does not modify, repack, crack, or bypass any Capy file, license, or billing mechanism
- English source strings in `dict.json` come from the app's own UI and are used only for localization; Capy and its UI text remain the property of Scrapybara, Inc.
- For personal study and localization convenience only. Any issues arising from use are the user's own responsibility
- If the copyright holder objects, this project will stop distributing immediately

## License

MIT (project code only) — see [LICENSE](LICENSE); UI string copyright notice in [THIRD-PARTY-NOTICE.md](THIRD-PARTY-NOTICE.md).

## Contributing

Dictionary additions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).
