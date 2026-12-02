/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Library,
  Filter,
  Search,
  RefreshCw,
  Plus,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Link2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Inbox,
  Clock,
} from 'lucide-react';
import { IntegrationService } from '../../services/integrationService';
import { ImportedGame, SyncProgress } from '../../types/integration';
import { GameCard } from './GameCard';
import { PgnViewerModal } from './PgnViewerModal';
import { GameAnalysisView } from '../analysis/GameAnalysisView';
import { GameAnalysisResult } from '../../types/engine';

interface GameLibraryViewProps {
  onViewGame: (game: ImportedGame) => void;
  onConnectAccounts: () => void;
}

export const GameLibraryView: React.FC<GameLibraryViewProps> = ({
  onViewGame,
  onConnectAccounts,
}) => {
  const [games, setGames] = useState<ImportedGame[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [limit] = useState<number>(12);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [timeClassFilter, setTimeClassFilter] = useState<string>('all');
  const [resultFilter, setResultFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('played_at');
  const [sortOrder, setSortOrder] = useState<string>('desc');

  // Active PGN modal
  const [pgnModalGame, setPgnModalGame] = useState<ImportedGame | null>(null);

  // Active Stockfish Analysis Modal
  const [analyzingGameId, setAnalyzingGameId] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<GameAnalysisResult | null>(null);
  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState<boolean>(false);

  // Sync Progress State
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncStatusMsg, setSyncStatusMsg] = useState<string | null>(null);

  // Fetch games
  const fetchGames = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await IntegrationService.getImportedGames({
        page,
        limit,
        platform: platformFilter,
        timeClass: timeClassFilter,
        result: resultFilter,
        search: searchTerm,
        sortBy,
        sortOrder,
      });

      setGames(res.games || []);
      setTotal(res.total || 0);
    } catch (err: any) {
      console.warn('[GameLibraryView] Failed to fetch games:', err);
      setError(err.message || 'Failed to load imported games library.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, platformFilter, timeClassFilter, resultFilter, searchTerm, sortBy, sortOrder]);

  useEffect(() => {
    fetchGames();
  }, [fetchGames]);

  // Handle Quick Sync with account presence validation and safe state resets
  const handleQuickSync = async () => {
    try {
      setIsSyncing(true);
      setSyncStatusMsg('Checking connected accounts...');

      // First check which accounts are connected
      const [liStatus, ccStatus] = await Promise.all([
        IntegrationService.getLichessStatus(),
        IntegrationService.getChessComStatus(),
      ]);

      if (!liStatus && !ccStatus) {
        setIsSyncing(false);
        setSyncStatusMsg('No chess accounts connected yet. Please connect Lichess or Chess.com first.');
        setTimeout(() => setSyncStatusMsg(null), 5000);
        return;
      }

      const syncTasks: Promise<void>[] = [];
      const platformNames: string[] = [];

      if (liStatus) {
        syncTasks.push(IntegrationService.syncLichess());
        platformNames.push(`Lichess (@${liStatus.external_username})`);
      }
      if (ccStatus) {
        syncTasks.push(IntegrationService.syncChessCom());
        platformNames.push(`Chess.com (@${ccStatus.external_username})`);
      }

      setSyncStatusMsg(`Synchronizing games from ${platformNames.join(' & ')}...`);
      await Promise.allSettled(syncTasks);

      // Poll progress for up to 8 seconds
      let checks = 0;
      const interval = setInterval(async () => {
        checks++;
        const [liProg, ccProg] = await Promise.all([
          liStatus ? IntegrationService.getSyncProgress('lichess') : Promise.resolve(null),
          ccStatus ? IntegrationService.getSyncProgress('chesscom') : Promise.resolve(null),
        ]);

        const totalImported = (liProg?.imported || 0) + (ccProg?.imported || 0);
        const totalDuplicates = (liProg?.duplicates || 0) + (ccProg?.duplicates || 0);

        const isStillSyncing =
          (liStatus && liProg?.status === 'syncing') ||
          (ccStatus && ccProg?.status === 'syncing');

        if (!isStillSyncing || checks >= 6) {
          clearInterval(interval);
          setIsSyncing(false);
          setSyncStatusMsg(
            totalImported > 0
              ? `Sync complete: ${totalImported} new games added (${totalDuplicates} duplicates skipped).`
              : 'Sync complete: No new games found.'
          );
          fetchGames();
          setTimeout(() => setSyncStatusMsg(null), 4000);
        } else {
          setSyncStatusMsg(`Syncing... ${totalImported} games imported so far.`);
        }
      }, 1500);
    } catch (err: any) {
      setIsSyncing(false);
      setSyncStatusMsg(err.message || 'Sync failed.');
      setTimeout(() => setSyncStatusMsg(null), 4000);
    }
  };

  // Handle Delete Game
  const handleDeleteGame = async (gameId: string) => {
    if (!window.confirm('Are you sure you want to delete this game from your library?')) {
      return;
    }

    try {
      await IntegrationService.deleteImportedGame(gameId);
      setGames((prev) => prev.filter((g) => g.id !== gameId));
      setTotal((prev) => Math.max(0, prev - 1));
    } catch (err: any) {
      alert(err.message || 'Failed to delete game.');
    }
  };

  // Handle Run Analysis
  const handleAnalyzeGame = async (game: ImportedGame) => {
    try {
      setAnalyzingGameId(game.id);
      const result = await IntegrationService.analyzeImportedGame(game.id, 12);
      setAnalysisResult(result);
      setIsAnalysisModalOpen(true);
    } catch (err: any) {
      alert(err.message || 'Failed to analyze game.');
    } finally {
      setAnalyzingGameId(null);
    }
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="py-6 space-y-6 max-w-7xl mx-auto text-[var(--text-primary)]">
      {/* Top Banner / Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)] font-mono">
              Personal Archive
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30">
              {total} Games
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Game Library
          </h1>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={handleQuickSync}
            disabled={isSyncing}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-all flex items-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
            title="Check connected platforms for new matches"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-[var(--accent)]' : ''}`} />
            <span>{isSyncing ? 'Syncing...' : 'Sync Games'}</span>
          </button>

          <button
            onClick={onConnectAccounts}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 shadow-md transition-all flex items-center gap-2 cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Manage Accounts</span>
          </button>
        </div>
      </div>

      {/* Sync Status Banner */}
      <AnimatePresence>
        {syncStatusMsg && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="p-3 rounded-xl bg-[var(--accent)]/10 border border-[var(--accent)]/30 text-[var(--accent)] text-xs flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {syncStatusMsg}
            </span>
            <button onClick={() => setSyncStatusMsg(null)} className="text-[10px] font-bold">
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] space-y-3 shadow-md">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Opponent & Opening Search Input */}
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Search by opponent or opening..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
          </div>

          {/* Platform Filter */}
          <div>
            <select
              value={platformFilter}
              onChange={(e) => {
                setPlatformFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] transition-colors cursor-pointer"
            >
              <option value="all">All Platforms</option>
              <option value="lichess">Lichess Only</option>
              <option value="chesscom">Chess.com Only</option>
            </select>
          </div>

          {/* Time Class Filter */}
          <div>
            <select
              value={timeClassFilter}
              onChange={(e) => {
                setTimeClassFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] transition-colors cursor-pointer"
            >
              <option value="all">All Speeds</option>
              <option value="bullet">Bullet</option>
              <option value="blitz">Blitz</option>
              <option value="rapid">Rapid</option>
              <option value="classical">Classical</option>
              <option value="correspondence">Daily / Correspondence</option>
            </select>
          </div>

          {/* Result Filter */}
          <div>
            <select
              value={resultFilter}
              onChange={(e) => {
                setResultFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] transition-colors cursor-pointer"
            >
              <option value="all">All Results</option>
              <option value="win">Victories (Won)</option>
              <option value="loss">Defeats (Lost)</option>
              <option value="draw">Draws</option>
            </select>
          </div>
        </div>

        {/* Sort Options Bar */}
        <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
          <div className="flex items-center gap-2">
            <span>Sort by:</span>
            <button
              onClick={() => {
                setSortBy('played_at');
                setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
              }}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                sortBy === 'played_at'
                  ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent)]/10 font-bold'
                  : 'border-transparent hover:text-[var(--text-primary)]'
              }`}
            >
              Date {sortBy === 'played_at' ? (sortOrder === 'desc' ? '↓' : '↑') : ''}
            </button>
          </div>

          <span className="font-mono text-[11px]">
            Showing {games.length} of {total} games
          </span>
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="h-44 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] animate-pulse p-4 flex flex-col justify-between"
            >
              <div className="flex justify-between items-center">
                <div className="w-20 h-4 bg-[var(--bg-secondary)] rounded-md" />
                <div className="w-12 h-4 bg-[var(--bg-secondary)] rounded-md" />
              </div>
              <div className="space-y-2">
                <div className="w-3/4 h-5 bg-[var(--bg-secondary)] rounded-md" />
                <div className="w-1/2 h-3 bg-[var(--bg-secondary)] rounded-md" />
              </div>
              <div className="w-full h-8 bg-[var(--bg-secondary)] rounded-lg" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="p-8 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
          <h3 className="text-base font-bold text-rose-300">Unable to load library</h3>
          <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">{error}</p>
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              onClick={fetchGames}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity cursor-pointer"
            >
              Retry
            </button>
            <button
              onClick={onConnectAccounts}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors cursor-pointer"
            >
              Manage Connected Accounts
            </button>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && games.length === 0 && (
        <div className="p-12 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[var(--accent)]/15 border border-[var(--accent)]/30 flex items-center justify-center text-[var(--accent)] mx-auto">
            <Inbox className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[var(--text-primary)]">
              No games found in your library
            </h3>
            <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto mt-1 leading-relaxed">
              {searchTerm || platformFilter !== 'all' || timeClassFilter !== 'all' || resultFilter !== 'all'
                ? 'Try adjusting your search criteria or clearing selected filters.'
                : 'Connect your Lichess or Chess.com account to import your past matches for analysis and personalized coaching.'}
            </p>
          </div>

          <button
            onClick={onConnectAccounts}
            className="px-5 py-2.5 text-xs font-semibold rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 shadow-md transition-all inline-flex items-center gap-2 cursor-pointer"
          >
            <Link2 className="w-4 h-4" />
            <span>Connect Accounts Now</span>
          </button>
        </div>
      )}

      {/* Games Cards Grid */}
      {!loading && !error && games.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {games.map((g) => (
            <GameCard
              key={g.id}
              game={g}
              onView={onViewGame}
              onAnalyze={handleAnalyzeGame}
              onViewPgn={(game) => setPgnModalGame(game)}
              onDelete={handleDeleteGame}
            />
          ))}
        </div>
      )}

      {/* Pagination Controls */}
      {!loading && totalPages > 1 && (
        <div className="flex items-center justify-between pt-4 border-t border-[var(--border-subtle)] text-xs">
          <span className="text-[var(--text-muted)] font-mono">
            Page {page} of {totalPages}
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={page <= 1}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-secondary)] disabled:opacity-30 disabled:pointer-events-none transition-colors flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            <button
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={page >= totalPages}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-secondary)] disabled:opacity-30 disabled:pointer-events-none transition-colors flex items-center gap-1 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* PGN Viewer Modal */}
      <PgnViewerModal
        isOpen={Boolean(pgnModalGame)}
        onClose={() => setPgnModalGame(null)}
        game={pgnModalGame}
      />

      {/* Stockfish Analysis Modal */}
      {analysisResult && (
        <GameAnalysisView
          analysis={analysisResult}
          onClose={() => {
            setIsAnalysisModalOpen(false);
            setAnalysisResult(null);
          }}
          onSelectMove={() => {}}
          selectedMoveIndex={null}
        />
      )}
    </div>
  );
};
