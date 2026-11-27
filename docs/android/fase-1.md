# Fase 1 — Foundation, DuckDB Tier T2 & Engine Android

Data: 2026-11-27  
Branch: `android`  
Stato: **COMPLETATA (APK debug `arm64-v8a` compilato con successo)**

---

## 1. Obiettivi completati

### 1.1 Split `lib.rs` / `main.rs`, Cargo gating & `tauri android init`
- [`src-tauri/Cargo.toml`](../../src-tauri/Cargo.toml):
  - Aggiunto `[lib] name = "app_lib", crate-type = ["staticlib", "cdylib", "rlib"]`.
  - Abilitata feature `"vscalar"` su `duckdb`.
  - Spostati `tauri-plugin-cli`, `tauri-plugin-updater`, `tauri-plugin-window-state`, `tauri-plugin-single-instance` sotto `[target.'cfg(not(any(target_os = "android", target_os = "ios")))'.dependencies]`.
  - Aggiunto `tauri-plugin-android-fs = "31.0.1"` sotto `[target.'cfg(target_os = "android")'.dependencies]`.
- [`src-tauri/.cargo/config.toml`](../../src-tauri/.cargo/config.toml): abilitato `-C target-feature=+fp16` su `aarch64-linux-android` per `candle-core` / `gemm-f16` (Vision offline).
- [`src-tauri/src/lib.rs`](../../src-tauri/src/lib.rs) e [`src-tauri/src/main.rs`](../../src-tauri/src/main.rs): entry point mobile `#[cfg_attr(mobile, tauri::mobile_entry_point)]`, gating `#[cfg(desktop)]` per plugin desktop e `specta_builder.export` (`#[cfg(all(debug_assertions, desktop))]`), inizializzazione `tauri_plugin_android_fs`, cleanup motori su `RunEvent::ExitRequested | RunEvent::Exit`.
- [`src-tauri/tauri.android.conf.json`](../../src-tauri/tauri.android.conf.json): override `beforeDevCommand`/`beforeBuildCommand`, `bundle.resources` (`../sound/`, `resources/vision/`, `resources/maia_weights/` — escluso `aixchess.duckdb_extension`), finestra principale visibile all'avvio.
- [`src-tauri/capabilities/main.json`](../../src-tauri/capabilities/main.json), [`desktop.json`](../../src-tauri/capabilities/desktop.json), [`mobile.json`](../../src-tauri/capabilities/mobile.json): permessi separati per desktop e mobile (`android-fs:default`).
- [`src-tauri/gen/android/app/build.gradle.kts`](../../src-tauri/gen/android/app/build.gradle.kts): `compileSdk = 36`, `targetSdk = 35`, `jniLibs.useLegacyPackaging = true`.
- [`src-tauri/gen/android/app/src/main/AndroidManifest.xml`](../../src-tauri/gen/android/app/src/main/AndroidManifest.xml): `android:extractNativeLibs="true"`, `android:screenOrientation="portrait"`.
- [`src-tauri/gen/android/app/src/main/java/org/encroissant/app/MainActivity.kt`](../../src-tauri/gen/android/app/src/main/java/org/encroissant/app/MainActivity.kt): esporta `EN_CROISSANT_NATIVE_LIB_DIR` e `EN_CROISSANT_FILES_DIR` via `Os.setenv` ed estrae `assets/vision/` e `assets/maia_weights/` in `filesDir`.

### 1.2 DuckDB Tier T2 (Pure-Rust `VScalar`)
- [`src-tauri/src/db/aix_udf.rs`](../../src-tauri/src/db/aix_udf.rs): implementazione pure-Rust di `matches_fen` (2 e 3 argomenti), `next_move_at_fen` (2 e 3 argomenti) e `scoutfish_query` (2 e 3 argomenti) basata su `aix-chess-compression` + `shakmaty` + `duckdb::vscalar::VScalar`, con cache `Arc<Mutex<HashMap<...>>>` per FEN e query JSON.
- [`src-tauri/src/db/mod.rs`](../../src-tauri/src/db/mod.rs) e [`src-tauri/src/db/search.rs`](../../src-tauri/src/db/search.rs): registrazione UDF su Android al posto di `aixchess.duckdb_extension` e `COALESCE(fen, INITIAL_FEN)` per preservare l'invocazione sulle partite standard con `fen IS NULL`.

