# Android Porting — Spike Report (Fase 0 / Gate G0)

> Data: 2026-11-27 | Branch: `android` (base commit `5e7161f9`) | Target iniziale: `aarch64-linux-android` (`arm64-v8a`)

---

## 1. Baseline Desktop (pre-porting)

Tutte le verifiche desktop sono state eseguite sul codice base prima di qualunque modifica Android:

| Check | Comando | Esito | Dettaglio |
| :--- | :--- | :--- | :--- |
| TypeScript check | `pnpm exec tsc --noEmit` | **OK** | Exit 0, 0 errori |
| Frontend unit test | `pnpm test` (`vitest run`) | **OK** | `21` file di test passati, `158` test passati (`27.46s`) |
| Backend unit test | `cargo test --manifest-path src-tauri/Cargo.toml` | **OK** | `47` passati, `0` falliti, `0` ignorati (`107.50s`) |
| Desktop bundle | `pnpm tauri build --bundles nsis --no-sign` | **OK** | Verificato sul commit base `5e7161f9` |

---

## 2. Matrice Risultati Spike (`0.1` – `0.12`)

| ID | Area | Esito | Evidenza principale / Nota tecnica |
| :--- | :--- | :--- | :--- |
| **0.1** | Ambiente Android (SDK, NDK, Java, Rustup) | **OK con config env** | `rustc 1.99.1`, `cargo 1.99.1`, `tauri-cli 2.12.4`; target `aarch64-linux-android` installato; NDK `28.2.13676358` e `cmake 3.31.6` installati in SDK (`android-34`/`android-35` presenti). Richiede export env per shell (`ANDROID_HOME`, `NDK_HOME`, `JAVA_HOME=jdk-21`, `CC/CXX/AR/LINKER` API 24). `adb devices -l` = nessun device fisico connesso ora. |
| **0.2** | Cross-compile crate Rust su Android | **OK con gating `#[cfg(desktop)]`** | Compilati `564` `.rlib` + `.a` su `aarch64-linux-android` (`tauri 2.12.4`, `duckdb`, `rusqlite`, `aws-lc-sys 0.47.0`, `ring 0.17.14`, `zstd-sys`, `bzip2`, `sysinfo 0.29.11`, `vampirc-uci`, `pgn-reader`, `shakmaty`, `polyglot-book-rs`, `oauth2`, `axum`, `image`, `zip`, `tar`, e tutti i plugin mobile `fs`, `dialog`, `http`, `os`, `opener`, `deep-link`, `process`, `log`). **`tauri-plugin-single-instance`** (`lib.rs:16`) e **`tauri-plugin-window-state`** (`lib.rs:11`) usano `#![cfg(not(any(target_os = "android", target_os = "ios")))]`: vanno esclusi da `[dependencies]` mobile e protetti con `#[cfg(desktop)]` in `src-tauri/src/main.rs:220-242` insieme a `cli` e `updater`. |
| **0.3** | DuckDB bundled + `aixchess` (Gate G0) | **OK — Tier T2** | `libduckdb-sys 1.20000.0` (`rev 4acbea84`) + `duckdb 1.20000.0` (`bundled`, `r2d2`, `appender-arrow`) compilano per `aarch64-linux-android` (`libduckdb.a` 1515.09 MB debug, `libduckdb.rlib` 16.52 MB). `aixrs v0.2.0` + `aix-chess-compression v0.1.1` (da `franciscoBSalgueiro/aix` `3951342`) compilano `--release` in `1m 42s`. Il backend chiama solo 3 funzioni (`matches_fen`, `scoutfish_query`, `next_move_at_fen`) e `duckdb-rs` espone nativamente `register_scalar_function` / `register_scalar_function_set` (`vscalar/mod.rs:195,238`, `r2d2.rs:93`). |
| **0.4** | Stockfish ARM64 (`COMP=ndk ARCH=armv8`) | **OK con packaging `jniLibs`** | Compilato da sorgente in WSL con `clang++.exe --target=aarch64-linux-android29`: ELF64 AArch64 `DYN` (`PIE`), `NEEDED`: `[libm.so, libdl.so, libc.so]`, `133.32 MB` strippato con NNUE embedded. Disponibile anche release ufficiale `stockfish-android-arm64-universal` (`76.52 MB` tar.gz / `96.03 MB` ELF statico). Nota W^X Android API 29+: va impacchettato in `jniLibs/arm64-v8a/libstockfish.so` con `extractNativeLibs="true"`, non eseguito da `filesDir`. |
| **0.5** | Lc0 + Maia ARM64 | **OK** | Ispezionato `lc0-v0.32.1-android.apk`: `lib/arm64-v8a/liblc0.so` è ELF64 AArch64 `DYN` (`PIE`), `NEEDED`: solo `[libz.so, libm.so, libdl.so, libc.so]` (OpenBLAS + libc++ statici). Totale `20.43 MB` perché appende `791556.pb.gz` (`17.78 MB`); **puro binario ELF = `2.64 MB` (`2,772,168 B`)**. I pesi Maia pesano `1.25 MB` (`1100`), `1.20 MB` (`1500`), `1.20 MB` (`1900`). |
| **0.6** | Chessground touch, WebView, `nativeLibraryDir`, DnD | **OK con fix CSS + check su device mancante** | `syncBoardBounds.ts:11-24` e `usePendulumPhysics.ts:250-301` hanno già listener `touchstart/touchmove/touchend`. Mancano però `touch-action: none` su `cg-board` in `Chessboard.module.css`/`chessgroundBaseOverride.css`. `src/App.tsx:355` usa `<DndProvider backend={HTML5Backend}>` (solo per `react-mosaic-component` desktop; su mobile la vista a tab/bottom-sheet non userà Mosaic). Test on-device di latenza drag/spawn in `nativeLibraryDir`: **[NON DETERMINATO — nessun device ADB collegato]**. |
| **0.7** | Vision (`candle-core 0.11.1` + `gemm-f16`) | **OK con workaround `+fp16` (+ rischio `SIGILL` su ARMv8.0)** | Su baseline `aarch64-linux-android` fallisce `gemm-f16 v0.19.0` con 11 errori `instruction requires: fullfp16` (`gemm-common/src/simd.rs:1952..2036`) perché `candle-core` abilita `gemm/f16` di default. Con `RUSTFLAGS="-C target-feature=+fp16"`, `candle-core` e `candle-nn` compilano in `3m 51s`. `vision.rs:300` usa solo `DType::F32`; il modello `chessq-lite-v4.safetensors` pesa `60.22 MB`. Rischio: binari compilati con `+fp16` possono causare `SIGILL` su rari SoC pre-ARMv8.2 (pre-2018); valutare feature Cargo opzionale / download on-demand del modello. |
| **0.8** | Storage, SAF e import diretto `.duckdb` | **OK con plugin `tauri-plugin-android-fs`** | `tauri-plugin-android-fs 31.0.1` richiede `tauri ^2.12.0` e `tauri-plugin-fs ^2` (compatibile con `Cargo.lock`). Verificato in `AddDatabase.tsx` (import solo `.pgn`/`.pgn.zst`), `AddPuzzle.tsx` (solo download remoto) e `src-tauri/src/fs.rs:51-79` (`download_file` accumula in `Vec<u8>` in RAM -> va convertito in streaming su file per evitare OOM su telefoni). |
| **0.9** | Vite build target, `index.html`, guardie desktop | **OK con fix obbligatori** | `TAURI_ENV_PLATFORM=android pnpm exec vite build`: exit 0 (`1m 38s`), `dist` = `25.57 MB` (`index-*.js` single-chunk `5.04 MB` / `1.56 MB` gzip, `CSS` `415 KB`, `public/` `20.13 MB`). **Bug reali trovati**: (1) `index.html` senza `<meta name="viewport">`; (2) `vite.config.ts:48` usa `os.platform()` dell'host (`"win32"` da Windows!), facendo apparire `<TopBar />` e `setDecorations(false)` su Android (`__root.tsx:379,421,436`); (3) `vite.config.ts:37` sceglie `"safari13"` quando `TAURI_ENV_PLATFORM !== "windows"`; (4) `App.tsx:153-190` chiama `closeSplashscreen()`, `check()`, `getMatches()` senza check `!isMobile`. |
| **0.10** | `BaseDirectory::Resource` (suoni, Vision, aixchess) | **OK con adeguamento** | I soli caller sono: `main.rs:260` (`aixchess`, rimosso con T2), `main.rs:296` (`sound/` solo Linux), `vision.rs:16` (`vision/chessq-lite-v4.safetensors`), `sound.ts:84,127` (`resolveResource("sound/...")` con fallback `/sounds/modern-pack/`). `sound/` pesa `0.30 MB` (38 file): portandolo in `public/sound/` (o servito in appData) funziona ovunque senza API path native. |
| **0.11** | `sessionStorage` vs process kill Android | **Rischio confermato — migrazione necessaria** | Trovati 11 punti su `sessionStorage`: `atoms.ts:67,73,79,323,329` (`tabsAtom`, `activeTabAtom`, ecc.), `debouncedStorage.ts`, `tree.ts:592`, `database.ts:198`, `BoardsPage.tsx:34,128-129`, `ImportModal.tsx`, `tabs.ts:128`, `Puzzles.tsx:74`, `Accounts.tsx:84-95` (`lichess_player_alias`), `__root.tsx:338`. Su Android il kill in background cancella `sessionStorage`; servono adapter su `localStorage` + flush su `visibilitychange`. |
| **0.12** | Lichess OAuth PKCE redirect | **OK con verifica deep-link / alias** | `oauth.rs:47-130` usa loopback `127.0.0.1:0/callback` su server Axum locale e `Accounts.tsx:95` salva `lichess_player_alias` in `sessionStorage` prima del redirect. Se Android sospende/termina l'Activity mentre Chrome Custom Tab è aperto, loopback o `sessionStorage` falliscono: spostare `lichess_player_alias` in `localStorage` e predisporre fallback redirect custom scheme via `tauri-plugin-deep-link` (già compilabile su Android). |

