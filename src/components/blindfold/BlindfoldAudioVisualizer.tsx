/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { Mic, Volume2, Sparkles, AlertCircle, EyeOff, Eye, Radio } from 'lucide-react';
import { SpeechStatus } from '../../services/speechService';

interface BlindfoldAudioVisualizerProps {
  status: SpeechStatus;
  isSpeaking: boolean;
  transcript: string;
  interimTranscript: string;
  lastParsedFeedback: string | null;
  feedbackType: 'success' | 'error' | 'warning' | 'info';
  onToggleMic: () => void;
  isListening: boolean;
  showBoard?: boolean;
  onToggleShowBoard?: () => void;
}

export const BlindfoldAudioVisualizer: React.FC<BlindfoldAudioVisualizerProps> = ({
  status,
  isSpeaking,
  transcript,
  interimTranscript,
  lastParsedFeedback,
  feedbackType,
  onToggleMic,
  isListening,
  showBoard = false,
  onToggleShowBoard,
}) => {
  const isActivelyListening = isListening && status === 'listening';

  // Badge styling and status text
  let statusBadge = {
    text: 'Microphone Idle',
    color: 'bg-slate-800 text-slate-300 border-slate-700',
    icon: Mic,
    pulse: false,
  };

  if (isSpeaking) {
    statusBadge = {
      text: 'Announcing Move...',
      color: 'bg-violet-900/50 text-violet-300 border-violet-700/50',
      icon: Volume2,
      pulse: true,
    };
  } else if (status === 'processing') {
    statusBadge = {
      text: 'Processing Move...',
      color: 'bg-amber-900/50 text-amber-300 border-amber-700/50',
      icon: Sparkles,
      pulse: true,
    };
  } else if (isActivelyListening) {
    statusBadge = {
      text: 'Listening for Move...',
      color: 'bg-emerald-900/50 text-emerald-300 border-emerald-700/50',
      icon: Radio,
      pulse: true,
    };
  } else if (status === 'permission_denied') {
    statusBadge = {
      text: 'Microphone Blocked',
      color: 'bg-rose-900/50 text-rose-300 border-rose-700/50',
      icon: AlertCircle,
      pulse: false,
    };
  } else if (status === 'unsupported') {
    statusBadge = {
      text: 'Voice Recognition Unsupported',
      color: 'bg-amber-900/50 text-amber-300 border-amber-700/50',
      icon: AlertCircle,
      pulse: false,
    };
  }

  const BadgeIcon = statusBadge.icon;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-[var(--bg-card)] to-[var(--bg-secondary)] border border-[var(--border-subtle)] p-6 sm:p-8 flex flex-col items-center justify-center shadow-xl backdrop-blur-md">
      {/* Background ambient radial glow */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 pointer-events-none ${
          isSpeaking
            ? 'opacity-30 bg-[radial-gradient(circle_at_center,rgba(139,92,246,0.35)_0%,transparent_70%)]'
            : isActivelyListening
            ? 'opacity-30 bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.35)_0%,transparent_70%)]'
            : 'opacity-10 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.15)_0%,transparent_70%)]'
        }`}
      />

      {/* Top Blindfold Mode Pill & Toggle */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-6 z-10">
        {onToggleShowBoard && (
          <button
            onClick={onToggleShowBoard}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              showBoard
                ? 'bg-blue-500/15 text-blue-300 border-blue-500/35 hover:bg-blue-500/25'
                : 'bg-rose-500/10 text-rose-400 border-rose-500/25 hover:bg-rose-500/20'
            }`}
            title={showBoard ? 'Click to hide the chessboard (Blindfold mode)' : 'Click to show the chessboard'}
          >
            {showBoard ? (
              <>
                <EyeOff className="w-3.5 h-3.5 text-blue-400" />
                <span>Hide Board</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 text-rose-400" />
                <span>Show Board</span>
              </>
            )}
          </button>
        )}

        <span
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${statusBadge.color} transition-all`}
        >
          <BadgeIcon className={`w-3.5 h-3.5 ${statusBadge.pulse ? 'animate-pulse' : ''}`} />
          {statusBadge.text}
        </span>
      </div>

      {/* Central Visualizer Orbit & Mic Button */}
      <div className="relative my-4 flex items-center justify-center z-10">
        {/* Animated Concentric Waves */}
        {isActivelyListening && (
          <>
            <motion.div
              animate={{ scale: [1, 1.45, 1], opacity: [0.6, 0.1, 0.6] }}
              transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
              className="absolute w-36 h-36 rounded-full border border-emerald-500/30 bg-emerald-500/5 pointer-events-none"
            />
            <motion.div
              animate={{ scale: [1.1, 1.75, 1.1], opacity: [0.4, 0.05, 0.4] }}
              transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut', delay: 0.4 }}
              className="absolute w-44 h-44 rounded-full border border-emerald-400/20 pointer-events-none"
            />
          </>
        )}

        {isSpeaking && (
          <motion.div
            animate={{ scale: [1, 1.35, 1], opacity: [0.7, 0.2, 0.7] }}
            transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
            className="absolute w-36 h-36 rounded-full border border-violet-500/40 bg-violet-500/10 pointer-events-none"
          />
        )}

        {/* Center Mic Button */}
        <button
          onClick={onToggleMic}
          className={`relative z-20 w-24 h-24 rounded-full flex flex-col items-center justify-center transition-all duration-300 shadow-2xl cursor-pointer group select-none ${
            isActivelyListening
              ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/30 scale-105'
              : isSpeaking
              ? 'bg-gradient-to-br from-violet-600 to-purple-700 text-white shadow-violet-500/30'
              : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-strong)]'
          }`}
          title={isActivelyListening ? 'Click to pause microphone' : 'Click to activate microphone'}
          aria-label="Toggle voice listening"
        >
          <Mic className={`w-9 h-9 transition-transform group-hover:scale-110 ${isActivelyListening ? 'animate-bounce' : ''}`} />
          <span className="text-[10px] font-semibold mt-1 tracking-wider uppercase opacity-90">
            {isActivelyListening ? 'Listening' : 'Mic Off'}
          </span>
        </button>
      </div>

      {/* Simulated Audio Frequency Wave Bars */}
      <div className="flex items-center gap-1.5 h-10 my-4 z-10" aria-hidden="true">
        {[20, 45, 75, 30, 90, 60, 40, 85, 55, 35, 70, 25].map((height, i) => (
          <motion.div
            key={i}
            animate={{
              scaleY: isActivelyListening || isSpeaking ? [0.2, height / 100, 0.2] : 0.15,
            }}
            transition={{
              repeat: isActivelyListening || isSpeaking ? Infinity : 0,
              duration: 0.6 + (i % 5) * 0.15,
              ease: 'easeInOut',
              delay: (i % 4) * 0.1,
            }}
            className={`w-1.5 rounded-full transition-colors origin-bottom ${
              isSpeaking
                ? 'bg-violet-400'
                : isActivelyListening
                ? 'bg-emerald-400'
                : 'bg-slate-700/60'
            }`}
            style={{ height: '36px' }}
          />
        ))}
      </div>

      {/* Live Voice Speech Transcript Preview */}
      <div className="w-full max-w-lg mt-2 text-center z-10 min-h-[4rem] flex flex-col items-center justify-center">
        {(transcript || interimTranscript) ? (
          <div className="p-3 rounded-xl bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] w-full text-center">
            <span className="text-xs text-[var(--text-muted)] uppercase tracking-wider block mb-1">
              Heard Spoken Phrase
            </span>
            <p className="text-sm font-medium text-[var(--text-primary)] font-mono">
              "{transcript || interimTranscript}"
            </p>
          </div>
        ) : (
          <p className="text-xs text-[var(--text-muted)] italic">
            {isActivelyListening
              ? 'Speak naturally: "Pawn to e4", "Knight to f3", "e takes d5", or "Castle kingside"'
              : 'Microphone is currently paused. Click microphone or press Space to speak.'}
          </p>
        )}

        {/* Feedback Message (Move Confirmed, Illegal, or Command) */}
        {lastParsedFeedback && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            className={`mt-2.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
              feedbackType === 'success'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : feedbackType === 'error'
                ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                : feedbackType === 'warning'
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                : 'bg-blue-500/15 text-blue-300 border-blue-500/30'
            }`}
          >
            {lastParsedFeedback}
          </motion.div>
        )}
      </div>
    </div>
  );
};

