# Android PGN Save & Move Database Download Overhaul Plan

**Target Device / Emulator Tested:** LDPlayer (`emulator-5564`, `SM-N960N`, `x86_64`, 1280x720)  
**App Version:** `org.encroissant.app` (`v0.16.1`, `versionCode=1`)  
**Screenshot & Log Archive:** `C:/Users/passo/.gemini/antigravity/brain/f79d6092-18df-49b4-be87-22a1e08351ba/scratch/ld_pgn_db/` (`01`–`14`)

---

## 1. Phase 1 Audit Summary: Observed Defects & Root Causes

### Issue A — Salvataggio file PGN dal menu Analisi / Revisione Partita (`Error: No such file or directory (os error 2)`)

**Live Reproduction (`emulator-5564`, screenshots `12`–`14` + CDP + `logcat`):**
1. Aprendo `Analysis Board` → tab `Moves` → tap sull'icona Salva (`IconDeviceFloppy` in [BoardControls.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/BoardControls.tsx#L199-L208)), si apre correttamente il file picker nativo Android `ACTION_CREATE_DOCUMENT` (`Game.pgn` → `SALVA`, gestito da `DialogPlugin.kt`).
2. Alla conferma su `SALVA`, l'app mostra il toast rosso **`Error: No such file or directory (os error 2)`** (`14_after_salva.png`) e l'errore `UNHANDLED: Error: No such file or directory (os error 2)` in WebView console.

