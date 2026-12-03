# Android GUI Overhaul & Mobile Redesign Plan

**Target Device / Emulator Tested:** LDPlayer (`emulator-5564`, `SM-N960N`, `x86_64`)  
**Resolutions Audited:** Landscape (`1280x720`, 240 dpi) & Portrait (`720x1280`, 240 dpi)  
**App Version:** `org.encroissant.app` (`v0.16.1`, `versionCode=1`)  
**Screenshot & Log Archive:** `C:/Users/passo/.gemini/antigravity/brain/f79d6092-18df-49b4-be87-22a1e08351ba/scratch/ld_audit/` (`01`–`37`)

---

## 1. Phase 1 Audit Summary: Observed Defects & Root Causes

### A. Global & Cross-Cutting Issues
1. **Android Status Bar Overlap (`safe-area-inset-top` missing):**
   - Observed in `27_puzzles_portrait.png`, `31_coach_board_portrait.png`, `33_add_engine_portrait.png`: the top of the chessboard (`a8`/`h8`), `GothamChess (1400)` player header, and `Engines` page title collide with the Android system status bar (`00:01`, Wi-Fi/battery icons).
   - `logcat` confirms `E2E_Used SafeAreaInsetBottom`, meaning edge-to-edge is active, but top safe-area padding (`env(safe-area-inset-top)`) is not applied to portrait boards/headers.
2. **Mantine `leftSection` / `NumberInput` / `Slider` Mark Overlap (Global CSS Bug):**
   - Observed in `09_analysis_landscape.png` (`Import from image` icon over `FEN` text), `20_engine_detail_portrait.png` (`NumberInput` `^ v` arrows over `"Unknown"` / `"20"`), `27_puzzles_portrait.png` (icon overlapping `"S"` in `"Select database"`), `30_coach_setup_bottom_portrait.png` (`Select` icon over `"A"` in `"Automatico..."`, and Slider marks `400` / `Def (1400)` / `2400` all stacked at `x=0`), `33_add_engine_portrait.png` (search icon over `"S"` in `"Search"`), `36_settings_appearance_portrait.png` (`Language` & `Title Bar` icons overlapping text, `Font Size` marks piled at `x=0`).
3. **Stuck Hover Tooltips on Touch Screens:**
   - Observed in `04_files_landscape.png` (`"Databases"`), `05_databases_landscape.png` (`"Engines"`), `07_settings_landscape.png` (`"Settings"`), `24_add_database_portrait.png` & `33_add_engine_portrait.png` (`"Add New"` overlapping the modal `X` button).
   - Mantine `<Tooltip>` triggers on touch-tap and stays open indefinitely until another hoverable element is tapped.
4. **Hardcoded Italian Strings & Raw i18n Keys (Locale = English):**
   - `"Schede"` & `"Tab.NewTab"` in Landscape Drawer (`02_drawer_landscape.png`)
   - `"Analisi"` / `"Mosse"` / `"Nessuna mossa"` in Analysis, Puzzles, and Coach (`09`, `10`, `27`, `28`, `31`, `32`)
   - Entire `CoachSetupDialog` (`Allenamento con Coach`, `Colore`, `Modalità di Assistenza`, `Inizia Partita`, etc.) and `CoachPanel` (`30`, `31`)
   - `"Motori Umani & Bot"` tab in `AddEngine` (`34`)
   - `"Fisica del Pendolo per i Pezzi in Presa (Cardine)"` & `"Modalità Interfaccia: Base / Avanzata (Restyling)"` in `Settings` (`19`, `36`)
5. **Desktop-Only Features Exposed on Android:**
   - `OpenFolderButton` on `FilesPage`, `EnginesPage`, `AddEngine` (`"Apri Cartella Motori Locale"`), and `CoachSetupDialog` (`"Cartella Pack"`): Android cannot launch a desktop file manager into internal `appDataDir`.
   - `SettingsPage` exposes `Keybinds`, `Directories`, and `Title Bar` (`07`, `19`, `36`).
   - `AddEngine` `Download` tab renders an empty modal on Android (`33_add_engine_portrait.png`).
6. **`logcat` Runtime Notes:**
   - No JS uncaught exceptions or React crash boundaries triggered during navigation; only expected `No such file or directory (os error 2)` toast when tapping x86_64-incompatible Stockfish on LDPlayer (`arm64-v8a` works on Xiaomi).

