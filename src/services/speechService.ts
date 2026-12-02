/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface VoiceSettings {
  enabled: boolean;
  voiceURI: string;
  rate: number;
  pitch: number;
  volume: number;
  continuousListening: boolean;
  soundEffects: boolean;
}

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  enabled: true,
  voiceURI: '',
  rate: 1.0,
  pitch: 1.0,
  volume: 1.0,
  continuousListening: true,
  soundEffects: true,
};

export type SpeechStatus =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'speaking'
  | 'unsupported'
  | 'permission_denied'
  | 'error';

export interface SpeechLifecycleListener {
  onSpeechStart?: () => void;
  onSpeechEnd?: () => void;
}

class SpeechService {
  private settings: VoiceSettings = { ...DEFAULT_VOICE_SETTINGS };
  private audioContext: AudioContext | null = null;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private isSpeakingInternal = false;
  private isCooldownInternal = false;
  private cooldownTimeout: any = null;
  private listeners: Set<SpeechLifecycleListener> = new Set();

  constructor() {
    this.loadSavedSettings();
  }

  private loadSavedSettings() {
    try {
      const saved = localStorage.getItem('grandmaster_voice_settings');
      if (saved) {
        this.settings = { ...DEFAULT_VOICE_SETTINGS, ...JSON.parse(saved) };
      }
    } catch {
      // Fallback to defaults
    }
  }

  public saveSettings(newSettings: Partial<VoiceSettings>) {
    this.settings = { ...this.settings, ...newSettings };
    try {
      localStorage.setItem('grandmaster_voice_settings', JSON.stringify(this.settings));
    } catch {
      // ignore
    }
  }

  public getSettings(): VoiceSettings {
    return { ...this.settings };
  }

