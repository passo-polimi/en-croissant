<br />
<div align="center">
  <a href="https://github.com/passo-polimi/en-croissant">
    <img width="110" height="110" src="./src-tauri/icons/icon.png" alt="En Croissant Logo" />
  </a>

  <h1 align="center">En Croissant — Android Edition</h1>

  <p align="center">
    Porting Android ARM64 &amp; restyling mobile-first di <strong>En Croissant</strong>, il toolkit scacchistico open-source.<br />
    Analisi offline con Stockfish 17, bot umani Maia Chess, Modalità Coach e database DuckDB da milioni di partite — direttamente sullo smartphone.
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
    <a href="#-funzionalita-principali">Funzionalità</a>
    ·
    <a href="#-architettura--porting-android">Architettura</a>
    ·
    <a href="#-compilazione-apk-da-sorgente">Compilazione APK</a>
    ·
    <a href="#-struttura-dei-branch">Branch</a>
    ·
    <a href="#-crediti--licenza">Crediti &amp; Licenza</a>
  </p>
</div>

---

> [!NOTE]
> Questo fork è basato sull'eccellente progetto originale [**En Croissant**](https://github.com/franciscoBSalgueiro/en-croissant) di Francisco Salgueiro.  
> Il branch **`master`** rimane allineato alla versione Desktop originale; questo branch (**`restyling`**) è dedicato esclusivamente al **porting Android (APK)** e alla sua interfaccia mobile.

---

## ✨ Funzionalità Principali

### 📱 Interfaccia Mobile Omogenea & Tema Enhanced
- **Design unificato stile Analisi:** tutte le modalità scacchiera (`Analysis`, `Play`, `Coach`, `Puzzles`) condividono la stessa barra compatta a icone + menu drawer `☰` inline, senza barre duplicate né pulsanti sovrapposti.
- **Portrait & Landscape immersivo:** supporto a entrambi gli orientamenti con gestione nativa degli inset di sistema (`WindowInsetsCompat`) e modalità full-screen opzionale in landscape.
- **Navigazione Android nativa:** il tasto Indietro chiude nell'ordine modali/drawer aperti, viste dettaglio, pagine secondarie e schede attive (riportando alla Home in un solo gesto), uscendo dall'app solo dalla schermata iniziale.
- **Home personalizzabile:** toggle dedicati in *Impostazioni → Home* per scegliere quali sezioni mostrare all'avvio (`Play`, `Analysis`, `Repertoire`, `Import`, `Coach`, `Puzzles`, `Recent Files`).
- **Tema scuro Enhanced:** palette moderna ad alto contrasto ispirata a Chess.com, animazioni fluide dei pezzi e colori semantici coerenti.

### 🧠 Motori Offline Pre-integrati (ARM64)
Nessuna configurazione manuale richiesta: i binari nativi sono già inclusi nell'APK ed estratti in background.

| Motore | Ruolo | Dettagli |
|---|---|---|
| **Stockfish 17** | Analisi, Eval Bar, Report & Avversario | Binario nativo `libstockfish.so` (`arm64-v8a`), pronto all'avvio |
| **Maia Chess 1100 / 1500 / 1900** | Bot stile umano & Modalità Coach | `liblc0.so` + reti neurali `maia-*.pb.gz` (1 nodo per mossa, gioco realistico) |
| **Motori Cloud** | Valutazione remota opzionale | Supporto a ChessDB e Lichess Cloud Eval |

### 🎓 Modalità Coach
- Sfida bot calibrati per fascia Elo (400 – 2400) e personalità distinte (con possibilità di importare pacchetti coach `.json` personalizzati dalle Impostazioni).
- **Assistenza configurabile** (*Sfida*, *Amichevole*, *Assistita*) con commenti in tempo reale, *Blunder Guard*, indizi progressivi, analisi delle minacce (*Cosa minaccia?*) e riepilogo di fine partita collegato direttamente all'analisi completa.