---

## 3. Dettaglio tecnico degli esperimenti principali

### 3.1 Cross-compilazione crate Rust (`0.2` / `0.3` / `0.7`)
- **Fallimento `gemm-f16` (senza `+fp16`)**:
  - `cargo build --manifest-path src-tauri/Cargo.toml --target aarch64-linux-android`
  - Errore su `gemm-common-0.19.0\src\simd.rs:1952..2036`: 11 errori `error: instruction requires: fullfp16` su istruzioni inline NEON FP16 (`fmul/fadd/fma {0:v}.8h`).
  - Motivo: `candle-core 0.11.1` dipende da `gemm = { version = "0.19.0", features = ["wasm-simd128-enable"] }` senza `default-features = false`, attivando `gemm/f16` su target ARMv8 base.
  - Workaround verificato: `RUSTFLAGS="-C target-feature=+fp16" cargo build ... -p candle-core -p candle-nn` -> compila con exit 0 (`3m 51s`). Implica target minimo CPU ARMv8.2-A (oppure rendere `vision` disabilitabile via feature flag Cargo `[features]`).
- **Plugin desktop-only verificati**:
  - `tauri-plugin-single-instance 2.5.5` (`src/lib.rs:16`) e `tauri-plugin-window-state 2.5.0` (`src/lib.rs:11`) si compilano come crate vuoti su Android ma non espongono `init` / `Builder` -> errore garantito al link/compilazione di `en-croissant` senza `#[cfg(desktop)]`.
  - `tauri-plugin-cli 2.5.0` e `tauri-plugin-updater 2.14.1` non supportano UX Android -> da escludere anch'essi su mobile con `#[cfg(desktop)]`.

