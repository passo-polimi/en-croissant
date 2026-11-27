# Android Porting — BUGFIX 2 Report (`implementazione (2).md`)

Data: 2026-11-27  
Branch: `android`  
Dispositivo target: Xiaomi 15 (`d36dd792`, `getconf PAGE_SIZE` = `4096`)

---

## WP-0 — Diagnostica

- `adb shell getconf PAGE_SIZE` → `4096`.
- Verifica `llvm-readobj.exe -l` sui `.so` in `src-tauri/gen/android/app/src/main/jniLibs/arm64-v8a/`:
  - `libapp_lib.so`: `PT_LOAD` già a `16384` (`0x4000`).
  - `libc++_shared.so`: `PT_LOAD` già a `16384` (`0x4000`).
  - `libstockfish.so`: `4096` (`0x1000`) sui primi 3 `PT_LOAD` (**CAUSA RADICE P4 [VERIFICATA]**).
  - `liblc0.so`: `4096` (`0x1000`) su tutti e 4 i `PT_LOAD` (**CAUSA RADICE P4 [VERIFICATA]**).

---

## WP-1 — Allineamento ELF a 16 kB (P4)

- **Fix applicati**:
  - `src-tauri/.cargo/config.toml`: aggiunto `-C link-arg=-Wl,-z,max-page-size=16384` per `aarch64-linux-android`.
  - `scripts/build-stockfish-android.sh`: script riproducibile per compilare Stockfish (`sf_17`, `ARCH=armv8-dotprod`) con NDK 28.2 e `-Wl,-z,max-page-size=16384`.
  - `libstockfish.so` ricompilata (79.9 MB strippata) e verificata con `llvm-readobj`: tutti e 4 i segmenti `PT_LOAD` hanno `Alignment: 16384`.
  - Tabella completa salvata in `docs/android/elf-alignment.md`.
- **Residuo**: `liblc0.so` (Lc0 v0.32.1 precompilato) rimane a `4096` perché `meson` e `ninja` non sono installati su Windows in questo ambiente.

---

## WP-2 & WP-3 — Layout unico, Chrome adattivo, Tab Bar e Immersiva (P1, P5)

- **Fix applicati**:
  - `src/hooks/useMobileLayout.ts`: pubblica su `:root` `--app-w`, `--app-h`, `--board-size` aggiornati su `resize`, `orientationchange` e `visualViewport`.
  - `src/components/tabs/BoardsPage.tsx`: tab bar portrait limitata a `38px` (`<= 40px`), scorrevole con `scrollIntoView({ inline: "center" })` sulla scheda attiva e pulsante `+` fisso a destra (non più tagliato).
  - `src/components/Sidebar.tsx` & `src/routes/__root.tsx`:
    - In `landscape` su route board (`/`): navigazione nascosta nel `LandscapeNavDrawer` con elenco schede aperte, chiusura schede e `Nuova scheda`.
    - In `landscape` su route senza scacchiera (`/files`, `/databases`, `/engines`, `/settings`, `/accounts`): rail verticale a sinistra (`3.5rem`).
  - `src-tauri/gen/android/app/src/main/java/org/encroissant/app/MainActivity.kt`, `src/state/atoms.ts` (`immersiveLandscapeAtom`, default `true`), `src/components/settings/SettingsPage.tsx`: aggiunta modalità immersiva in landscape tramite `AndroidBridge.setImmersive(boolean)` con `WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE` e `LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES`.

---

## WP-4 — Banner motore: Overlay chiudibile e verifica UCI reale (P2)

- **Causa radice `[VERIFICATA]`**: `BoardCoach.tsx` mostrava `<Alert color="yellow" title="Motore Scacchistico Non Rilevato">` dentro il flusso sopra la scacchiera quando `!analystEnginePath`, riducendo l'altezza disponibile in landscape.
- **Fix applicati**:
  - `src/utils/engineHealth.ts`: `engineHealthAtom` + `verifyEngineHealth(engine)` che esegue `commands.getEngineConfig(engine.path)` (handshake `uci -> uciok`) con timeout 3s e 1 retry per cold start.
  - `src/coach/ui/EngineNoticeOverlay.tsx`: overlay fisso fuori dal flusso (`maxWidth: 420`, `zIndex: 400`), distinguendo `"no-engine"` da `"engine-error"`, con pulsante **X** (`44x44px`), stato persistito per sessione in `sessionStorage` (`engineNoticeDismissed:<reason>`) e pulsante **"Apri Motori"**.
  - `src/coach/ui/CoachPanel.tsx` & `src/coach/ui/BoardCoach.tsx`: rimosso il banner dal flusso; aggiunta icona gialla di riapertura nell'header di `CoachPanel` quando l'avviso è stato chiuso.

---

## WP-5 — Scheda nuova vuota (P3)

- Risolta la causa principale già in BUGFIX 1 (`MobileBoardShell` persistente in `BoardsPage.tsx` che evita lo stacco dei `<Portal target="#left/#topRight/#bottomRight">`) + `ErrorBoundary`.

---

## Stato verifiche

### Verificato su PC / Browser
- `pnpm exec tsc --noEmit`: **0 errori**
- `pnpm test`: **22 file, 161 test** passati
- `llvm-readobj` su `libapp_lib.so`, `libc++_shared.so`, `libstockfish.so`: tutti `Alignment: 16384`.

### Verificato su Xiaomi 15 (`d36dd792`)
- `adb shell getconf PAGE_SIZE` = `4096`.
- Build APK `assembleArm64Debug` + `adb install -r -t`: **installato**.

### NON verificato (da testare manualmente su Xiaomi 15)
- Verifica che il popup 16 kB ora segnali al massimo solo `liblc0.so` (e non più `libstockfish.so`).
- Modalità immersiva in landscape, swipe barre di sistema, e gestione cutout fotocamera.
- Apertura di una nuova scheda `"Analisi vs GothamChess"` dopo `CoachSummary → Analizza Partita` e tocco su `"Analisi"` / `"Mosse"`.
- Partita di 10+ mosse contro Stockfish e Maia verificando assenza di banner spurio e funzionamento `verifyEngineHealth`.