### B. Screen-by-Screen Findings
| Area | Landscape (`1280x720`) | Portrait (`720x1280`) |
| :--- | :--- | :--- |
| **Navigation & Tabs** (`BoardsPage`, `Sidebar`, `TopBar`) | Floating `☰` button (`[1206,9][1272,75]`) overlaps `"Analysis Board"` card (`01`) and `"Mosse"` toggle (`09`, `10`). Drawer has no `+` New Tab button (`02`). | No tab bar or `+` New Tab button when 1 tab is open (`14`, `27`, `31`), making multi-tab switching inaccessible in Portrait. |
| **Analysis Board** (`BoardAnalysis`, `SidePanel`) | **Blank `"Mosse"` tab (`10`)**. Triple-nested nav (`Analisi \| Mosse` → 2-row wrapped tabs → vertical right strip) steals ~100px width and clips `"Local \| Lichess All \| Lichess Masters"` (`12`). Coach Viktor card eats ~220px height, pushing `PGN` off-screen (`09`). `BestMoves` pills wrap awkwardly (`11`). | Same triple-nested panel structure + cramped horizontal space; `EvalBar` width mismatch (`28px` vs `18px` reported in parity audit). |
| **Play Chess** (`BoardGame`, `OpponentForm`, `CoachBubble`) | Side panel fits setup, though Coach bubble consumes vertical space. | **Critical (`14_play_portrait.png`)**: `CoachBubble` fills the entire panel above `Start game`, hiding `OpponentForm` (`White`/`Black` selectors are squished behind `Start game`). |
| **Coach Mode** (`CoachSetupDialog`, `BoardCoach`, `CoachPanel`) | Setup modal works better in wide view. | `Modalità di Assistenza` clipped on right (`30`), slider marks piled at `x=0`, orange `"Motore non avviabile"` alert has low-contrast gray `X`, `GothamChess (1400)` overlaps status bar (`31`). |
| **Puzzles** (`Puzzles`, `PuzzleBoard`, `AddPuzzle`) | Board + controls fit. | Top of board under status bar (`27`), `Select database` icon overlaps text, unused empty box above `"Nessuna mossa"` (`28`). |
| **Engines** (`EnginesPage`, `AddEngine`) | Stuck `"Engines"` tooltip (`05`). | `Stockfish` shows `ELO ??` (`18`), `EngineDetail` (`20`) has oversized `10rem` image dropzone beside cramped fields, wrapping action buttons (`Edit JSON \| Reset...`), `AddEngine` `Download` tab empty (`33`). |
| **Databases & Files** (`DatabasesPage`, `AddDatabase`, `FilesPage`, `GridLayout`) | `Databases` missing page `<Title>` (`04`). | `AddDatabase` is a small centered desktop modal (`24`) instead of mobile sheet. `FilesPage` lacks mobile folder back button (from parity audit). `GridLayout` doesn't stack cleanly in Portrait. |
| **Accounts** (`AccountsPage`, `AddAccount`) | Fits (`03`). | `AddAccount` is a centered modal (`35`); `AccountsPage` layout needs portrait stacking check when accounts are added. |
| **Settings** (`SettingsPage`, `PiecesSelect`, `FontSizeSlider`, `UiModeToggle`) | Desktop tabs visible (`07`). | `Piece Set` label squeezed to 1 word/line & `Staunty` clipped (`36`), `UiModeToggle` clipped (`Base (Vanil`), `Font Size` marks piled at `x=0`. |

---

## 2. Mobile-First Redesign vs Targeted Fix Strategy

Rather than shrinking desktop panels into `720px` portrait screens, the following areas should be **redesigned for mobile**:

1. **Unified Mobile Board Shell (`BoardAnalysis`, `BoardGame`, `BoardCoach`, `Puzzles`):**
   - Replace the floating top-right `☰` button with a **clean compact top bar** (or integrate the drawer/tab-switcher trigger into a dedicated `44px` safe-area-aware header bar that also holds the active tab switcher & `+` New Tab button).
   - **Analysis Board Redesign:** Eliminate the triple-nested tabs (`Analisi | Mosse` → 5 tabs → vertical right strip). On mobile, use **one flat horizontally-scrollable tab strip**: `Moves`, `Engine`, `Database`, `Report`, `Annotate`, `Info` (with sub-options like `Local | Lichess | Masters` rendered as a compact inline segmented control *inside* the `Database` view, and `Logs` accessible via a compact icon button inside `Engine`). Pin a slim **`MoveControls` bar (`<< < > >>`)** at the bottom above the nav bar so navigation is always one thumb-tap away without switching tabs.
   - **Play Chess Redesign:** Move `CoachBubble` out of the `OpponentForm` setup flow into a compact collapsible banner/chip, and stack `White` / `Black` opponent cards cleanly with full-width touch targets.