### 3.2 Verifica DuckDB + `aixrs` (`0.3`) e Decisione Gate G0
- Analisi di `C:\Users\passo\.cargo\git\checkouts\aix-*` e clone `franciscoBSalgueiro/aix` HEAD (`3951342`, tag `dev-3951342`):
  - `next_move_at_fen`, `matches_fen` e `scoutfish_query` delegano tutta la logica scacchistica al crate pure Rust `aixrs` (`aixrs/src/subfen.rs`, `aixrs/src/lib.rs`, `aix-chess-compression`, `shakmaty 0.30`).
  - In `src-tauri/src/db/mod.rs` e `src-tauri/src/db/search.rs`, il backend chiama **esclusivamente** queste 3 funzioni SQL (`matches_fen`, `scoutfish_query`, `next_move_at_fen`). `src-tauri/src/puzzle.rs` apre i puzzle `.duckdb` senza `aixchess`.
  - In `duckdb = "1.20000.0"` (`rev 4acbea84`), `crates/duckdb/src/vscalar/mod.rs` fornisce `VScalar`, `Connection::register_scalar_function` e `ScalarFunctionSet` (per gli overload a 2 e 3 argomenti di `matches_fen` e `next_move_at_fen`).
- **Decisione Gate G0**: **Scelta `Tier T2`** (DuckDB `bundled` statico + UDF `VScalar` in Rust con `aix-chess-compression` / `aixrs`).
  - Vantaggi misurati: elimina `aixchess.duckdb_extension` (`47.4 MB`), elimina problemi SELinux `dlopen` / footer DuckDB C++ cross-ABI su Android, mantiene compatibilità binaria al 100% con i file `.duckdb` generati su PC (inclusi `Lumbra's Gigabase.duckdb` e `Lichess Puzzles 2026.duckdb`).

