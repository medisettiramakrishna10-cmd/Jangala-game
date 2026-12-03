import { AudioSettings } from '../store/SaveSystem';

/**
 * Telugu speech synthesis & optional custom voice-recording playback manager.
 * Uses native Web Speech API Telugu voices (te-IN) when available and always
 * falls back gracefully to accurate Unicode Telugu subtitles.
 */
class TeluguDialogueVoice {
  private teluguVoice: SpeechSynthesisVoice | null = null;
  private customAudioClips = new Map<string, string>();
  private activeAudio: HTMLAudioElement | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => {
        const voices = window.speechSynthesis.getVoices();
        this.teluguVoice =
          voices.find((v) => v.lang.toLowerCase().startsWith('te')) ||
          voices.find((v) => v.lang.toLowerCase().includes('in')) ||
          null;
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }

  public registerCustomClip(key: string, file: File): string {
    const prev = this.customAudioClips.get(key);
    if (prev) URL.revokeObjectURL(prev);
    const url = URL.createObjectURL(file);
    this.customAudioClips.set(key, url);
    return url;
  }

  public hasCustomClip(key: string): boolean {
    return this.customAudioClips.has(key);
  }

  public speak(teluguText: string, settings: AudioSettings, clipKey?: string): void {
    if (!settings.speechEnabled || settings.master <= 0.01 || settings.dialogue <= 0.01) {
      return;
    }
    const volume = Math.min(1, settings.master * settings.dialogue);

    // Optional user-uploaded custom voice clip
    if (clipKey && this.customAudioClips.has(clipKey)) {
      if (this.activeAudio) {
        this.activeAudio.pause();
      }
      const audio = new Audio(this.customAudioClips.get(clipKey)!);
      audio.volume = volume;
      this.activeAudio = audio;
      void audio.play().catch(() => {});
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(teluguText);
      utter.lang = 'te-IN';
      if (this.teluguVoice) {
        utter.voice = this.teluguVoice;
      }
      utter.volume = volume;
      utter.rate = 0.98;
      utter.pitch = 1.02;
      window.speechSynthesis.speak(utter);
    } catch {
      // Fall back silently to on-screen Telugu subtitles
    }
  }

  public stop(): void {
    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }
}

export const teluguVoice = new TeluguDialogueVoice();
