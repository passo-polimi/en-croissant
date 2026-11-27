# Mini-Report Fase 0 — Spike di fattibilità & Gate G0

- **Stato**: COMPLETATA (Gate **G0** pronto per decisione)
- **Branch Git**: `android` (creato da `5e7161f9` `feat/chesscom-overhaul`)
- **Principio di lavoro rispettato**: sola lettura su UI e sorgenti applicativi (`src/` e `src-tauri/` non modificati).

## Cosa è stato eseguito e verificato
1. **Baseline desktop**: `tsc --noEmit` (0 errori), `pnpm test` (`21` file, `158` test passati), `cargo test` (`47` test passati).
2. **Setup SDK/NDK**: installati `rustup target add aarch64-linux-android`, `ndk;28.2.13676358`, `cmake;3.31.6`.
3. **Cross-compilazione crate (`aarch64-linux-android`)**:
   - Compilati `564` artefatti `.rlib` + `.a` (`duckdb 1.20000.0`, `rusqlite 0.41.1`, `aws-lc-sys`, `ring`, `zstd`, `bzip2`, `aix-chess-compression`, `aixrs`, `sysinfo`, `shakmaty`, `pgn-reader`, `vampirc-uci`, tutti i plugin Tauri mobile e `tauri-plugin-log`).
   - Confermato blocco `cfg(not(any(android, ios)))` su `tauri-plugin-single-instance` e `tauri-plugin-window-state`.
   - Confermato fallback `candle-core` + `gemm-f16`: fallisce senza `+fp16`, compila con `RUSTFLAGS="-C target-feature=+fp16"`.
4. **Motori ARM64**: compilato `Stockfish` NDK `armv8` (`PIE DYN`, `133.32 MB` strippato) + ispezionato `stockfish-android-arm64-universal` (`96.03 MB`) + ispezionato `liblc0.so` (`2.64 MB` binario puro + `3.65 MB` per 3 reti Maia).
5. **Audit portabilità codice**: mappati esattamente bug `VITE_PLATFORM` (`vite.config.ts:48`), mancanza `<meta name="viewport">` (`index.html`), 11 caller `sessionStorage`, 4 caller `BaseDirectory::Resource`, `sound/` (`0.30 MB`), `download_file` in RAM (`fs.rs:51-79`), e compatibilità `tauri-plugin-android-fs 31.0.1` + `vite build` (`dist` `25.57 MB`).

## Output prodotti
- [docs/android/spike-report.md](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/docs/android/spike-report.md)
- [docs/android/fase-0.md](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/docs/android/fase-0.md)

## Decisione Gate G0
- **DuckDB Architecture**: **Tier T2** (`duckdb` bundled statico + registrazione `VScalar` pure Rust da `aixrs`/`aix-chess-compression` per `matches_fen`, `next_move_at_fen`, `scoutfish_query`).
- **Golden Test Corpus (§3)**: `cargo test` (`47/47`, incluso `db::tests::game_ids_survive_checkpoints_reopening_and_compaction`) passa già come baseline DB; in Fase 1 verranno aggiunti test deterministici `T2` vs output desktop (`matches_fen`, `next_move_at_fen`, `scoutfish_query`) prima di chiudere il porting `db/`.

## Debito tecnico residuo verso Fase 1
- Nessun dispositivo fisico collegato via USB (`adb devices -l` vuoto): test on-device `0.6`/`0.8`/`0.12` (WebView touch reale, `nativeLibraryDir` execve, SAF picker, OAuth Chrome Custom Tab) rinviati a Fase 1 su device fisico dell'utente o emulatore.
- Decide se includere Vision (`60.22 MB` + requisito `+fp16`) nell'APK iniziale o scaricarlo on-demand al primo uso.