### 📊 Analisi, Database, Puzzle & Strumenti
- **Analisi & Report:** valutazione multi-linea, grafico CP / WDL, percentuali di accuratezza e ACPL per Bianco e Nero, classificazione delle mosse e notazione interattiva full-width.
- **Database DuckDB offline:** apertura e ricerca in database da milioni di partite (es. *Lumbra's GigaBase*) grazie alle UDF scacchistiche Rust (`aix_udf`) compilate nativamente per Android e al supporto Scudo ARM64 (Android 15).
- **Storage Access Framework (`content://`):** importazione ed esportazione PGN/archivi compatibile con il filesystem Android moderno tramite `tauri-plugin-android-fs`.
- **Allenamento Tattico & Vision:** database di puzzle filtrabili per rating e tema, gestione account **Lichess** e **Chess.com**, importazione da PGN/FEN/URL e riconoscimento posizione da immagine (`ChessQ Lite`).

---

## 🛠 Architettura & Porting Android

| Layer | Tecnologie |
|---|---|
| **Frontend** | React 19, TypeScript, Mantine UI, Jotai, TanStack Router, Chessground, Chessops, Vite |
| **Core Backend** | Rust (Tauri v2), Tokio, Shakmaty, DuckDB + UDF Rust (`aix_udf`), Candle (`ChessQ Lite`), Reqwest (`rustls-webpki-roots`) |
| **Native Android** | Kotlin (`MainActivity.kt` + `AndroidBridge`), Gradle, `tauri-plugin-android-fs`, ProGuard keep rules per release |
| **Target ABI** | `arm64-v8a` (Android 7.0+ / API 24+, testato su Android 15) |

---

## 🚀 Compilazione APK da Sorgente

### Prerequisiti
- **Node.js** + **pnpm**
- **Rust** con target Android:
  ```bash
  rustup target add aarch64-linux-android
  ```
- **JDK 21** (`JAVA_HOME`)
- **Android SDK & NDK** (`ANDROID_HOME`, `NDK_HOME`, testato con NDK `28.x`)

### Build rapida (ARM64 Debug APK)

```bash
git clone -b restyling https://github.com/passo-polimi/en-croissant.git
cd en-croissant
pnpm install
```

Su **Linux / macOS** (o **Windows con Developer Mode attivo**):
```bash
TAURI_ENV_PLATFORM=android pnpm tauri android build --debug --apk --target aarch64
```

Su **Windows senza permessi di symlink** (PowerShell):
```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:NDK_HOME = "$env:LOCALAPPDATA\Android\Sdk\ndk\<VERSIONE_NDK>"
$env:TAURI_ENV_PLATFORM = "android"

# 1. Compila frontend (incorporato in libapp_lib.so) e libreria Rust ARM64
pnpm tauri android build --debug --apk --target aarch64

# 2. Copia libapp_lib.so e assembla l'APK con Gradle
Copy-Item "src-tauri\target\aarch64-linux-android\debug\libapp_lib.so" `
          "src-tauri\gen\android\app\src\main\jniLibs\arm64-v8a\libapp_lib.so" -Force
cd src-tauri\gen\android
.\gradlew.bat assembleArm64Debug -x rustBuildArm64Debug
```

L'APK generato si trova in:
```text
src-tauri/gen/android/app/build/outputs/apk/arm64/debug/app-arm64-debug.apk
```

Per installarlo su un dispositivo collegato via ADB:
```powershell
adb install -r src-tauri/gen/android/app/build/outputs/apk/arm64/debug/app-arm64-debug.apk
```

> [!TIP]
> Per i binari nativi Android di Stockfish e dettagli sull'allineamento ELF 16 KB (Android 15+), consulta [`scripts/build-stockfish-android.sh`](./scripts/build-stockfish-android.sh) e [`docs/android/elf-alignment.md`](./docs/android/elf-alignment.md).

---

## 🌿 Struttura dei Branch

| Branch | Scopo |
|---|---|
| `master` | Versione Desktop originale di En Croissant (non modificata) |
| `restyling` | Porting Android ARM64, UI mobile unificata, fix SAF/DuckDB/motori |

---

## 🙏 Crediti & Licenza

- Progetto originale: [**franciscoBSalgueiro/en-croissant**](https://github.com/franciscoBSalgueiro/en-croissant) — se apprezzi En Croissant, considera di supportarne lo sviluppo su [encroissant.org/support](https://encroissant.org/support).
- Motori scacchistici: [Stockfish](https://stockfishchess.org/), [Leela Chess Zero (Lc0)](https://lczero.org/) e [Maia Chess](https://maiachess.com/).
- Distribuito sotto licenza [**GNU GPL-3.0**](./LICENSE). Alcuni set di pezzi inclusi sono distribuiti con licenze separate.