2. **Mobile Bottom-Sheet / Full-Screen Modals:**
   - On `isMobile`, render `AddDatabase`, `AddEngine`, `AddAccount`, `ImportModal`, `CoachSetupDialog`, and `ReportModal` with `fullScreen` or mobile bottom-sheet styling (`radius="lg"` top corners, full width, proper scroll area above keyboard/nav bar).
3. **Mobile-Native Settings & Management Lists:**
   - Stack `Piece Set` preview and selector vertically on narrow screens; hide desktop-only tabs (`Keybinds`, `Directories`) and desktop-only controls (`Title Bar`, `OpenFolderButton`) when `isMobile` / Android.

---

## 3. Phase 2 Implementation Work Packages

### WP-GUI-1: Global Mobile Foundation (Safe Area, Mantine CSS, Touch Tooltips, I18n)
**Goal:** Fix all cross-cutting visual/touch bugs affecting every screen.
- **Target Files:**
  - [src/styles/global.css](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/styles/global.css)
  - [src/index.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/index.tsx) / [src/styles/theme.ts](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/styles/theme.ts)
  - [src/routes/__root.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/routes/__root.tsx)
  - `src/locales/en/translation.json` & `src/locales/it/translation.json` (and any hardcoded strings in components)
- **Changes:**
  1. Add `--sat: env(safe-area-inset-top, 0px)` / `--sab: env(safe-area-inset-bottom, 0px)` padding to the mobile app shell so boards, titles, and headers never collide with the Android status bar.
  2. Fix Mantine `Input` `leftSection` padding, `NumberInput` right-section width/padding, and `Slider` mark positioning (`transform: translateX(-50%)` / proper `left` percentage) in global CSS so icons and slider labels never overlap.
  3. Disable hover-only `<Tooltip>` popups on touch devices (`@media (hover: none)` or global Mantine `Tooltip` default props / wrapper) so tooltips never stick open after tapping.
  4. Replace hardcoded Italian strings (`"Schede"`, `"Analisi"`, `"Mosse"`, `"Nessuna mossa"`, `"Fisica del Pendolo..."`, `"Modalità Interfaccia..."`, etc.) and raw `"Tab.NewTab"` key with proper `react-i18next` keys.
- **Verification (LDPlayer):** Check `Select` inputs, `Slider` marks, `NumberInput` fields, status bar clearance, and tap nav icons in both `1280x720` and `720x1280` to confirm zero stuck tooltips and zero overlapping text.

### WP-GUI-2: Mobile Navigation Shell, Drawer & Tab Switcher
**Goal:** Make tab management clean and overlap-free in both Landscape and Portrait.
- **Target Files:**
  - [src/components/tabs/BoardsPage.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/tabs/BoardsPage.tsx)
  - [src/components/tabs/BoardsPage.module.css](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/tabs/BoardsPage.module.css)
  - [src/components/TopBar.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/TopBar.tsx)
  - [src/components/Sidebar.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/Sidebar.tsx)
  - [src/components/common/OpenFolderButton.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/common/OpenFolderButton.tsx)
- **Changes:**
  1. Remove the floating top-right `☰` button that overlaps cards/controls; replace with a slim, safe-area-aware mobile header strip (when on Board/Tabs) containing the Drawer/Tab-list trigger, current tab title, and `+` New Tab button in both Landscape and Portrait.
  2. Fix the Landscape Drawer to include `+` New Tab, localized `"Tabs"` header, and proper `"New Tab"` label.
  3. Hide `OpenFolderButton` on Android (`isAndroid` / `platform() === "android"`) across `FilesPage`, `EnginesPage`, `AddEngine`, and `CoachSetupDialog`.
- **Verification (LDPlayer):** Open Drawer in Landscape, create/switch/close tabs in both Portrait & Landscape, verify zero overlap on `NewTabHome` and Board headers.

