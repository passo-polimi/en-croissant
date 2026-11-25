/**
 * Local Speech Synthesis (TTS) + optional local custom audio file player for coach commentary.
 * Zero cloud requests: uses local OS voices or user-supplied local audio files.
 */
export class CoachTTS {
  private enabled: boolean = false;
  private currentAudio: HTMLAudioElement | null = null;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stop();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public speak(
    text: string,
    lang: "it" | "en" = "it",
    rate: number = 1.0,
    customAudioUrls?: string[]
  ): void {
    if (!this.enabled || typeof window === "undefined") {
      return;
    }

    this.stop();

    if (customAudioUrls && customAudioUrls.length > 0 && typeof Audio !== "undefined") {
      const pick = customAudioUrls[Math.floor(Math.random() * customAudioUrls.length)];
      if (pick) {
        try {
          const audio = new Audio(pick);
          this.currentAudio = audio;
          audio.play().catch(() => {
            this.speakWithSystemTts(text, lang, rate);
          });
          return;
        } catch {
          // Fall through to system speech
        }
      }
    }

    this.speakWithSystemTts(text, lang, rate);
  }

  private speakWithSystemTts(text: string, lang: "it" | "en", rate: number): void {
    if (!("speechSynthesis" in window)) return;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === "it" ? "it-IT" : "en-US";
    utterance.rate = Math.max(0.7, Math.min(1.5, rate));
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const targetPrefix = lang === "it" ? "it" : "en";
    const matchingVoice = voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));
    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    window.speechSynthesis.speak(utterance);
  }

  public stop(): void {
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.currentAudio = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }
}

export const coachTTS = new CoachTTS();
