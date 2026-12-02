/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  EyeOff,
  Mic,
  Volume2,
  Clock,
  Swords,
  Shield,
  Bot,
  Sparkles,
  Sliders,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { BOT_PROFILES, TIME_CONTROLS } from '../../services/botProfiles';
import { BotProfile, TimeControlOption } from '../../types/bot';
import { speechService } from '../../services/speechService';

interface BlindfoldSetupViewProps {
  onStartGame: (bot: BotProfile, color: 'white' | 'black' | 'random', tc: TimeControlOption) => void;
  onOpenSettings: () => void;
}

export const BlindfoldSetupView: React.FC<BlindfoldSetupViewProps> = ({
  onStartGame,
  onOpenSettings,
}) => {
  const [selectedBot, setSelectedBot] = useState<BotProfile>(BOT_PROFILES[0]); // default Shelby or Kiefer
  const [selectedColor, setSelectedColor] = useState<'white' | 'black' | 'random'>('white');
  const [selectedTimeControl, setSelectedTimeControl] = useState<TimeControlOption>(TIME_CONTROLS[2]); // 10m Rapid
  const [testMicTranscript, setTestMicTranscript] = useState<string>('');
  const [isTestingMic, setIsTestingMic] = useState(false);

  const isSpeechSupported = speechService.isSpeechRecognitionSupported();

  const handleTestMic = () => {
    if (!isSpeechSupported) return;
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    setIsTestingMic(true);
    setTestMicTranscript('Listening... Speak a move (e.g., "Pawn to e4")');

    const recog = new SpeechRecognition();
    recog.lang = 'en-US';
    recog.onresult = (e: any) => {
      const text = e.results[0][0].transcript;
      setTestMicTranscript(`Heard: "${text}"`);
      setIsTestingMic(false);
    };
    recog.onerror = (e: any) => {
      setTestMicTranscript(`Mic error or not permitted: ${e.error}`);
      setIsTestingMic(false);
    };
    recog.onend = () => {
      setIsTestingMic(false);
    };
    try {
      recog.start();
    } catch {
      setIsTestingMic(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-6 space-y-8">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-violet-950/40 via-[var(--bg-card)] to-slate-900/40 border border-[var(--border-subtle)] p-6 sm:p-8 backdrop-blur-md">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-violet-500/15 text-violet-400">
                <EyeOff className="w-6 h-6" />
              </span>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-[var(--text-primary)]">
                Blindfold Chess Arena
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-xl">
              Play real-time chess with your eyes closed. Speak your moves naturally using voice commands while the physical chessboard remains strictly hidden.
            </p>
          </div>

          <button
            onClick={onOpenSettings}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Sliders className="w-4 h-4 text-[var(--accent)]" />
            Voice Settings
          </button>
        </div>

        {/* Compatibility Alert Banner if Web Speech is not supported */}
        {!isSpeechSupported && (
          <div className="mt-4 p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center gap-3 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
            <span>
              Your browser does not natively support Speech Recognition (e.g. Chrome, Edge, and Safari are recommended). You can still play blindfold chess using the fast typed input!
            </span>
          </div>
        )}
      </div>

      {/* Bot Selection Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-[var(--accent)]" />
            <h3 className="text-sm font-semibold text-[var(--text-primary)] uppercase tracking-wider">
              1. Choose Your AI Bot Opponent
            </h3>
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            5 Distinct Personalities
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {BOT_PROFILES.map((bot) => {
            const isSelected = selectedBot.id === bot.id;
            return (
              <button
                key={bot.id}
                onClick={() => setSelectedBot(bot)}
                className={`flex flex-col items-center text-center p-4 rounded-2xl border transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--accent-subtle)] border-[var(--accent)] shadow-lg ring-1 ring-[var(--accent)]'
                    : 'bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border-[var(--border-subtle)]'
                }`}
              >
                <div className="relative mb-2">
                  <img
                    src={bot.avatar}
                    alt={bot.name}
                    className="w-16 h-16 rounded-full object-cover border-2 border-[var(--border-subtle)]"
                  />
                  {isSelected && (
                    <div className="absolute -bottom-1 -right-1 p-0.5 rounded-full bg-[var(--accent)] text-black">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                  )}
                </div>
                <h4 className="text-xs font-bold text-[var(--text-primary)]">{bot.name}</h4>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--accent)]">
                    {bot.rating} Elo
                  </span>
                </div>
                <p className="text-[10px] text-[var(--text-muted)] mt-1.5 line-clamp-2 leading-tight">
                  {bot.tagline}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Game Options: Color & Time Control */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Playing Color */}
        <div className="space-y-3 p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <Swords className="w-4 h-4 text-[var(--accent)]" />
            <h3 className="text-sm font-semibold text-[var(--text-primary)] uppercase tracking-wider">
              2. Select Your Color
            </h3>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'white', label: 'White', desc: 'Move 1st' },
              { id: 'random', label: 'Random', desc: '50/50 chance' },
              { id: 'black', label: 'Black', desc: 'Move 2nd' },
            ].map((col) => {
              const isSelected = selectedColor === col.id;
              return (
                <button
                  key={col.id}
                  onClick={() => setSelectedColor(col.id as any)}
                  className={`py-3 px-2 rounded-xl text-center border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-[var(--accent)] font-semibold shadow-md'
                      : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  <span className="text-xs block font-bold">{col.label}</span>
                  <span
                    className={`text-[10px] block mt-0.5 ${
                      isSelected ? 'text-white/80' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {col.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Time Control */}
        <div className="space-y-3 p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[var(--accent)]" />
            <h3 className="text-sm font-semibold text-[var(--text-primary)] uppercase tracking-wider">
              3. Time Control
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {TIME_CONTROLS.map((tc) => {
              const isSelected = selectedTimeControl.id === tc.id;
              return (
                <button
                  key={tc.id}
                  onClick={() => setSelectedTimeControl(tc)}
                  className={`py-2.5 px-3 rounded-xl text-left border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-[var(--accent)] font-semibold shadow-md'
                      : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  <span className="text-xs block font-bold">{tc.label}</span>
                  <span
                    className={`text-[10px] block ${
                      isSelected ? 'text-white/80' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {tc.minutes === 0 ? 'Casual Practice' : `${tc.minutes} min per side`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mic Quick Test & Enter Arena Button */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button
            onClick={handleTestMic}
            disabled={isTestingMic || !isSpeechSupported}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] transition-all cursor-pointer disabled:opacity-50"
          >
            <Mic className={`w-4 h-4 ${isTestingMic ? 'text-emerald-400 animate-pulse' : 'text-[var(--accent)]'}`} />
            {isTestingMic ? 'Listening...' : 'Test Microphone'}
          </button>
          {testMicTranscript && (
            <span className="text-xs text-[var(--text-secondary)] italic truncate max-w-xs">
              {testMicTranscript}
            </span>
          )}
        </div>

        <button
          onClick={() => onStartGame(selectedBot, selectedColor, selectedTimeControl)}
          className="w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-semibold text-sm shadow-xl shadow-emerald-500/25 transition-all cursor-pointer transform hover:scale-[1.02]"
        >
          <EyeOff className="w-4 h-4" />
          Enter Blindfold Match
        </button>
      </div>
    </div>
  );
};

