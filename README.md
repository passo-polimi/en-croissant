<br />
<div align="center">
  <a href="https://github.com/passo-polimi/en-croissant">
    <img width="110" height="110" src="./src-tauri/icons/icon.png" alt="En Croissant Logo" />
  </a>

  <h1 align="center">En Croissant — Android Edition</h1>

  <p align="center">
    Android ARM64 port &amp; mobile-first redesign of <strong>En Croissant</strong>, the open-source chess toolkit.<br />
    Offline Stockfish 17 analysis, human-like Maia Chess bots, Coach Mode, and multi-million-game DuckDB databases — right on your phone.
  </p>

  <p align="center">
    <img src="https://img.shields.io/badge/Android-ARM64--v8a-3DDC84?style=flat-square&logo=android&logoColor=white" alt="Android ARM64" />
    <img src="https://img.shields.io/badge/Tauri-v2-24C8DB?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
    <img src="https://img.shields.io/badge/React-TypeScript-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React TypeScript" />
    <img src="https://img.shields.io/badge/Rust-Backend-DEA584?style=flat-square&logo=rust&logoColor=black" alt="Rust" />
    <img src="https://img.shields.io/badge/Engines-Stockfish%2017%20%2B%20Maia-81B64C?style=flat-square" alt="Stockfish 17 + Maia" />
    <img src="https://img.shields.io/badge/License-GPL--3.0-blue?style=flat-square" alt="GPL-3.0 License" />
  </p>

  <p align="center">
    <a href="#-key-features">Features</a>
    ·
    <a href="#-architecture--android-port">Architecture</a>
    ·
    <a href="#-building-the-apk-from-source">Build APK</a>
    ·
    <a href="#-branch-structure">Branches</a>
    ·
    <a href="#-credits--license">Credits &amp; License</a>
  </p>
</div>

---

