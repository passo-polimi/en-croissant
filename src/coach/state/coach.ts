import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { DEFAULT_COACH_ID } from "../personas/registry";
import type { AssistanceLevel, CoachPersona } from "../personas/types";

// Persisted Coach Setup Preferences
export const selectedCoachIdAtom = atomWithStorage<string>(
  "coach-selected-id",
  DEFAULT_COACH_ID
);

export const coachAssistanceLevelAtom = atomWithStorage<AssistanceLevel>(
  "coach-assistance-level",
  "friendly"
);

export const coachEloAtom = atomWithStorage<number>("coach-elo", 1400);

export const coachTtsEnabledAtom = atomWithStorage<boolean>(
  "coach-tts-enabled",
  false
);

export const coachLiveEvalAtom = atomWithStorage<boolean>(
  "coach-live-eval",
  true
);

// Runtime User Packs and Warnings
export const coachUserPacksAtom = atom<CoachPersona[]>([]);
export const coachUserPackWarningsAtom = atom<
  Array<{ file: string; error: string }>
>([]);

// Session stats during a coach game
export interface CoachSessionStats {
  hintsUsed: number;
  takebacksUsed: number;
  blundersGuarded: number;
  movesClassified: Record<string, number>;
  totalLoss: number;
}

export const initialCoachSessionStats: CoachSessionStats = {
  hintsUsed: 0,
  takebacksUsed: 0,
  blundersGuarded: 0,
  movesClassified: {
    best: 0,
    excellent: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  },
  totalLoss: 0,
};

export const coachSessionStatsAtom = atom<CoachSessionStats>(
  initialCoachSessionStats
);