**Root Causes:**
1. **`content://` URI corrotto da `.concat(".pgn")`** in [src/utils/tabs.ts](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/utils/tabs.ts#L197-L215):
   - Su Android `@tauri-apps/plugin-dialog` (`save()`) restituisce un **SAF `content://` URI** (es. `content://com.android.providers.downloads.documents/document/42`), che non termina con `.pgn`.
   - Il ramo `else` esegue `filePath = userChoice.concat(".pgn")`, corrompendo l'URI SAF.
2. **Rust `std::fs` non può aprire `content://` URI** in [src-tauri/src/pgn.rs](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/pgn.rs#L245-L279):
   - `saveToFile()` chiama `commands.writeGame(filePath, n, pgn)`, che usa `PathBuf::from(file_path)` + `std::fs::File::open(&file)`. Su Android qualsiasi `content://` URI fallisce con `os error 2` (`No such file or directory`).
   - Lo stesso problema colpisce `read_games`, `count_pgn_games`, `delete_game` in [pgn.rs](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/pgn.rs), `export_to_pgn` in [src-tauri/src/db/mod.rs](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/db/mod.rs#L1419-L1449), e gli altri punti che chiamano `save()` + `writeFile` / `writeTextFile` ([BoardControls.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/BoardControls.tsx#L140-L152) snapshot PNG, [DatabasesPage.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/DatabasesPage.tsx#L517-L526) export DB PGN, [useGameCollection.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/useGameCollection.tsx#L210), [EngineLogsView.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/common/EngineLogsView.tsx#L61-L64), [loadUserPacks.ts](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/coach/personas/loadUserPacks.ts#L185)).
3. **Gestione errori & `gameOrigin` post-salvataggio**:
   - `saveFile` / `userSaveFile` in [BoardAnalysis.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/BoardAnalysis.tsx#L78-L94) non mostrano feedback UI all'utente in caso di errore (o successo).
   - Se `newOrigin.file.path` viene impostato a `content://...`, i successivi `autoSave` / `addGame` (`writeTextFile(..., { append: true })` in `BoardAnalysis.tsx:120`) o `readGames` devono poter gestire `content://` (oppure `write_game` / `android_fs` deve gestire lettura+scrittura SAF in modo uniforme e persistente).

---

### Issue B — Download Database delle Mosse Bloccato (`Downloading` a 0% infinito)

**Live Reproduction (`emulator-5564`, screenshots `08`–`10` + CDP + `logcat`):**
1. Aprendo `Databases` → `+` → `Web`, la lista da `https://www.encroissant.org/databases` carica correttamente (`Lumbra's Gigabase`, `Ajedrez Data - Correspondence`, `Ajedrez Data - OTB`, `MillionBase`).
2. Tappando `Install`, il pulsante resta fermo su **`Downloading`** allo **0%** senza barra di avanzamento (`10_downloading.png`), mentre `/data/user/0/org.encroissant.app/db/` rimane completamente vuoto (`total 12`, nessun file `.download.tmp`).
3. Test diretto via CDP di `download_file` anche su un URL da 1 KB (`https://www.encroissant.org/databases`) va in timeout (`TIMEOUT_8S`), mentre `curl` da shell Android raggiunge `db.encroissant.org` in `< 1s` (`HTTP/1.1 200 OK`, `Content-Length: 211824640`).
4. **`logcat` rivela il panic esatto:**
   ```
   thread 'tokio-rt-worker' panicked at rustls-platform-verifier-0.7.1/src/android.rs:90:10:
   Expect rustls-platform-verifier to be initialized
   ```

**Root Causes:**
1. **Panic TLS di `reqwest 0.13.5` su Android (`rustls-platform-verifier`):**
   - [src-tauri/Cargo.toml](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/Cargo.toml#L30) usa `reqwest = { version = "0.13.5", features = ["stream", "blocking", "json"] }`.
   - In `reqwest 0.13`, il TLS verifier predefinito usa `rustls-platform-verifier`, che su Android richiede inizializzazione JNI esplicita e **va in panic** dentro il task Tokio quando non inizializzato — lasciando la Promise Tauri appesa per sempre (`Downloading` infinito) senza restituire né `Ok` né `Err`!
   - `tauri-plugin-http` usa invece `reqwest 0.12.28` con `webpki-roots` (già presente in `Cargo.lock`), motivo per cui `fetch(...)` funziona mentre `commands.downloadFile` (e `oauth.rs`) vanno in panic.
2. **Mancato controllo HTTP status & timeout in [src-tauri/src/fs.rs](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/fs.rs#L35-L79):**
   - `req.send().await?` non verifica `res.error_for_status()?`: eventuali errori HTTP `4xx`/`5xx` o pagine HTML Cloudflare verrebbero salvati come file `.duckdb` corrotti.
   - `Client::new()` non imposta `connect_timeout` / `read_timeout`.
   - `update_progress` viene chiamato per ogni singolo chunk (decine/centinaia di migliaia di eventi IPC su un file da `1.8 GB` come Lumbra's Gigabase), saturando il bridge WebView/React su Android.
3. **Errori silenziosi nel frontend ([AddDatabase.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/AddDatabase.tsx#L235-L244) & [AddPuzzle.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/puzzles/AddPuzzle.tsx#L78-L88)):**
   - `await commands.downloadFile(...)` non usa `unwrap(...)` e non ha `catch`: in Tauri Specta gli errori di `download_file` ritornano `{ status: "error", error }` senza lanciare eccezione, quindi eventuali errori vengono ignorati silenziosamente e `setDatabases` / `setInProgress(false)` non segnalano nulla all'utente.
   - `totalSize` passato a `downloadFile` è `null` anche quando `database.storage_size` è noto dal JSON.

---

## 2. Phase 2 Implementation Work Packages

### WP-FIX-1: Fix `reqwest` TLS & Download Pipeline Hardening (Database & Puzzle Downloads)
**Goal:** Eliminare il panic `rustls-platform-verifier` su Android, rendere affidabili i download di file grandi (`200 MB` – `1.9 GB`) e mostrare errori/progresso reali.
- **Target Files:**
  - [src-tauri/Cargo.toml](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/Cargo.toml)
  - [src-tauri/src/fs.rs](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/fs.rs)
  - [src/components/databases/AddDatabase.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/AddDatabase.tsx)
  - [src/components/puzzles/AddPuzzle.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/puzzles/AddPuzzle.tsx)
- **Changes:**
  1. Configurare `reqwest` in `Cargo.toml` con `version = "0.12"`, `default-features = false`, `features = ["stream", "blocking", "json", "rustls-tls-webpki-roots", "http2"]` (già risolto in `Cargo.lock` da `tauri-plugin-http`), eliminando la dipendenza rotta da `rustls-platform-verifier` su Android sia per `download_file` che per `oauth.rs`.
  2. In `src-tauri/src/fs.rs`:
     - Costruire un `Client` con `connect_timeout(Duration::from_secs(30))` e `read_timeout(Duration::from_secs(60))`.
     - Verificare `let res = req.send().await?.error_for_status()?;`.
     - Throttle di `update_progress` (es. emettere solo quando l'avanzamento varia di `>= 0.5%` o almeno ogni `150ms`) per evitare IPC flooding su file da 1.8 GB, garantendo comunque `100%` finale.
     - Pulire eventuali `.download.tmp` residui in caso di errore di rete a metà stream.
  3. In `AddDatabase.tsx` e `AddPuzzle.tsx`:
     - Usare `unwrap(await commands.downloadFile(...))` passando `database.storage_size` (se entro `u32` o gestire `u64` / `Content-Length` server) e aggiungere `catch` con `notifications.show({ color: "red", ... })` per mostrare chiaramente all'utente eventuali errori di rete o spazio insufficiente.

### WP-FIX-2: Android SAF (`content://`) Support for PGN Save, Export & File Operations
**Goal:** Far funzionare il salvataggio PGN dal menu Analisi/Revisione Partita (e tutti gli altri flussi di export/save) su Android senza `os error 2`.
- **Target Files:**
  - [src-tauri/src/fs.rs](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/fs.rs) (helper condiviso POSIX + Android `content://`)
  - [src-tauri/src/pgn.rs](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/pgn.rs)
  - [src-tauri/src/db/mod.rs](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src-tauri/src/db/mod.rs)
  - [src/utils/tabs.ts](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/utils/tabs.ts)
  - [src/components/boards/BoardAnalysis.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/BoardAnalysis.tsx)
  - [src/components/boards/BoardControls.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/BoardControls.tsx)
  - [src/components/databases/DatabasesPage.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/DatabasesPage.tsx)
  - [src/components/databases/useGameCollection.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/useGameCollection.tsx)
  - [src/components/common/EngineLogsView.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/common/EngineLogsView.tsx)
  - [src/coach/personas/loadUserPacks.ts](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/coach/personas/loadUserPacks.ts)
- **Changes:**
  1. **Rust Shared Android SAF File Helper:** sfruttare `tauri_plugin_android_fs` (già integrato in `Cargo.toml`, `lib.rs` e `capabilities/mobile.json`) tramite `AndroidFsExt` (`open_file_readable`, `open_file_writable`) quando un path inizia con `content://` su `#[cfg(target_os = "android")]`:
     - In `pgn.rs`: aggiornare `write_game`, `read_games`, `count_pgn_games`, `delete_game` per aprire `content://` URI via `android_fs` (nota: per `write_game` su `content://` senza file path locale, gestire correttamente scrittura/troncamento stream SAF).
     - In `db/mod.rs`: aggiornare `export_to_pgn` per scrivere su `content://` URI via `android_fs`.
     - Esporre un comando leggero `write_bytes_to_uri` / `write_text_file_saf` (o gestire via `tauri-plugin-android-fs` JS/Rust) per `takeSnapshot` (PNG), `EngineLogsView` (CSV), `loadUserPacks` (JSON) e `addGame` append su `content://`.
  2. **Frontend `saveToFile` ([src/utils/tabs.ts](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/utils/tabs.ts)):**
     - Non appendere `.pgn` quando `userChoice.startsWith("content://")`.
     - Per `isTempFile`, copiare o scrivere il contenuto sul target `content://` senza chiamare `copyFile` POSIX verso `content://`.
     - Verificare `newOrigin` e `autoSave` in `BoardAnalysis.tsx`: assicurare che dopo un salvataggio PGN riuscito l'utente riceva una notifica di conferma e che eventuali `autoSave` successivi o `writeTextFile(..., { append: true })` funzionino anche con origin SAF (oppure gestiscano correttamente l'errore con feedback visivo).
  3. **Audit di tutti i `save()` nel progetto:** rimuovere o proteggere ogni assunzione POSIX su `save()` (estensioni forzate, `writeFile`/`writeTextFile` diretti su `content://`) negli altri 5 punti individuati (`BoardControls.takeSnapshot`, `DatabasesPage.exportToPgn`, `useGameCollection`, `EngineLogsView`, `loadUserPacks`).

---

## 3. Verification Plan (LDPlayer `emulator-5564` + Unit/Build Checks)
1. **Desktop / TS / Rust Checks:** `pnpm tsc --noEmit`, `pnpm test`, `cargo check` (host + Android target `x86_64-linux-android` & `aarch64-linux-android`).
2. **LDPlayer (`emulator-5564`) Live Verification:**
   - **PGN Save:** Aprire `Analysis Board`, giocare alcune mosse (`1. e4 e5`), aprire tab `Moves` → tap `Save PGN` → confermare `SALVA` nel picker Android → verificare assenza di `os error 2`, notifica di successo, e presenza del file `.pgn` non vuoto in `/sdcard/Download/` con contenuto PGN valido.
   - **Database Download:** Aprire `Databases` → `+` → `Web` → tap `Install` su `Ajedrez Data - Correspondence` (201 MB) → verificare avanzamento percentuale progressivo (non bloccato a 0%), creazione `.download.tmp` → completamento download `.duckdb`, apparizione del database nella lista `Databases`, e apertura/ricerca posizioni funzionante.
3. **Final Build:** Dopo verifica su emulatore, compilare APK `arm64` aggiornato per Xiaomi (`d36dd792`).
