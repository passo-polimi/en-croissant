import { atomWithStorage } from "jotai/utils";

export type UIThemeMode = "default" | "enhanced";

export const uiThemeModeAtom = atomWithStorage<UIThemeMode>(
  "ui-theme-mode",
  "enhanced",
  undefined,
  { getOnInit: true }
);

export const piecePendulumPhysicsAtom = atomWithStorage<boolean>(
  "piece-pendulum-physics",
  true,
  undefined,
  { getOnInit: true }
);
