import type { CoachPersona, CommentaryEvent, Mood } from "../personas/types";

export interface CommentaryContext {
  event: CommentaryEvent;
  lang?: "it" | "en";
  placeholders?: {
    move?: string;
    best?: string;
    loss?: number | string;
    opening?: string;
    square?: string;
    coach?: string;
    player?: string;
    score?: string;
  };
}

export interface CommentaryOutput {
  text: string;
  mood: Mood;
  template: string;
}

export class CommentaryEngine {
  private historyBuffer: string[] = [];
  private maxBufferSize: number = 8;

  constructor(maxBufferSize: number = 8) {
    this.maxBufferSize = maxBufferSize;
  }

  /**
   * Clears the anti-repetition history.
   */
  public reset(): void {
    this.historyBuffer = [];
  }

  /**
   * Generates a commentary line for a given coach and context.
   */
  public generate(coach: CoachPersona, context: CommentaryContext): CommentaryOutput {
    const lang = context.lang ?? "it";
    const event = context.event;

    // Get lines for this event from persona voice pack
    const voicePack =
      coach.voices.find((v) => v.lang === lang) ?? coach.voices[0];

    const templates =
      voicePack?.lines[event] ?? voicePack?.lines.idle ?? [{ text: "..." }];

    // Filter out templates that were recently used
    let availableTemplates = templates.filter(
      (tpl) => !this.historyBuffer.includes(tpl.text)
    );

    // If all candidate lines were used, fallback to all templates
    if (availableTemplates.length === 0) {
      availableTemplates = templates;
    }

    // Pick a line
    const selectedTemplate =
      availableTemplates[Math.floor(Math.random() * availableTemplates.length)] ??
      templates[0] ??
      { text: "..." };

    // Update anti-repetition buffer
    this.historyBuffer.push(selectedTemplate.text);
    if (this.historyBuffer.length > this.maxBufferSize) {
      this.historyBuffer.shift();
    }

    // Interpolate placeholders
    const text = this.interpolate(selectedTemplate.text, {
      coach: coach.displayName,
      player: "Tu",
      ...context.placeholders,
    });

    // Determine appropriate mood: prioritize template mood if specified
    const mood = selectedTemplate.mood ?? this.determineMood(event, coach);

    return {
      text,
      mood,
      template: selectedTemplate.text,
    };
  }

  /**
   * Interpolates `{key}` placeholders in a template string.
   */
  public interpolate(
    template: string,
    placeholders: Record<string, string | number | undefined> = {}
  ): string {
    return template.replace(/\{(\w+)\}/g, (match, key) => {
      const val = placeholders[key];
      return val !== undefined ? String(val) : match;
    });
  }

  /**
   * Maps an event to a mood tailored to the coach's personality.
   */
  public determineMood(event: CommentaryEvent, coach: CoachPersona): Mood {
    switch (event) {
      case "game_start":
        return "happy";

      case "move_brilliant":
      case "sacrifice_rook":
        return "surprised";

      case "move_great":
      case "move_best":
      case "move_good":
      case "move_book":
        return coach.id === "aurelio" ? "proud" : "happy";

      case "move_inaccuracy":
      case "long_think":
        return "thinking";

      case "move_mistake":
      case "move_miss":
        return coach.id === "lampo" || coach.id === "gothamchess" ? "surprised" : "worried";

      case "move_blunder":
        return "worried";

      case "bot_threat":
      case "hint_used":
      case "eval_swing":
      case "phase_change":
        return "thinking";

      case "game_win":
        return "proud";

      case "game_loss":
        return "proud";

      case "game_draw":
      case "takeback_used":
      case "opening_recognized":
      case "idle":
      default:
        return "neutral";
    }
  }
}

export const defaultCommentaryEngine = new CommentaryEngine();
