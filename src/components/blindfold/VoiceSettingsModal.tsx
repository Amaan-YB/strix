/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Volume2, Mic, Sliders, Play, RotateCcw } from 'lucide-react';
import { speechService, VoiceSettings, DEFAULT_VOICE_SETTINGS } from '../../services/speechService';

interface VoiceSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSettingsChanged?: (settings: VoiceSettings) => void;
}

export const VoiceSettingsModal: React.FC<VoiceSettingsModalProps> = ({
  isOpen,
  onClose,
  onSettingsChanged,
}) => {
  const [settings, setSettings] = useState<VoiceSettings>(speechService.getSettings());
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [testPlaying, setTestPlaying] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSettings(speechService.getSettings());
      const loaded = speechService.getVoices();
      setVoices(loaded);

      // Handle async voice loading
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = () => {
          setVoices(speechService.getVoices());
        };
      }
    }
  }, [isOpen]);

  const handleChange = (key: keyof VoiceSettings, value: any) => {
    const updated = { ...settings, [key]: value };
    setSettings(updated);
    speechService.saveSettings({ [key]: value });
    if (onSettingsChanged) onSettingsChanged(updated);
  };

  const handleReset = () => {
    setSettings(DEFAULT_VOICE_SETTINGS);
    speechService.saveSettings(DEFAULT_VOICE_SETTINGS);
    if (onSettingsChanged) onSettingsChanged(DEFAULT_VOICE_SETTINGS);
  };

  const handleTestVoice = async () => {
    if (testPlaying) return;
    setTestPlaying(true);
    await speechService.speak(
      'Knight to f3, check! Mikhail Tal awaits your next move.'
    );
    setTestPlaying(false);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="w-full max-w-md bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-2xl p-6 shadow-2xl relative"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[var(--accent-subtle)] text-[var(--accent)]">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Voice & Audio Settings
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Configure speech synthesis, recognition, and sound effects
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form Content */}
          <div className="mt-5 space-y-4">
            {/* Speech Announcements Toggle */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
              <div className="flex items-center gap-2.5">
                <Volume2 className="w-4 h-4 text-[var(--accent)]" />
                <div>
                  <span className="text-xs font-medium text-[var(--text-primary)] block">
                    Speech Narration
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Announce bot moves, checks, and game status
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(e) => handleChange('enabled', e.target.checked)}
                className="w-4 h-4 rounded text-[var(--accent)] focus:ring-[var(--accent)] cursor-pointer"
              />
            </div>

            {/* Continuous Listening Toggle */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
              <div className="flex items-center gap-2.5">
                <Mic className="w-4 h-4 text-[var(--accent)]" />
                <div>
                  <span className="text-xs font-medium text-[var(--text-primary)] block">
                    Auto-Listen On Your Turn
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Automatically open microphone when it is your move
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.continuousListening}
                onChange={(e) => handleChange('continuousListening', e.target.checked)}
                className="w-4 h-4 rounded text-[var(--accent)] focus:ring-[var(--accent)] cursor-pointer"
              />
            </div>

            {/* Sound effects */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
              <div>
                <span className="text-xs font-medium text-[var(--text-primary)] block">
                  Chess Audio Cues
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Play acoustic moves, captures, and turn chime
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.soundEffects}
                onChange={(e) => handleChange('soundEffects', e.target.checked)}
                className="w-4 h-4 rounded text-[var(--accent)] focus:ring-[var(--accent)] cursor-pointer"
              />
            </div>

            {/* Voice Dropdown */}
            {voices.length > 0 && (
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                  Spoken Voice
                </label>
                <select
                  value={settings.voiceURI}
                  onChange={(e) => handleChange('voiceURI', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                >
                  <option value="">Default System Voice</option>
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Speech Rate Slider */}
            <div>
              <div className="flex justify-between text-xs text-[var(--text-secondary)] mb-1">
                <span>Speech Speed</span>
                <span className="font-mono">{settings.rate.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min="0.75"
                max="1.4"
                step="0.05"
                value={settings.rate}
                onChange={(e) => handleChange('rate', parseFloat(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            {/* Volume Slider */}
            <div>
              <div className="flex justify-between text-xs text-[var(--text-secondary)] mb-1">
                <span>Speech Volume</span>
                <span className="font-mono">{Math.round(settings.volume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.05"
                value={settings.volume}
                onChange={(e) => handleChange('volume', parseFloat(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>
          </div>

          {/* Footer Controls */}
          <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between">
            <button
              onClick={handleReset}
              className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Defaults
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={handleTestVoice}
                disabled={testPlaying}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] transition-all cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 text-[var(--accent)]" />
                {testPlaying ? 'Speaking...' : 'Test Speech'}
              </button>

              <button
                onClick={onClose}
                className="px-4 py-1.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-xs font-medium shadow-md transition-all cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

