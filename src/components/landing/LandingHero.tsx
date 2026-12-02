/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Sparkles,
  ArrowRight,
  Sliders,
  ShieldCheck,
  BrainCircuit,
  Zap,
  Target,
  ChevronRight,
  EyeOff,
} from 'lucide-react';
import { AnimatedCounter } from '../common/AnimatedCounter';
import { Chessboard } from '../chessboard/Chessboard';
import { useChessboard } from '../../context/ChessboardContext';
import { LiquidMetalButton } from '../ui/liquid-metal-button';
import heroAtmosphere from '../../assets/images/hero_chess_atmosphere_1793688050657.jpg';

interface LandingHeroProps {
  onExploreDashboard: () => void;
  onCustomizeBoard: () => void;
  onOpenCoachHub: () => void;
  onPlayChess?: () => void;
  onOpenBlindfold?: () => void;
}

export const LandingHero: React.FC<LandingHeroProps> = ({
  onExploreDashboard,
  onCustomizeBoard,
  onOpenCoachHub,
  onPlayChess,
  onOpenBlindfold,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const { preferences } = useChessboard();

  // Motion variants for staggered entrance
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: prefersReducedMotion ? 0 : 0.12,
        delayChildren: 0.1,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] as const },
    },
  };

  return (
    <div className="space-y-16 py-6 sm:py-10">
      {/* Hero Split Section */}
      <motion.section
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="relative rounded-3xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-2xl p-6 sm:p-10 lg:p-12"
      >
        {/* Subtle photo atmosphere overlay with contrast scrim */}
        <div className="absolute inset-0 pointer-events-none opacity-20 dark:opacity-25 mix-blend-luminosity">
          <img
            src={heroAtmosphere}
            alt="Chessboard tournament atmosphere"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--bg-card)] via-[var(--bg-card)]/90 to-transparent" />
        </div>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Hero Column */}
          <div className="lg:col-span-7 space-y-6">
            <motion.div variants={itemVariants} className="flex items-center gap-2">
              <span className="text-xs font-semibold tracking-wider uppercase text-[var(--accent)] font-mono">
                Artificial Intelligence · Grandmaster Pedagogy
              </span>
            </motion.div>

            <motion.h1
              variants={itemVariants}
              className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[var(--text-primary)] leading-[1.12]"
              style={{ textWrap: 'balance' }}
            >
              Personalized AI Chess Coaching, Engineered for Mastery.
            </motion.h1>

            <motion.p
              variants={itemVariants}
              className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-2xl"
            >
              Stop reviewing moves in isolation. Grandmaster AI pinpoints your cognitive blind spots, reconstructs missed candidate moves, and adapts its teaching style to your unique play profile.
            </motion.p>

            {/* Action Buttons */}
            <motion.div
              variants={itemVariants}
              className="flex flex-wrap items-center gap-3 pt-2"
            >
              <LiquidMetalButton
                label="Play Chess Arena"
                onClick={onPlayChess || onExploreDashboard}
                icon={<ArrowRight className="w-4 h-4 text-emerald-400" />}
              />

              {onOpenBlindfold && (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={onOpenBlindfold}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-violet-500/30 bg-violet-500/10 hover:bg-violet-500/20 text-violet-300 font-medium text-sm transition-all cursor-pointer shadow-lg"
                >
                  <EyeOff className="w-4 h-4 text-violet-400" />
                  <span>Blindfold Chess</span>
                </motion.button>
              )}

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={onExploreDashboard}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] text-[var(--text-primary)] font-medium text-sm transition-all cursor-pointer"
              >
                <span>Dashboard</span>
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={onCustomizeBoard}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] text-[var(--text-primary)] font-medium text-sm transition-all cursor-pointer"
              >
                <Sliders className="w-4 h-4 text-[var(--accent)]" />
                <span>Customize Board</span>
              </motion.button>
            </motion.div>

            {/* Unboxed Metadata Proof Strip */}
            <motion.div
              variants={itemVariants}
              className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] pt-4 border-t border-[var(--border-subtle)]"
            >
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Zero-Latency Move Analysis</span>
              </div>
              <span aria-hidden="true">·</span>
              <span>8 Artisan Board Finishes</span>
              <span aria-hidden="true">·</span>
              <span>4 Vector Piece Styles</span>
              <span aria-hidden="true">·</span>
              <span>7 System Themes</span>
            </motion.div>
          </div>

          {/* Right Hero Column: Interactive Board Preview Card */}
          <motion.div
            variants={itemVariants}
            className="lg:col-span-5 flex flex-col items-center justify-center"
          >
            <div className="w-full max-w-[420px] p-5 rounded-2xl bg-[var(--bg-surface)]/90 backdrop-blur-md border border-[var(--border-subtle)] shadow-2xl">
              <div className="flex items-center justify-between mb-3 px-1">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Tactical Board Preview
                </span>
                <span className="text-[11px] font-mono text-[var(--accent)]">
                  Live Customizer
                </span>
              </div>

              <Chessboard
                preferences={preferences}
                presetKey="italian"
                className="w-full"
              />

              <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                <span className="text-[var(--text-muted)] text-[11px]">
                  Board: {preferences.themeId.replace('_', ' ')}
                </span>
                <button
                  onClick={onCustomizeBoard}
                  className="text-[var(--accent)] hover:underline font-medium text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  Change Styles <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </motion.section>

      {/* Animated 4-Column KPI Strip */}
      <motion.section
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.3 }}
        className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6"
      >
        {[
          { label: 'Current Player Elo', value: 1842, prefix: '', suffix: '', kicker: '+124 Elo this month' },
          { label: 'Analyzed Games', value: 147, prefix: '', suffix: '', kicker: 'Across Rapid & Blitz' },
          { label: 'Average Move Accuracy', value: 89.4, decimals: 1, prefix: '', suffix: '%', kicker: 'Top 8% on server' },
          { label: 'Blunder Rate Reduction', value: 3.8, decimals: 1, prefix: '', suffix: 'x', kicker: 'Vs baseline play' },
        ].map((kpi, idx) => (
          <motion.div
            key={idx}
            variants={itemVariants}
            whileHover={{ y: -3 }}
            className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] transition-colors hover:border-[var(--border-strong)]"
          >
            <span className="text-xs font-medium text-[var(--text-muted)] block">
              {kpi.label}
            </span>
            <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-1.5 mb-1">
              <AnimatedCounter
                value={kpi.value}
                decimals={kpi.decimals || 0}
                prefix={kpi.prefix}
                suffix={kpi.suffix}
              />
            </div>
            <span className="text-[11px] text-[var(--accent)] font-medium">
              {kpi.kicker}
            </span>
          </motion.div>
        ))}
      </motion.section>

      {/* Feature Bento Grid with Staggered Entrance */}
      <motion.section
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
        className="space-y-6"
      >
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)] font-mono">
            Platform Pillars
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-1">
            Engineered for Continuous Tactical Growth
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: BrainCircuit,
              title: 'Adaptive Grandmaster Personas',
              desc: 'Select from analytical grandmasters: Alexei (deep positional strategy), Sofia (aggressive king hunts), or Magnus-inspired technical grinders.',
              action: onOpenCoachHub,
              actionLabel: 'Meet the Coaches',
            },
            {
              icon: Sliders,
              title: 'Artisan Chessboard Studio',
              desc: 'Switch between 8 board materials (Wood, Walnut, Marble, Emerald) and 4 vector piece sets with live custom square hex pickers.',
              action: onCustomizeBoard,
              actionLabel: 'Launch Studio',
            },
            {
              icon: Target,
              title: 'Cognitive Blunder Elimination',
              desc: 'Identifies recurring tactical flaws in your opening repertoire and builds automated review puzzles tailored to your specific losses.',
              action: onExploreDashboard,
              actionLabel: 'View Diagnostics',
            },
          ].map((feature, i) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={i}
                variants={itemVariants}
                whileHover={{ y: -4 }}
                className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--border-strong)] flex flex-col justify-between transition-all"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-[var(--accent)]/15 border border-[var(--accent)]/30 flex items-center justify-center text-[var(--accent)] mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    {feature.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">
                    {feature.desc}
                  </p>
                </div>

                <div className="pt-5 mt-4 border-t border-[var(--border-subtle)]">
                  <button
                    onClick={feature.action}
                    className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] hover:opacity-85 transition-opacity cursor-pointer"
                  >
                    <span>{feature.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </motion.section>
    </div>
  );
};