### WP-GUI-3: Board Analysis Mobile Redesign (`BoardAnalysis` + `SidePanel`)
**Goal:** Fix the broken `"Mosse"` tab and replace triple-nested desktop panels with a clean mobile-first Analysis UI.
- **Target Files:**
  - [src/components/boards/BoardAnalysis.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/BoardAnalysis.tsx)
  - [src/components/boards/EvalBar.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/EvalBar.tsx)
  - [src/components/panels/analysis/AnalysisPanel.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/panels/analysis/AnalysisPanel.tsx)
  - [src/components/panels/analysis/BestMoves.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/panels/analysis/BestMoves.tsx)
  - [src/components/panels/database/DatabasePanel.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/panels/database/DatabasePanel.tsx)
  - [src/components/panels/info/InfoPanel.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/panels/info/InfoPanel.tsx)
  - [src/components/panels/info/FenInput.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/panels/info/FenInput.tsx)
- **Changes:**
  1. Fix the blank `"Mosse"` tab so move notation & `MoveControls` render reliably.
  2. On mobile (`isMobile`), flatten the 3-level panel hierarchy into a single scrollable top tab bar (`Moves`, `Engine`, `Database`, `Report`, `Annotate`, `Info`) with full-width content and a persistent bottom `MoveControls` bar (`<< < > >>`).
  3. Make `CoachBubble` in `Analysis` a compact collapsible chip/banner so it doesn't push `InfoPanel` / `PGN` off-screen.
  4. Fix `FenInput` (`ImportImageButton` right/left spacing), `DatabasePanel` (`Local | Lichess All | Lichess Masters` no longer clipped), `BestMoves` pill layout, and `EvalBar` width (`28px` container alignment).
- **Verification (LDPlayer):** Open Analysis Board in Landscape & Portrait; cycle through every tab (`Moves`, `Engine`, `Database`, `Report`, `Annotate`, `Info`) and verify all content is visible, scrollable, and unclipped.

### WP-GUI-4: Play Chess & Coach Mode Mobile Redesign
**Goal:** Make `Play Chess` setup usable in Portrait and polish `CoachSetupDialog` + `BoardCoach`.
- **Target Files:**
  - [src/components/boards/BoardGame.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/BoardGame.tsx)
  - [src/components/boards/OpponentForm.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/boards/OpponentForm.tsx)
  - [src/components/coach/CoachBubble.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/coach/CoachBubble.tsx)
  - [src/coach/ui/CoachSetupDialog.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/coach/ui/CoachSetupDialog.tsx)
  - [src/coach/ui/BoardCoach.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/coach/ui/BoardCoach.tsx)
  - [src/coach/ui/CoachPanel.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/coach/ui/CoachPanel.tsx)
  - [src/coach/ui/EngineNoticeOverlay.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/coach/ui/EngineNoticeOverlay.tsx)
- **Changes:**
  1. In `BoardGame` Portrait: collapse/hide `CoachBubble` during pre-game setup (or show a slim 1-line tip) and stack `White` / `Black` `OpponentForm` vertically inside a scrollable container above `Start game`.
  2. In `CoachSetupDialog`: stack `Color` and `Assist Mode` (`Modalità di Assistenza`) vertically on mobile so `"Assistita"` is not clipped; localize all strings via i18n; hide `"Cartella Pack"` on Android.
  3. In `EngineNoticeOverlay`: fix close `X` icon contrast on the orange alert banner.
  4. In `BoardCoach`: apply top safe-area clearance so `GothamChess (1400)` never overlaps the status bar.
- **Verification (LDPlayer):** Open `Play Chess` and `Play with Coach` in Portrait (`720x1280`) and Landscape (`1280x720`), verify all opponent/coach controls are reachable and unclipped.

### WP-GUI-5: Puzzles Mobile Polish
**Goal:** Fix safe-area, input overlap, empty space, and i18n in Puzzles.
- **Target Files:**
  - [src/components/puzzles/Puzzles.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/puzzles/Puzzles.tsx)
  - [src/components/puzzles/PuzzleBoard.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/puzzles/PuzzleBoard.tsx)
  - [src/components/puzzles/AddPuzzle.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/puzzles/AddPuzzle.tsx)
- **Changes:**
  1. Apply top safe-area padding above `PuzzleBoard`.
  2. Collapse the empty comment box in Puzzles `"Moves"` tab when no comment/description exists.
  3. Localize `"Mosse"` / `"Nessuna mossa"` and make `AddPuzzle` mobile-friendly (`fullScreen` / sheet).
- **Verification (LDPlayer):** Open `Puzzles` in Portrait & Landscape, switch between `Puzzle` and `Moves`, open `AddPuzzle`.

