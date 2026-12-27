# capy-zh

**Unofficial Chinese (Simplified) UI localization for the [Capy](https://capy.ai) desktop app on Windows.**

It does **not** modify, repack, or replace any file inside the Capy installation. A small PowerShell injector attaches to the running app over the Chrome DevTools Protocol and translates the UI at runtime, using a curated dictionary of 1253 entries.

- Covers settings, projects, threads, context menus, dialogs, context panel
- Survives Capy updates in most cases — just relaunch from the shortcut
- No admin rights, no background service, no registry changes

## Requirements

- Windows 10 / 11
- Capy desktop app installed (default: `%LOCALAPPDATA%\Programs\Capy`)
- Windows PowerShell 5.1+ (built in)

## Install

```powershell
git clone <this repo>
cd capy-zh
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

Then launch **Capy 汉化版** from the desktop.

## How it works

1. Launch Capy with `--remote-debugging-port=9333`
2. `src/injector.ps1` connects over CDP
3. `src/inject.js` (with `src/dict.json` inlined) is evaluated in the page:
   - exact-string dictionary → regex templates → word-level fallback
   - `MutationObserver` plus a 4-second full rescan
   - translates text nodes and `title` / `aria-label` / `placeholder` / `alt`
   - skips monospace regions, so code and identifiers are never touched

## Disclaimer

Unofficial community project, not affiliated with Capy or Scrapybara, Inc. It does not modify, repack, or bypass anything in the original software. UI strings belong to their respective owners. For personal localization use only.

Licensed under MIT (project code only) — see [LICENSE](LICENSE).
