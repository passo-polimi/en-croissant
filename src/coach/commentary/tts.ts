/**
 * System Speech Synthesis (TTS) wrapper for coach commentary.
 * Completely optional, uses local browser voices, zero cloud requests.
 */
export class CoachTTS {
  private enabled: boolean = false;
  private currentUtterance: SpeechSynthesisUtterance | null = null;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stop();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public speak(text: string, lang: "it" | "en" = "it", rate: number = 1.0): void {
    if (!this.enabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === "it" ? "it-IT" : "en-US";
    utterance.rate = Math.max(0.7, Math.min(1.5, rate));
    utterance.pitch = 1.0;

    // Try finding matching system voice
    const voices = window.speechSynthesis.getVoices();
    const targetPrefix = lang === "it" ? "it" : "en";
    const matchingVoice = voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));
    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    this.currentUtterance = utterance;
    window.speechSynthesis.speak(utterance);
  }

  public stop(): void {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      this.currentUtterance = null;
    }
  }
}

export const coachTTS = new CoachTTS();