### 1.3 Motori Android (Stockfish + Lc0/Maia)
- Binari `arm64-v8a` in `src-tauri/gen/android/app/src/main/jniLibs/arm64-v8a/`:
  - `libstockfish.so` (`96.03 MB`, Stockfish Android arm64 universal)
  - `liblc0.so` (`20.43 MB`, Lc0 v0.32.1 Android arm64)
- Pesi Maia in `src-tauri/resources/maia_weights/`: `maia-1100.pb.gz` (`1.25 MB`), `maia-1500.pb.gz` (`1.20 MB`), `maia-1900.pb.gz` (`1.20 MB`).
- [`src-tauri/src/engine/process.rs`](../../src-tauri/src/engine/process.rs): risoluzione `bundled:stockfish` / `bundled:lc0` verso `$EN_CROISSANT_NATIVE_LIB_DIR/lib*.so` e risoluzione `WeightsFile` `bundled:maia-*.pb.gz` verso `$EN_CROISSANT_FILES_DIR/engines/maia_weights/...`.
- [`src/utils/androidEngines.ts`](../../src/utils/androidEngines.ts) + [`src/App.tsx`](../../src/App.tsx): auto-seed al primo avvio su Android di Stockfish + Maia 1100/1500/1900 (`Nodes = 1`).

### 1.4 Streaming `fs.rs`, Vision, Sound & Boot guards
- [`src-tauri/src/fs.rs`](../../src-tauri/src/fs.rs): `download_file` riscritto in streaming su disco (`BufWriter<File>` + file temporaneo) per evitare OOM su mobile.
- [`src-tauri/src/vision.rs`](../../src-tauri/src/vision.rs): su Android legge `chessq-lite-v4.safetensors` da `$EN_CROISSANT_FILES_DIR/vision/`.
- [`src/utils/sound.ts`](../../src/utils/sound.ts) + `public/sound/` (38 file): playback diretto via `/sound/${collection}/${type}.mp3` su mobile.
- [`index.html`](../../index.html): aggiunto `<meta name="viewport" ... viewport-fit=cover" />`.
- [`vite.config.ts`](../../vite.config.ts): target `chrome105` anche per `android`; `VITE_PLATFORM` usa `process.env.TAURI_ENV_PLATFORM || os.platform()`.
- [`src/App.tsx`](../../src/App.tsx) e [`src/routes/__root.tsx`](../../src/routes/__root.tsx): guardie mobile per `closeSplashscreen`, `checkForUpdates`, `getMatches`, `Menu`, `setDecorations`, `DRAG_DROP`.
- [`src/components/home/Accounts.tsx`](../../src/components/home/Accounts.tsx): `lichess_player_alias` spostato da `sessionStorage` a `localStorage`.

---

## 2. Verifiche eseguite

| Controllo | Esito | Note |
|---|---|---|
| `pnpm exec tsc --noEmit` | **PASS** | 0 errori |
| `pnpm test --run` | **PASS** | 21 file, 158 test passati |
| `cargo test --manifest-path src-tauri/Cargo.toml -- --skip db::aix_udf` | **PASS** | 47/47 test passati |
| `cargo test --manifest-path src-tauri/Cargo.toml db::aix_udf` | **PASS** | Golden test `matches_fen` + `next_move_at_fen` + `scoutfish_query` passato (`0.35s`) |
| `cargo check --manifest-path src-tauri/Cargo.toml --lib --target aarch64-linux-android` | **PASS** | Cross-compile `duckdb` + `candle-core +fp16` + `app_lib` OK |
| `.\gradlew.bat assembleArm64Debug -x rustBuildArm64Debug` | **PASS** | APK generato in `1m 47s`: `app-arm64-debug.apk` (**221.88 MB**) |

### Nota su Windows symlink in `tauri android build`
Su Windows senza Developer Mode attivo, `pnpm exec tauri android build` compila correttamente `libapp_lib.so` per `aarch64-linux-android`, ma si ferma nel creare il symlink in `jniLibs/arm64-v8a/`. Workaround verificato:
1. Strippare i debug symbol con `llvm-strip.exe --strip-debug` copiando `libapp_lib.so` (`1240.81 MB` → `345.33 MB`) in `src-tauri/gen/android/app/src/main/jniLibs/arm64-v8a/libapp_lib.so`.
2. Copiare `dist/`, `src-tauri/resources/vision/` e `src-tauri/resources/maia_weights/` in `src-tauri/gen/android/app/src/main/assets/`.
3. Eseguire `.\gradlew.bat assembleArm64Debug -x rustBuildArm64Debug` da `src-tauri/gen/android`.
