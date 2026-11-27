import { z } from "zod";

export const moodSchema = z.enum([
  "neutral",
  "happy",
  "thinking",
  "worried",
  "surprised",
  "proud",
]);

export type Mood = z.infer<typeof moodSchema>;

export const commentaryEventSchema = z.enum([
  "game_start",
  "opening_recognized",
  "move_brilliant",
  "move_great",
  "move_best",
  "move_good",
  "move_book",
  "move_inaccuracy",
  "move_mistake",
  "move_blunder",
  "move_miss",
  "sacrifice_rook",
  "bot_threat",
  "hint_used",
  "takeback_used",
  "eval_swing",
  "phase_change",
  "long_think",
  "game_win",
  "game_loss",
  "game_draw",
  "idle",
]);

export type CommentaryEvent = z.infer<typeof commentaryEventSchema>;

export const assistanceLevelSchema = z.enum(["challenge", "friendly", "assisted"]);

export type AssistanceLevel = z.infer<typeof assistanceLevelSchema>;

export const styleProfileSchema = z.object({
  aggression: z.number().min(0).max(1),
  riskTaking: z.number().min(0).max(1),
  solidity: z.number().min(0).max(1),
  simplification: z.number().min(0).max(1),
  trickiness: z.number().min(0).max(1),
  tempo: z.number().min(0).max(1),
  consistency: z.number().min(0).max(1),
});

export type StyleProfile = z.infer<typeof styleProfileSchema>;

export const lineTemplateSchema = z.object({
  text: z.string().min(1),
  mood: moodSchema.optional(),
  minLevel: z.enum(["friendly", "assisted"]).optional(),
});

export type LineTemplate = z.infer<typeof lineTemplateSchema>;

export const voicePackSchema = z.object({
  lang: z.enum(["it", "en"]),
  lines: z.record(commentaryEventSchema, z.array(lineTemplateSchema).optional()),
});

export type VoicePack = z.infer<typeof voicePackSchema>;

export const coachAvatarSchema = z.object({
  kind: z.enum(["svg", "image", "dataUrl"]),
  src: z.string().min(1),
  moods: z.record(moodSchema, z.string()).optional(),
});

export type CoachAvatar = z.infer<typeof coachAvatarSchema>;

export const coachEloSchema = z
  .object({
    min: z.number().int().min(100).max(3500),
    max: z.number().int().min(100).max(3500),
    default: z.number().int().min(100).max(3500),
  })
  .refine((data) => data.min <= data.default && data.default <= data.max, {
    message: "default Elo must be between min and max",
  });

export type CoachElo = z.infer<typeof coachEloSchema>;

export const openingLineSchema = z.object({
  name: z.string().min(1),
  moves: z.array(z.string().min(1)),
  weight: z.number().positive().optional(),
});

export type OpeningLine = z.infer<typeof openingLineSchema>;

export const coachOpeningsSchema = z.object({
  asWhite: z.array(z.string()).optional(),
  asBlack: z.record(z.string(), z.array(z.string())).optional(),
  asWhiteLines: z.array(openingLineSchema).optional(),
  asBlackLines: z.record(z.string(), z.array(openingLineSchema)).optional(),
});

export type CoachOpenings = z.infer<typeof coachOpeningsSchema>;

export const coachTtsSchema = z.object({
  enabled: z.boolean(),
  rate: z.number().min(0.5).max(2),
  pitch: z.number().min(0.5).max(2),
});

export type CoachTts = z.infer<typeof coachTtsSchema>;

export const coachPersonaSchema = z.object({
  id: z
    .string()
    .regex(/^[a-z0-9_-]+$/i, "id must contain only alphanumeric characters, dashes, or underscores"),
  displayName: z.string().min(1),
  subtitle: z.string().optional(),
  badge: z.string().optional(),
  tagline: z.string().min(1),
  tags: z.array(z.string()),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i, "accent must be a valid hex color like #3b82f6"),
  avatar: coachAvatarSchema,
  style: styleProfileSchema,
  elo: coachEloSchema,
  openings: coachOpeningsSchema.optional(),
  voices: z.array(voicePackSchema).min(1, "at least one voice pack is required"),
  tts: coachTtsSchema.optional(),
  /** Optional preferred local engine family for automatic bot selection */
  preferredEngine: z.enum(["auto", "maia", "stockfish"]).optional(),
  /** Optional local audio files relative to appDataDir/coaches/ */
  customAudio: z.record(commentaryEventSchema, z.array(z.string()).optional()).optional(),
  isCustom: z.boolean().optional(),
});

export type CoachPersona = z.infer<typeof coachPersonaSchema>;