### WP-GUI-6: Engines & Databases Pages + Detail Views
**Goal:** Clean up Engines, Databases, and their detail/add views for mobile.
- **Target Files:**
  - [src/components/engines/EnginesPage.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/engines/EnginesPage.tsx)
  - [src/components/engines/AddEngine.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/engines/AddEngine.tsx)
  - [src/components/databases/DatabasesPage.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/DatabasesPage.tsx)
  - [src/components/databases/AddDatabase.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/AddDatabase.tsx)
  - [src/components/databases/GridLayout.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/databases/GridLayout.tsx)
  - [src/components/common/ProgressButton.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/common/ProgressButton.tsx)
- **Changes:**
  1. Add page `<Title>` header to `DatabasesPage` matching `EnginesPage` and `FilesPage`.
  2. In `EnginesPage` detail view: stack image dropzone above `Name`/`Version`/`ELO` on narrow screens, wrap action buttons cleanly (`2x2` grid on mobile), fix `ELO ??` fallback display.
  3. In `AddEngine`: on Android, hide or replace the empty `Download` tab with a clear bundled/local engine note, localize `"Motori Umani & Bot"`, make modal mobile-sheet sized.
  4. In `AddDatabase`: use mobile sheet / full-screen modal instead of small centered `mah={500}` box; fix `GridLayout` portrait stacking and `ProgressButton` stuck download state.
- **Verification (LDPlayer):** Open `Engines`, `EngineDetail`, `AddEngine`, `Databases`, `AddDatabase` in Portrait & Landscape.

### WP-GUI-7: Accounts, Files & Modals Mobile Sheet Overhaul
**Goal:** Ensure Files navigation, Accounts, and Import modals work seamlessly on touch screens.
- **Target Files:**
  - [src/components/accounts/AccountsPage.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/accounts/AccountsPage.tsx)
  - [src/components/accounts/AccountModal.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/accounts/AccountModal.tsx) (or `AddAccount` modal in `accounts/`)
  - [src/components/files/FilesPage.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/files/FilesPage.tsx)
  - [src/components/tabs/ImportModal.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/tabs/ImportModal.tsx)
- **Changes:**
  1. Add mobile folder back-navigation button in `FilesPage` when inside subdirectories.
  2. Fix `AccountsPage` portrait card stacking and make `Add Account` / `ImportModal` mobile-sheet friendly.
- **Verification (LDPlayer):** Test `User` -> `Add Account`, `Files` folder navigation, and `Import Game` in Portrait & Landscape.

### WP-GUI-8: Settings Mobile Cleanup
**Goal:** Remove irrelevant desktop settings and fix broken mobile layouts in `SettingsPage`.
- **Target Files:**
  - [src/components/settings/SettingsPage.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/settings/SettingsPage.tsx)
  - [src/components/settings/PiecesSelect.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/settings/PiecesSelect.tsx)
  - [src/components/settings/FontSizeSlider.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/settings/FontSizeSlider.tsx)
  - [src/components/settings/UiModeToggle.tsx](file:///c:/Users/passo/OneDrive/Desktop/PROJECTS/chesscom_clone/src/components/settings/UiModeToggle.tsx)
- **Changes:**
  1. On Android/mobile, hide `Keybinds` and `Directories` tabs and hide desktop-only `Title Bar` setting.
  2. In `PiecesSelect`: stack label, piece preview row, and dropdown vertically on narrow screens so `Staunty` is never clipped and the label never wraps 1 word per line.
  3. In `UiModeToggle`: stack or widen control on narrow screens so `"Base (Vanilla)"` / `"Avanzata"` is never clipped, and localize strings via i18n.
  4. Verify `FontSizeSlider` marks render evenly across the track after `WP-GUI-1` CSS fix.
- **Verification (LDPlayer):** Inspect every visible `Settings` tab (`Board`, `Inputs`, `Anarchy`, `Appearance`, `Sound`, `Repertoire`, `Privacy`) in Portrait & Landscape.

---

## 4. Phase 2 Execution & Verification Loop

For each Work Package (`WP-GUI-1` → `WP-GUI-8`):
1. Implement the changes in `src/` cleanly without touching `src-tauri/` unless required.
2. Run `npx tsc --noEmit` (or `pnpm build` frontend check) to ensure zero TypeScript/bundle errors.
3. Provide the exact Android build command to the user to rebuild/install the APK on LDPlayer (per user preference for slow builds).
4. Capture fresh LDPlayer screenshots in both `1280x720` (Landscape) and `720x1280` (Portrait) + check `logcat`, repeating fixes until zero structural UI defects remain.
