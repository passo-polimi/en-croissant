# ELF Alignment Audit (16 KB Page Size — Android 15+)

Data: 2026-11-27  
Tool: `llvm-readobj.exe -l` (Android NDK `28.2.13676358`)  
Dispositivo target: Xiaomi 15 (`getconf PAGE_SIZE` = `4096`)

## Stato dopo WP-1

| Libreria (`jniLibs/arm64-v8a/`) | `PT_LOAD` Alignment | Esito 16 kB | Note |
|---|---|---|---|
| `libapp_lib.so` | `16384` (`0x4000`) | **PASS** | Compilata con NDK 28.2 + `-C link-arg=-Wl,-z,max-page-size=16384` in `src-tauri/.cargo/config.toml` |
| `libc++_shared.so` | `16384` (`0x4000`) | **PASS** | Estratta dal sysroot NDK 28.2 |
| `libstockfish.so` | `16384` (`0x4000`) | **PASS** | Ricompilata da `official-stockfish/Stockfish` (`sf_17`, `ARCH=armv8-dotprod`) con NDK 28.2 + `-Wl,-z,max-page-size=16384` (`scripts/build-stockfish-android.sh`, 79.9 MB strippata) |
| `liblc0.so` | `4096` (`0x1000`) | **FAIL (residuo)** | Binario precompilato Lc0 v0.32.1; ricompilazione non eseguibile in questo ambiente perché `meson` e `ninja` non sono installati su Windows |