  public isSpeechRecognitionSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean(
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition
    );
  }

  public isSpeechSynthesisSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  }

  public getVoices(): SpeechSynthesisVoice[] {
    if (!this.isSpeechSynthesisSupported()) return [];
    const voices = window.speechSynthesis.getVoices();
    // Prioritize English voices
    return voices.filter((v) => v.lang.startsWith('en'));
  }

  public isCurrentlySpeaking(): boolean {
    return this.isSpeakingInternal || this.isCooldownInternal;
  }

  public isInCooldown(): boolean {
    return this.isCooldownInternal;
  }

  public registerListener(listener: SpeechLifecycleListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifySpeechStart() {
    this.listeners.forEach((listener) => {
      try {
        if (listener.onSpeechStart) listener.onSpeechStart();
      } catch (err) {
        console.warn('[SpeechService] Error in onSpeechStart listener:', err);
      }
    });
  }

  private notifySpeechEnd() {
    this.listeners.forEach((listener) => {
      try {
        if (listener.onSpeechEnd) listener.onSpeechEnd();
      } catch (err) {
        console.warn('[SpeechService] Error in onSpeechEnd listener:', err);
      }
    });
  }

  public stopSpeaking(): void {
    clearTimeout(this.cooldownTimeout);
    if (this.isSpeechSynthesisSupported()) {
      window.speechSynthesis.cancel();
    }
    const wasSpeaking = this.isSpeakingInternal || this.isCooldownInternal;
    this.isSpeakingInternal = false;
    this.isCooldownInternal = false;
    this.currentUtterance = null;
    if (wasSpeaking) {
      this.notifySpeechEnd();
    }
  }

  /**
   * Speak a message using SpeechSynthesis with customizable callback triggers.
   * Automatically pauses recognition beforehand and waits 650ms after speech finishes
   * to eliminate microphone self-feedback.
   */
  public speak(
    text: string,
    onStart?: () => void,
    onEnd?: () => void,
    onError?: () => void
  ): Promise<void> {
    return new Promise((resolve) => {
      if (!this.isSpeechSynthesisSupported() || !this.settings.enabled || !text.trim()) {
        if (onEnd) onEnd();
        resolve();
        return;
      }

      // Stop any pending speech
      clearTimeout(this.cooldownTimeout);
      if (this.isSpeechSynthesisSupported()) {
        window.speechSynthesis.cancel();
      }

      // Immediately flag that speech is beginning so recognition pauses before sound plays
      this.isSpeakingInternal = true;
      this.isCooldownInternal = false;
      this.notifySpeechStart();
      if (onStart) onStart();

      const utterance = new SpeechSynthesisUtterance(text);
      this.currentUtterance = utterance;

      // Apply settings
      utterance.rate = this.settings.rate;
      utterance.pitch = this.settings.pitch;
      utterance.volume = this.settings.volume;

      const voices = this.getVoices();
      if (this.settings.voiceURI) {
        const found = voices.find((v) => v.voiceURI === this.settings.voiceURI);
        if (found) utterance.voice = found;
      } else {
        const preferred = voices.find(
          (v) =>
            v.lang.startsWith('en') &&
            (v.name.includes('Google') ||
              v.name.includes('Natural') ||
              v.name.includes('Samantha') ||
              v.name.includes('David') ||
              v.name.includes('Daniel'))
        );
        if (preferred) utterance.voice = preferred;
      }

      let finished = false;
      let watchdogTimer: any = null;

      const finishSpeech = (err?: any) => {
        if (finished) return;
        finished = true;
        clearTimeout(watchdogTimer);
        this.isSpeakingInternal = false;
        this.currentUtterance = null;
        this.isCooldownInternal = true;
        clearTimeout(this.cooldownTimeout);
        this.cooldownTimeout = setTimeout(() => {
          this.isCooldownInternal = false;
          this.notifySpeechEnd();
          if (err && err.error !== 'interrupted' && err.error !== 'canceled') {
            console.warn('[SpeechService.speak error]:', err.error || err);
            if (onError) onError();
          }
          if (onEnd) onEnd();
          resolve();
        }, 500);
      };

      utterance.onstart = () => {
        this.isSpeakingInternal = true;
        this.isCooldownInternal = false;
      };

      utterance.onend = () => {
        finishSpeech();
      };

      utterance.onerror = (e) => {
        finishSpeech(e);
      };

      // Watchdog timeout to prevent Chromium SpeechSynthesis freeze
      const maxSpeechMs = Math.max(7000, text.length * 160);
      watchdogTimer = setTimeout(() => {
        if (!finished && this.isSpeakingInternal) {
          console.warn('[SpeechService] Watchdog triggered for speech completion');
          finishSpeech();
        }
      }, maxSpeechMs);

      window.speechSynthesis.speak(utterance);
    });
  }

  // Web Audio subtle synthesizers for moves & cues
  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioContext) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.audioContext = new AudioCtx();
      }
    }
    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch(() => {});
    }
    return this.audioContext;
  }

  public playMoveSound(): void {
    if (!this.settings.soundEffects) return;
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.08);

      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    } catch {
      // ignore
    }
  }

  public playCaptureSound(): void {
    if (!this.settings.soundEffects) return;
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.1);

      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } catch {
      // ignore
    }
  }

  public playCheckSound(): void {
    if (!this.settings.soundEffects) return;
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, now); // D5
      osc1.frequency.setValueAtTime(880, now + 0.08); // A5

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(587.33, now);
      osc2.frequency.setValueAtTime(880, now + 0.08);

      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.25);
      osc2.stop(now + 0.25);
    } catch {
      // ignore
    }
  }

  public playTurnSound(): void {
    if (!this.settings.soundEffects) return;
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.12); // E5

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.15);
    } catch {
      // ignore
    }
  }

  public playErrorSound(): void {
    if (!this.settings.soundEffects) return;
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.setValueAtTime(160, now + 0.08);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.18);
    } catch {
      // ignore
    }
  }
}

export const speechService = new SpeechService();
