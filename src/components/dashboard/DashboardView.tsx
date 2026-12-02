/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  TrendingUp,
  BrainCircuit,
  Award,
  Zap,
  CheckCircle2,
  Circle,
  RotateCw,
  Clock,
  ChevronRight,
  Link2,
  AlertCircle,
  Filter,
} from 'lucide-react';
import { AnimatedCounter } from '../common/AnimatedCounter';
import { DashboardSkeleton } from '../common/LoadingSkeletons';
import { LiquidMetalButton } from '../ui/liquid-metal-button';
import coachAlexei from '../../assets/images/coach_alexei_portrait_1793688050691.jpg';
import { IntegrationService } from '../../services/integrationService';
import {
  DashboardApiService,
  DashboardOverviewResponse,
  PlatformFilter,
  TrainingTask,
  AnalyzedGameSummary,
  CoachInsight,
} from '../../services/dashboardService';

interface DashboardViewProps {
  onReviewGame: (gameId: string) => void;
  onOpenCoachHub: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onReviewGame,
  onOpenCoachHub,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [platform, setPlatform] = useState<PlatformFilter>('all');
  const [data, setData] = useState<DashboardOverviewResponse | null>(null);
  const [trainingTasks, setTrainingTasks] = useState<TrainingTask[]>([]);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  const fetchDashboard = useCallback(async (selectedPlatform: PlatformFilter) => {
    setIsLoading(true);
    setError(null);
    try {
      const overview = await DashboardApiService.getOverview(selectedPlatform);
      setData(overview);
      setTrainingTasks(overview.trainingTasks || []);
    } catch (err: any) {
      console.error('[DashboardView] Failed to load dashboard:', err);
      setError(err.message || 'Failed to load dashboard data.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard(platform);
  }, [platform, fetchDashboard]);

  const handlePlatformChange = (newPlatform: PlatformFilter) => {
    setPlatform(newPlatform);
  };

  const handleRefresh = () => {
    fetchDashboard(platform);
  };

  const handleManualSync = async () => {
    setIsSyncing(true);
    setSyncFeedback(null);
    try {
      const res = await IntegrationService.syncAll();
      setSyncFeedback(res.message || 'Game synchronization started.');
      // Refresh dashboard after a short delay to display incoming games
      setTimeout(() => {
        fetchDashboard(platform);
        setIsSyncing(false);
      }, 3000);
    } catch (err: any) {
      setSyncFeedback(err.message || 'Failed to start sync.');
      setIsSyncing(false);
    }
  };

  const toggleTask = async (taskId: string) => {
    const task = trainingTasks.find((t) => t.id === taskId);
    if (!task) return;

    const newCompleted = !task.completed;
    // Optimistic update
    setTrainingTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, completed: newCompleted } : t))
    );

    try {
      await DashboardApiService.toggleTask(taskId, newCompleted);
    } catch {
      // Revert on failure
      setTrainingTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, completed: !newCompleted } : t))
      );
    }
  };

  const cardVariants = {
    hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 16 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] as const },
    },
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="py-6 space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">Player Performance</h1>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">Fetching latest match telemetries...</p>
          </div>
        </div>
        <DashboardSkeleton />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="py-6 space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">Player Performance</h1>
          </div>
        </div>
        <div className="p-8 rounded-2xl bg-[var(--bg-card)] border border-rose-500/30 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-rose-400 mx-auto" />
          <p className="text-sm text-[var(--text-secondary)]">{error}</p>
          <button
            onClick={handleRefresh}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-[var(--accent)] text-[var(--bg-primary)] hover:opacity-90 transition-opacity cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // No connected accounts — empty state
  const hasAccounts = data && data.accounts.length > 0;

  if (!hasAccounts) {
    return (
      <div className="py-6 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Personal Performance Hub
          </h1>
        </div>
        <motion.div
          variants={cardVariants}
          initial="hidden"
          animate="visible"
          className="p-10 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-center space-y-5"
        >
          <Link2 className="w-12 h-12 text-[var(--accent)] mx-auto opacity-60" />
          <h3 className="text-lg font-bold text-[var(--text-primary)]">
            Connect Your Chess Account
          </h3>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Link your Lichess or Chess.com account to see your real ratings, win rate,
            personalized coaching insights, and training recommendations.
          </p>
          <LiquidMetalButton
            label="Connect Accounts"
            onClick={() => {
              // Navigate to accounts settings tab
              const event = new CustomEvent('navigate', { detail: 'accounts' });
              window.dispatchEvent(event);
            }}
            icon={<ChevronRight className="w-3.5 h-3.5 text-emerald-400" />}
          />
        </motion.div>
      </div>
    );
  }

  // Real data rendering
  const stats = data!.stats;
  const coachInsight = data!.coachInsight;
  const recentGames = data!.recentAnalyzedGames || [];

  // Build stat cards from real data
  const statCards = [
    {
      label: stats.rating.value !== null
        ? `${stats.rating.type} Rating`
        : 'Rating',
      value: stats.rating.value ?? 0,
      change: stats.rating.value !== null
        ? stats.rating.platform
        : 'Not available',
      icon: Award,
      accentColor: 'text-amber-400',
      showValue: stats.rating.value !== null,
    },
    {
      label: 'Overall Accuracy',
      value: stats.accuracy.value ?? 0,
      decimals: 1,
      suffix: '%',
      change: stats.accuracy.gamesCount > 0
        ? `${stats.accuracy.gamesCount} game${stats.accuracy.gamesCount !== 1 ? 's' : ''} analyzed`
        : 'No analyzed games yet',
      icon: TrendingUp,
      accentColor: 'text-emerald-400',
      showValue: stats.accuracy.value !== null,
    },
    {
      label: 'Games Analyzed',
      value: stats.gamesAnalyzed,
      change: stats.gamesAnalyzed > 0
        ? 'Stockfish analysis'
        : 'Analyze games to track',
      icon: BrainCircuit,
      accentColor: 'text-cyan-400',
      showValue: true,
    },
    {
      label: 'Win Rate',
      value: stats.winRate.value ?? 0,
      decimals: 1,
      suffix: '%',
      change: stats.winRate.total > 0
        ? `${stats.winRate.wins}W / ${stats.winRate.draws}D / ${stats.winRate.losses}L`
        : 'No games imported',
      icon: Zap,
      accentColor: 'text-purple-400',
      showValue: stats.winRate.value !== null,
    },
  ];

  // Platform filter buttons
  const platformOptions: { label: string; value: PlatformFilter }[] = [
    { label: 'All Accounts', value: 'all' },
  ];

  if (data!.accounts.some((a) => a.platform === 'chesscom')) {
    platformOptions.push({ label: 'Chess.com', value: 'chesscom' });
  }
  if (data!.accounts.some((a) => a.platform === 'lichess')) {
    platformOptions.push({ label: 'Lichess', value: 'lichess' });
  }

  return (
    <div className="py-6 space-y-8">
      {/* Top Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            {data!.accounts.map((acct) => (
              <span
                key={acct.platform}
                className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)] font-mono"
              >
                {acct.platform === 'chesscom' ? '♟ Chess.com' : '♞ Lichess'}: {acct.username}
              </span>
            ))}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Personal Performance Hub
          </h1>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Platform selector */}
          {platformOptions.length > 1 && (
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
              {platformOptions.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => handlePlatformChange(opt.value)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-all cursor-pointer ${
                    platform === opt.value
                      ? 'bg-[var(--accent)] text-[var(--bg-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <button
            onClick={handleManualSync}
            disabled={isSyncing}
            className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--accent)]/30 bg-[var(--accent)]/10 hover:bg-[var(--accent)]/20 text-[var(--accent)] transition-colors cursor-pointer disabled:opacity-50"
            title="Synchronize historical games from all connected accounts"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Syncing...' : 'Refresh / Sync Games'}</span>
          </button>

          <button
            onClick={handleRefresh}
            className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            title="Refresh dashboard data"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Sync feedback notification */}
      {syncFeedback && (
        <div className="p-3 rounded-xl bg-[var(--accent)]/10 border border-[var(--accent)]/30 text-xs text-[var(--accent)] flex items-center justify-between">
          <span>{syncFeedback}</span>
          <button
            onClick={() => setSyncFeedback(null)}
            className="text-[10px] font-bold px-1 cursor-pointer opacity-70 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      {/* 4 Stat Cards with Animated Counters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={i}
              variants={cardVariants}
              initial="hidden"
              animate="visible"
              transition={{ delay: i * 0.08 }}
              whileHover={{ y: -2 }}
              className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-sm hover:border-[var(--border-strong)] transition-all"
            >
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>{stat.label}</span>
                <Icon className={`w-4 h-4 ${stat.accentColor}`} />
              </div>

              <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2 mb-1">
                {stat.showValue ? (
                  <AnimatedCounter
                    value={stat.value}
                    decimals={stat.decimals || 0}
                    suffix={stat.suffix || ''}
                  />
                ) : (
                  <span className="text-lg text-[var(--text-muted)]">—</span>
                )}
              </div>

              <span className="text-[11px] text-[var(--accent)] font-medium">
                {stat.change}
              </span>
            </motion.div>
          );
        })}
      </div>

      {/* Coach Insight Spotlight Card */}
      <motion.div
        variants={cardVariants}
        initial="hidden"
        animate="visible"
        transition={{ delay: 0.32 }}
        className="relative rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 sm:p-7 shadow-lg"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden shrink-0 border-2 border-[var(--accent)] shadow-md">
            <img
              src={coachAlexei}
              alt="Grandmaster Alexei"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
          </div>

          <div className="flex-1 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[var(--accent)] uppercase font-mono">
                Coach Alexei · {coachInsight ? 'Strategic Evaluation' : 'Awaiting Data'}
              </span>
              {coachInsight && (
                <span className="text-[11px] text-[var(--text-muted)]">
                  {new Date(coachInsight.updated_at).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              )}
            </div>
            <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
              {coachInsight
                ? `"${coachInsight.headline}"`
                : '"Analyze your games to unlock personalized coaching."'}
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              {coachInsight
                ? coachInsight.advice
                : 'Import games from your connected accounts and run Stockfish analysis. Coach Alexei will identify your patterns, weaknesses, and areas for improvement.'}
            </p>
            {coachInsight && (
              <p className="text-[11px] text-[var(--text-muted)] italic mt-1">
                {coachInsight.evidence}
              </p>
            )}
          </div>

          <div className="shrink-0 pt-2 sm:pt-0">
            <LiquidMetalButton
              label={coachInsight?.referenced_game_id ? 'Review Session' : 'Coach Hub'}
              onClick={() => {
                if (coachInsight?.referenced_game_id) {
                  onReviewGame(coachInsight.referenced_game_id);
                } else {
                  onOpenCoachHub();
                }
              }}
              icon={<ChevronRight className="w-3.5 h-3.5 text-emerald-400" />}
            />
          </div>
        </div>
      </motion.div>

      {/* Two Column Grid: Training Tasks & Recent Matches */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Daily Training Checklist */}
        <motion.div
          variants={cardVariants}
          initial="hidden"
          animate="visible"
          transition={{ delay: 0.4 }}
          className="lg:col-span-5 p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Daily Training Agenda
            </h3>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {trainingTasks.filter((t) => t.completed).length} / {trainingTasks.length} Completed
            </span>
          </div>

          {trainingTasks.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4 text-center">
              Analyze games to generate personalized training tasks.
            </p>
          ) : (
            <div className="space-y-2.5 pt-1">
              {trainingTasks.map((task) => (
                <div
                  key={task.id}
                  onClick={() => toggleTask(task.id)}
                  className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    task.completed
                      ? 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 text-[var(--text-muted)]'
                      : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {task.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                    )}
                    <span
                      className={`text-xs ${
                        task.completed ? 'line-through text-[var(--text-muted)]' : 'font-medium'
                      }`}
                    >
                      {task.title}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                    <Clock className="w-3 h-3" />
                    <span>{task.estimated_time}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>

        {/* Right Column: Recent Analyzed Games */}
        <motion.div
          variants={cardVariants}
          initial="hidden"
          animate="visible"
          transition={{ delay: 0.48 }}
          className="lg:col-span-7 p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Recently Analyzed Games
            </h3>
            <span
              className="text-xs text-[var(--accent)] hover:underline cursor-pointer"
              onClick={() => {
                const event = new CustomEvent('navigate', { detail: 'library' });
                window.dispatchEvent(event);
              }}
            >
              View History
            </span>
          </div>

          {recentGames.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <BrainCircuit className="w-8 h-8 text-[var(--text-muted)] mx-auto opacity-40" />
              <p className="text-xs text-[var(--text-muted)]">
                {stats.winRate.total > 0
                  ? 'No games analyzed yet. Open the Game Library and analyze a game with Stockfish.'
                  : 'Import games first, then analyze them to see results here.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentGames.map((game) => (
                <div
                  key={game.id}
                  onClick={() => onReviewGame(game.id)}
                  className="p-3.5 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--accent)] bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer group"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        vs. {game.opponent}
                      </span>
                      {game.opponentRating && (
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          ({game.opponentRating} Elo)
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)] mt-0.5">
                      <span>{game.variant}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          game.isWin === true
                            ? 'text-emerald-400'
                            : game.isWin === false
                            ? 'text-rose-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {game.result}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 text-xs">
                    <div className="text-right">
                      <span className="font-mono font-bold text-[var(--text-primary)] block">
                        {game.accuracy !== null ? `${game.accuracy}%` : '—'}
                      </span>
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {game.blunders > 0 || game.mistakes > 0
                          ? `${game.blunders} Blunder${game.blunders !== 1 ? 's' : ''} · ${game.mistakes} Mistake${game.mistakes !== 1 ? 's' : ''}`
                          : 'Clean play'}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};