> [!NOTE]
> This fork is based on the awesome original [**En Croissant**](https://github.com/franciscoBSalgueiro/en-croissant) project by Francisco Salgueiro.  
> The **`master`** branch stays aligned with the untouched upstream Desktop version; this branch (**`restyling`**) is dedicated exclusively to the **Android port (APK)** and its mobile UI.

---

## ✨ Key Features

### 📱 Unified Mobile UI & Enhanced Dark Theme
- **Consistent Analysis-style layout:** every board view (`Analysis`, `Play`, `Coach`, `Puzzles`) shares the same compact icon tab bar with an inline `☰` drawer menu — no duplicate bars or overlapping buttons.
- **Portrait & immersive Landscape:** supports both orientations with native system-bar inset handling (`WindowInsetsCompat`) and optional fullscreen mode in landscape.
- **Native Android navigation:** the hardware/gesture Back button closes open modals/drawers, detail views, sub-pages, and active board tabs in order (returning cleanly to Home), exiting the app only from the Home screen.
- **Customizable Home screen:** toggle individual sections in *Settings → Home* (`Play`, `Analysis`, `Repertoire`, `Import`, `Coach`, `Puzzles`, `Recent Files`).
- **Enhanced dark palette:** high-contrast Chess.com-inspired dark styling, smooth piece animations, and consistent semantic colors.

### 🧠 Pre-bundled Offline Engines (ARM64)
Zero manual setup required — native ARM64 binaries are bundled inside the APK and extracted automatically in the background.

| Engine | Role | Details |
|---|---|---|
| **Stockfish 17** | Analysis, Eval Bar, Game Reports & Opponent | Native `libstockfish.so` (`arm64-v8a`), ready out of the box |
| **Maia Chess 1100 / 1500 / 1900** | Human-like Bots & Coach Mode | `liblc0.so` + `maia-*.pb.gz` neural networks (1 node/move for realistic play) |
| **Cloud Engines** | Optional remote evaluation | Supports ChessDB and Lichess Cloud Eval |

### 🎓 Coach Mode
- Play against Elo-calibrated bots (400 – 2400) with distinct personalities, plus custom `.json` coach pack import from Settings.
- **Configurable assistance** (*Challenge*, *Friendly*, *Assisted*) featuring real-time commentary, *Blunder Guard*, progressive hints, threat analysis (*What's the threat?*), and a post-game summary linked directly to full game analysis.

### 📊 Analysis, Databases, Puzzles & Tools
- **Analysis & Reports:** multi-PV engine lines, CP / WDL evaluation graph, White & Black accuracy percentages and ACPL, move classifications, and full-width interactive move notation.
- **Offline DuckDB Databases:** browse and search multi-million-game databases (e.g., *Lumbra's GigaBase*) powered by native Rust chess UDFs (`aix_udf`) compiled for Android with Android 15 ARM64 Scudo support.
- **Storage Access Framework (`content://`):** modern Android file import/export for PGNs and archives via `tauri-plugin-android-fs`.
- **Tactics & Vision:** filterable puzzle databases by rating and theme, **Lichess** and **Chess.com** account sync, PGN/FEN/URL import, and board-position recognition from images (`ChessQ Lite`).

---

## 🛠 Architecture & Android Port

| Layer | Stack |
|---|---|
| **Frontend** | React 19, TypeScript, Mantine UI, Jotai, TanStack Router, Chessground, Chessops, Vite |
| **Core Backend** | Rust (Tauri v2), Tokio, Shakmaty, DuckDB + Rust UDFs (`aix_udf`), Candle (`ChessQ Lite`), Reqwest (`rustls-webpki-roots`) |
| **Native Android** | Kotlin (`MainActivity.kt` + `AndroidBridge`), Gradle, `tauri-plugin-android-fs`, release ProGuard keep rules |
| **Target ABI** | `arm64-v8a` (Android 7.0+ / API 24+, tested on Android 15) |

---

## 🚀 Building the APK from Source

### Prerequisites
- **Node.js** + **pnpm**
- **Rust** with the Android ARM64 target:
  ```bash
  rustup target add aarch64-linux-android
  ```
- **JDK 21** (`JAVA_HOME`)
- **Android SDK & NDK** (`ANDROID_HOME`, `NDK_HOME`, tested with NDK `28.x`)

### Quick Build (ARM64 Debug APK)

```bash
git clone -b restyling https://github.com/passo-polimi/en-croissant.git
cd en-croissant
pnpm install
```

On **Linux / macOS** (or **Windows with Developer Mode enabled**):
```bash
TAURI_ENV_PLATFORM=android pnpm tauri android build --debug --apk --target aarch64
```

On **Windows without symlink privileges** (PowerShell):
```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:NDK_HOME = "$env:LOCALAPPDATA\Android\Sdk\ndk\<NDK_VERSION>"
$env:TAURI_ENV_PLATFORM = "android"

# 1. Build frontend (embedded into libapp_lib.so) and ARM64 Rust library
pnpm tauri android build --debug --apk --target aarch64

# 2. Copy libapp_lib.so and assemble the APK with Gradle
Copy-Item "src-tauri\target\aarch64-linux-android\debug\libapp_lib.so" `
          "src-tauri\gen\android\app\src\main\jniLibs\arm64-v8a\libapp_lib.so" -Force
cd src-tauri\gen\android
.\gradlew.bat assembleArm64Debug -x rustBuildArm64Debug
```

The built APK will be located at:
```text
src-tauri/gen/android/app/build/outputs/apk/arm64/debug/app-arm64-debug.apk
```

Install it on a connected device via ADB:
```powershell
adb install -r src-tauri/gen/android/app/build/outputs/apk/arm64/debug/app-arm64-debug.apk
```

> [!TIP]
> For building native Android Stockfish binaries and 16 KB ELF alignment notes (Android 15+), see [`scripts/build-stockfish-android.sh`](./scripts/build-stockfish-android.sh) and [`docs/android/elf-alignment.md`](./docs/android/elf-alignment.md).

---

## 🌿 Branch Structure

| Branch | Purpose |
|---|---|
| `master` | Upstream En Croissant Desktop version (untouched) |
| `restyling` | Android ARM64 port, unified mobile UI, SAF/DuckDB/engine fixes |

---

## 🙏 Credits & License

- Original project: [**franciscoBSalgueiro/en-croissant**](https://github.com/franciscoBSalgueiro/en-croissant) — if you enjoy En Croissant, consider supporting its development at [encroissant.org/support](https://encroissant.org/support).
- Chess engines: [Stockfish](https://stockfishchess.org/), [Leela Chess Zero (Lc0)](https://lczero.org/), and [Maia Chess](https://maiachess.com/).
- Licensed under the [**GNU GPL-3.0**](./LICENSE). Some bundled chess piece sets are distributed under separate licenses.
