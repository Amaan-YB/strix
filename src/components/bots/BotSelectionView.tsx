/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { BotProfile, TimeControlOption, PlayerColor } from '../../types/bot';
import { BOT_PROFILES, TIME_CONTROLS } from '../../services/botProfiles';
import { Swords, Zap, Shield, Sparkles, Brain, Clock, ChevronRight } from 'lucide-react';

interface BotSelectionViewProps {
  selectedBot: BotProfile;
  onSelectBot: (bot: BotProfile) => void;
  selectedColor: PlayerColor;
  onSelectColor: (color: PlayerColor) => void;
  selectedTimeControl: TimeControlOption;
  onSelectTimeControl: (tc: TimeControlOption) => void;
  onStartGame: () => void;
}

export const BotSelectionView: React.FC<BotSelectionViewProps> = ({
  selectedBot,
  onSelectBot,
  selectedColor,
  onSelectColor,
  selectedTimeControl,
  onSelectTimeControl,
  onStartGame,
}) => {
  return (
    <div className="max-w-6xl mx-auto space-y-8 py-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-r from-[var(--bg-secondary)] via-[var(--bg-card)] to-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--accent)]/15 border border-[var(--accent)]/30 text-xs font-semibold text-[var(--accent)]">
              <Sparkles className="w-3.5 h-3.5" />
              Real PGN Personalities
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
              Play vs Grandmaster AI Bots
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Challenge handcrafted chess opponents ranging from beginner to advanced. Each bot plays with its own distinct opening repertoire, tactical aggression, and playing style.
            </p>
          </div>

          <button
            onClick={onStartGame}
            className="px-6 py-3.5 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] font-bold text-base shadow-lg shadow-[var(--accent)]/25 hover:shadow-xl hover:shadow-[var(--accent)]/35 transition-all duration-200 flex items-center gap-2 cursor-pointer shrink-0 group"
          >
            <Swords className="w-5 h-5 group-hover:scale-110 transition-transform" />
            Play vs {selectedBot.name}
            <ChevronRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </div>

      {/* Main Bot Selection Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Brain className="w-5 h-5 text-[var(--accent)]" />
            Select Your Opponent
          </h2>
          <span className="text-xs text-[var(--text-muted)]">
            Elo Range: 650 – 1840
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {BOT_PROFILES.map((bot) => {
            const isSelected = selectedBot.id === bot.id;
            return (
              <motion.div
                key={bot.id}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onSelectBot(bot)}
                className={`relative rounded-2xl p-5 border cursor-pointer transition-all duration-200 flex flex-col justify-between ${
                  isSelected
                    ? 'bg-[var(--bg-card)] border-[var(--accent)] ring-2 ring-[var(--accent)]/30 shadow-xl'
                    : 'bg-[var(--bg-secondary)]/70 hover:bg-[var(--bg-card)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                }`}
              >
                {/* Bot Profile Header */}
                <div className="space-y-4">
                  <div className="flex items-center gap-3.5">
                    <div className="relative">
                      <img
                        src={bot.avatar}
                        alt={bot.name}
                        className="w-14 h-14 rounded-2xl object-cover border-2 border-[var(--border-subtle)] shadow-md"
                      />
                      <span className="absolute -bottom-1.5 -right-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--accent)]">
                        {bot.rating}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-bold text-base text-[var(--text-primary)] flex items-center gap-1.5">
                        {bot.name}
                        {isSelected && (
                          <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-pulse" />
                        )}
                      </h3>
                      <p className="text-xs text-[var(--text-muted)]">{bot.title}</p>
                    </div>
                  </div>

                  {/* Tagline */}
                  <p className="text-xs text-[var(--text-secondary)] italic leading-snug line-clamp-2">
                    &ldquo;{bot.tagline}&rdquo;
                  </p>

                  {/* Style Tags */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {bot.styleTags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-lg text-[10px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {/* Personality Bars */}
                  <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]/60 text-[11px]">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[var(--text-muted)]">
                        <span>Aggression</span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {Math.round(bot.personality.aggression * 100)}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-linear-to-r from-amber-500 to-rose-500"
                          style={{ width: `${bot.personality.aggression * 100}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[var(--text-muted)]">
                        <span>Tactical Sharpness</span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {Math.round(bot.personality.tacticalPreference * 100)}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-linear-to-r from-emerald-500 to-cyan-500"
                          style={{ width: `${bot.personality.tacticalPreference * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Selection Button */}
                <div className="pt-4 mt-3 border-t border-[var(--border-subtle)]/40 flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    {isSelected ? 'Ready to play' : 'Click to select'}
                  </span>
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      isSelected
                        ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                        : 'border border-[var(--border-strong)] text-transparent'
                    }`}
                  >
                    ✓
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Match Configuration Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-[var(--bg-secondary)]/50 rounded-2xl p-6 border border-[var(--border-subtle)]">
        {/* Play as Color */}
        <div className="space-y-3">
          <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] block">
            Your Side
          </label>
          <div className="grid grid-cols-3 gap-3">
            {[
              { id: 'white', label: 'White', desc: 'Moves first', icon: '♔' },
              { id: 'random', label: 'Random', desc: 'Fair coin toss', icon: '☯' },
              { id: 'black', label: 'Black', desc: 'Defend & counter', icon: '♚' },
            ].map((side) => {
              const active = selectedColor === side.id;
              return (
                <button
                  key={side.id}
                  onClick={() => onSelectColor(side.id as PlayerColor)}
                  className={`p-3.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                    active
                      ? 'bg-[var(--bg-card)] border-[var(--accent)] ring-1 ring-[var(--accent)] shadow-md'
                      : 'bg-[var(--bg-card)]/50 hover:bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="text-2xl leading-none">{side.icon}</span>
                  <span className="text-xs font-bold text-[var(--text-primary)]">{side.label}</span>
                  <span className="text-[10px] text-[var(--text-muted)]">{side.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Time Control */}
        <div className="space-y-3">
          <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] block">
            Time Control
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {TIME_CONTROLS.map((tc) => {
              const active = selectedTimeControl.id === tc.id;
              return (
                <button
                  key={tc.id}
                  onClick={() => onSelectTimeControl(tc)}
                  className={`p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${
                    active
                      ? 'bg-[var(--bg-card)] border-[var(--accent)] ring-1 ring-[var(--accent)] shadow-md'
                      : 'bg-[var(--bg-card)]/50 hover:bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Clock className="w-4 h-4 text-[var(--accent)]" />
                  <span className="text-xs font-bold text-[var(--text-primary)]">{tc.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected Bot Deep-Dive Repertoire Preview */}
      <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[var(--accent)]" />
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            {selectedBot.name}&rsquo;s Opening Repertoire & Tendencies
          </h3>
        </div>

        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {selectedBot.styleDescription}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1.5">
            <span className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider block">
              As White (Favorite Setups)
            </span>
            <ul className="text-xs text-[var(--text-primary)] space-y-1">
              {selectedBot.repertoireSummary.asWhite.map((rep, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
                  {rep}
                </li>
              ))}
            </ul>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1.5">
            <span className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider block">
              As Black (Counter-attacking Defenses)
            </span>
            <ul className="text-xs text-[var(--text-primary)] space-y-1">
              {selectedBot.repertoireSummary.asBlack.map((rep, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  {rep}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