### 3.3 Motori UCI ARM64 (`0.4` / `0.5`)
- **Stockfish (`0.4`)**:
  - Compilato in WSL `Ubuntu-22.04` con `make -j8 build ARCH=armv8 COMP=ndk COMPCXX='clang++.exe --target=aarch64-linux-android29'` (`llvm-readelf`: `ELF64 AArch64 DYN NOW PIE`, sole 3 shared system lib Android `libm.so`, `libdl.so`, `libc.so`).
  - Nota workaround Windows: `Makefile:625` di Stockfish invoca `aarch64-linux-android29-clang++`, che su NDK Windows esiste solo come `.cmd` (non eseguibile da `/bin/sh` WSL senza `COMPCXX='clang++.exe --target=aarch64-linux-android29'`).
  - Dimensioni: `133.32 MB` single-arch `armv8` strippato (con `nn-684d0e60e71d.nnue` embedded da `131.95 MB`), oppure `96.03 MB` estratto (`76.52 MB` `.tar.gz`) dal rilascio ufficiale `stockfish-android-arm64-universal`.
- **Lc0 + Maia (`0.5`)**:
  - Da `lc0-v0.32.1-android.apk` (`37.81 MB`): `lib/arm64-v8a/liblc0.so` (`20.43 MB`, `ELF64 AArch64 DYN NOW PIE`, dipende solo da `libz.so`, `libm.so`, `libdl.so`, `libc.so`).
  - Ispezionando gli ultimi 8 byte (`Lc0!`) secondo `scripts/appveyor_android_package.cmd:5-6`, `17.78 MB` sono la rete default `791556.pb.gz` accodata: **il binario `liblc0.so` puro pesa solo `2.64 MB` (`2,772,168 B`)**.
  - Con `maia-1100.pb.gz` (`1.25 MB`), `maia-1500.pb.gz` (`1.20 MB`), `maia-1900.pb.gz` (`1.20 MB`), l'intero stack **Lc0 + 3 reti Maia occupa ~`6.3 MB`**.

---

## 4. Stima dimensione APK (`arm64-v8a`) prima della Fase 1

Componenti non compressi vs contributo stimato nell'APK (ZIP deflate, ~40–65% sugli eseguibili/JSON/SVG, ~0–5% su `.pb.gz`/`.safetensors`/`.mp3` già compressi):

| Componente | Non compresso | Stima in APK | Note |
| :--- | :--- | :--- | :--- |
| Frontend `dist/` (JS `5.04 MB`, CSS, HTML) | `5.44 MB` | `~1.7 MB` | Riducibile con code-splitting / drop asset 3D pesanti |
| Asset `public/` (`board-3d` `9.75 MB`, `pieces-3d` `6.75 MB`, 2D `3.47 MB`, `sounds`/`avatars` `0.11 MB`) + `sound/` (`0.30 MB`) | `20.43 MB` | `~17–19 MB` | Board/3D JPG/PNG già compressi |
| Libreria JNI app (`liben_croissant.so`: Rust + DuckDB + SQLite + TLS + aixrs, release `strip=true, lto=thin`) | `~25–40 MB` [DEDOTTO] | `~12–20 MB` | Con `aixchess` integrato Tier T2 (risparmiati 47.4 MB) |
| **Lc0 (`liblc0.so` puro) + 3 reti Maia (`.pb.gz`)** | `6.29 MB` | `~5.0 MB` | Indispensabile per Coach / bot umani |
| **Stockfish ARM64** (opzione bundled in `jniLibs/arm64-v8a/libstockfish.so`) | `96.03 MB` (universal) / `133.32 MB` (single) | `~75–85 MB` | Per W^X API 29+, eseguibile deve stare in `jniLibs/` (`extractNativeLibs="true"`) |
| **Vision (`chessq-lite-v4.safetensors`)** | `60.22 MB` | `~55–60 MB` | Opzionale: scaricabile on-demand in `appDataDir` (`.safetensors` letti come dati, nessun vincolo W^X!) |

**Totali stimati APK (`arm64-v8a`):**
- **Configurazione Full Offline (con Stockfish universal + Lc0/Maia + Vision inclusi)**: **~`165 – 190 MB`** [stima su misurazioni reali sopra + `[DEDOTTO]` per `.so` release].
- **Configurazione Smart Android (Stockfish + Lc0/Maia inclusi offline; modello Vision `60.22 MB` scaricato on-demand al primo uso dello scanner)**: **~`110 – 130 MB`**.
- **Nota sul telefono dell'utente**: i database su PC occupano `1.84 GB` (`Lumbra's Gigabase.duckdb`) e `309.51 MB` (`Lichess Puzzles 2026.duckdb`); su mobile conviene sempre importarli/scaricarli esternamente su storage e NON includerli nell'APK.
