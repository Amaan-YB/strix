/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Unlink,
  Sparkles,
  Clock,
  ShieldCheck,
  Check,
  Search,
} from 'lucide-react';
import { IntegrationService } from '../../services/integrationService';
import { ConnectedAccount, SyncProgress } from '../../types/integration';

function formatRelativeTime(dateString: string | null): string {
  if (!dateString) return 'Never synced';
  const date = new Date(dateString);
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString();
}

export const ConnectedAccounts: React.FC<{ onNavigateToLibrary?: () => void }> = ({
  onNavigateToLibrary,
}) => {
  // Lichess state
  const [lichessAccount, setLichessAccount] = useState<ConnectedAccount | null>(null);
  const [lichessLoading, setLichessLoading] = useState(true);
  const [lichessSyncing, setLichessSyncing] = useState(false);
  const [lichessProgress, setLichessProgress] = useState<SyncProgress | null>(null);

  // Chess.com state
  const [chessComAccount, setChessComAccount] = useState<ConnectedAccount | null>(null);
  const [chessComUsername, setChessComUsername] = useState('');
  const [chessComLoading, setChessComLoading] = useState(true);
  const [chessComConnecting, setChessComConnecting] = useState(false);
  const [chessComSyncing, setChessComSyncing] = useState(false);
  const [chessComProgress, setChessComProgress] = useState<SyncProgress | null>(null);

  // Notification Banner
  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  // Check URL params for Lichess OAuth return
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const lichessConnected = params.get('lichess_connected');
    const lichessUsername = params.get('username');
    const lichessError = params.get('lichess_error');

    if (lichessConnected === 'true') {
      setNotification({
        type: 'success',
        message: `Lichess account${lichessUsername ? ` "${lichessUsername}"` : ''} connected successfully! Initial game synchronization started.`,
      });
      // Clean query params from URL without page reload
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (lichessError) {
      setNotification({
        type: 'error',
        message: `Lichess authorization error: ${decodeURIComponent(lichessError)}`,
      });
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  // Fetch connection statuses
  const refreshStatuses = useCallback(async () => {
    try {
      const [liStatus, ccStatus] = await Promise.all([
        IntegrationService.getLichessStatus(),
        IntegrationService.getChessComStatus(),
      ]);

      setLichessAccount(liStatus);
      setChessComAccount(ccStatus);
      if (ccStatus?.external_username) {
        setChessComUsername(ccStatus.external_username);
      }
    } catch (err: any) {
      console.warn('[ConnectedAccounts] Error fetching statuses:', err);
    } finally {
      setLichessLoading(false);
      setChessComLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStatuses();
  }, [refreshStatuses]);

  // Sync Progress Poller for active syncs
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    const isSyncActive = lichessSyncing || chessComSyncing;

    if (isSyncActive) {
      interval = setInterval(async () => {
        if (lichessSyncing) {
          const prog = await IntegrationService.getSyncProgress('lichess');
          setLichessProgress(prog);
          if (prog.status === 'completed' || prog.status === 'error') {
            setLichessSyncing(false);
            refreshStatuses();
            if (prog.status === 'completed') {
              setNotification({
                type: 'success',
                message: `Lichess sync complete: ${prog.imported} new games imported (${prog.duplicates} duplicates skipped).`,
              });
            } else if (prog.error) {
              setNotification({ type: 'error', message: `Lichess sync error: ${prog.error}` });
            }
          }
        }

        if (chessComSyncing) {
          const prog = await IntegrationService.getSyncProgress('chesscom');
          setChessComProgress(prog);
          if (prog.status === 'completed' || prog.status === 'error') {
            setChessComSyncing(false);
            refreshStatuses();
            if (prog.status === 'completed') {
              setNotification({
                type: 'success',
                message: `Chess.com sync complete: ${prog.imported} new games imported (${prog.duplicates} duplicates skipped).`,
              });
            } else if (prog.error) {
              setNotification({ type: 'error', message: `Chess.com sync error: ${prog.error}` });
            }
          }
        }
      }, 1500);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [lichessSyncing, chessComSyncing, refreshStatuses]);

  // Connect Lichess
  const handleConnectLichess = async () => {
    try {
      setNotification({ type: 'info', message: 'Redirecting to official Lichess OAuth authorization...' });
      await IntegrationService.connectLichess();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'Failed to start Lichess connection.' });
    }
  };

  // Disconnect Lichess
  const handleDisconnectLichess = async () => {
    if (!window.confirm('Disconnect Lichess? Your existing imported games will remain in your library.')) {
      return;
    }
    try {
      await IntegrationService.disconnectLichess();
      setLichessAccount(null);
      setNotification({ type: 'info', message: 'Lichess account disconnected.' });
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'Failed to disconnect Lichess.' });
    }
  };

  // Sync Lichess
  const handleSyncLichess = async () => {
    try {
      setLichessSyncing(true);
      await IntegrationService.syncLichess();
      setNotification({ type: 'info', message: 'Lichess game synchronization started in the background.' });
    } catch (err: any) {
      setLichessSyncing(false);
      setNotification({ type: 'error', message: err.message || 'Failed to start sync.' });
    }
  };

  // Connect Chess.com
  const handleConnectChessCom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chessComUsername.trim()) return;

    try {
      setChessComConnecting(true);
      const account = await IntegrationService.connectChessCom(chessComUsername.trim());
      setChessComAccount(account);
      setChessComSyncing(true);
      setNotification({
        type: 'success',
        message: `Connected Chess.com username "${account.external_username}". Initial sync started!`,
      });
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'Failed to connect Chess.com account.' });
    } finally {
      setChessComConnecting(false);
    }
  };

  // Disconnect Chess.com
  const handleDisconnectChessCom = async () => {
    if (!window.confirm('Disconnect Chess.com? Your existing imported games will remain in your library.')) {
      return;
    }
    try {
      await IntegrationService.disconnectChessCom();
      setChessComAccount(null);
      setChessComUsername('');
      setNotification({ type: 'info', message: 'Chess.com account disconnected.' });
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'Failed to disconnect Chess.com.' });
    }
  };

  // Sync Chess.com
  const handleSyncChessCom = async () => {
    try {
      setChessComSyncing(true);
      await IntegrationService.syncChessCom();
      setNotification({ type: 'info', message: 'Chess.com monthly game archives sync started.' });
    } catch (err: any) {
      setChessComSyncing(false);
      setNotification({ type: 'error', message: err.message || 'Failed to start sync.' });
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Informational Banner */}
      <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[var(--accent)]/15 border border-[var(--accent)]/30 flex items-center justify-center text-[var(--accent)] shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Official Chess Platform Integrations
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Securely synchronize your historical matches from Lichess and Chess.com for AI coaching and deep Stockfish review.
            </p>
          </div>
        </div>

        {onNavigateToLibrary && (
          <button
            onClick={onNavigateToLibrary}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
          >
            Open Game Library →
          </button>
        )}
      </div>

      {/* Dynamic Toast / Status Notification */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`p-3.5 rounded-xl text-xs flex items-center justify-between gap-3 border ${
              notification.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : notification.type === 'error'
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                : 'bg-indigo-500/10 border-indigo-500/30 text-indigo-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {notification.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              ) : notification.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              ) : (
                <Sparkles className="w-4 h-4 shrink-0 text-indigo-400" />
              )}
              <span>{notification.message}</span>
            </div>
            <button
              onClick={() => setNotification(null)}
              className="opacity-70 hover:opacity-100 text-[10px] font-bold px-1.5 py-0.5 rounded cursor-pointer"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Integration Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* ================================================================= */}
        {/* LICHESS CARD */}
        {/* ================================================================= */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 flex flex-col justify-between shadow-lg relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-bl-full pointer-events-none" />

          <div>
            {/* Platform Branding & Status */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center text-amber-400 font-bold text-lg shadow-inner">
                  {/* Lichess Knight SVG */}
                  <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
                    <path d="M19 22H5v-2h14v2m-2.5-4H7.5l-1-2 1.5-2.5L7 11c0-1.5 1-4 3-5 0-.5.5-2 2-3 2 1 3 3 3 4.5 1 .5 2 2 2 3.5l-1 2.5 1.5 2.5-1 2z" />
                  </svg>
                </div>
                <div>
                  <h4 className="text-base font-bold text-[var(--text-primary)]">Lichess</h4>
                  <span className="text-[11px] text-[var(--text-muted)]">Official OAuth 2.0 PKCE</span>
                </div>
              </div>

              {lichessLoading ? (
                <div className="w-16 h-5 rounded-full bg-[var(--bg-secondary)] animate-pulse" />
              ) : lichessAccount ? (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Connected
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--bg-secondary)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                  Not Connected
                </span>
              )}
            </div>

            {/* Connection Information Body */}
            {lichessAccount ? (
              <div className="space-y-3.5 my-4 p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)]">Connected Handle</span>
                  <span className="font-mono font-bold text-[var(--accent)]">
                    @{lichessAccount.external_username}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)] flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Last Synced
                  </span>
                  <span className="text-[var(--text-secondary)] font-mono">
                    {formatRelativeTime(lichessAccount.last_synced_at)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)]">Games Stored</span>
                  <span className="font-mono font-bold text-[var(--text-primary)]">
                    {lichessAccount.games_imported || 0} games
                  </span>
                </div>

                {lichessSyncing && lichessProgress && (
                  <div className="pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--accent)] flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      Importing Lichess games...
                    </span>
                    <span className="font-mono font-semibold">
                      {lichessProgress.imported} imported
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)] my-4 leading-relaxed">
                Connect your Lichess account to automatically export your Rapid, Blitz, Bullet, and Classical matches with full clock timestamps and PGNs.
              </p>
            )}
          </div>

          {/* Action Footer */}
          <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
            {lichessAccount ? (
              <>
                <button
                  onClick={handleDisconnectLichess}
                  className="px-3 py-1.5 text-xs text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Unlink className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>

                <button
                  onClick={handleSyncLichess}
                  disabled={lichessSyncing}
                  className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${lichessSyncing ? 'animate-spin' : ''}`} />
                  <span>{lichessSyncing ? 'Syncing...' : 'Sync Now'}</span>
                </button>
              </>
            ) : (
              <button
                onClick={handleConnectLichess}
                className="w-full py-2.5 px-4 text-xs font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-500/30 hover:border-amber-500/60 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <span>Connect Lichess Account</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* ================================================================= */}
        {/* CHESS.COM CARD */}
        {/* ================================================================= */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 flex flex-col justify-between shadow-lg relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-bl-full pointer-events-none" />

          <div>
            {/* Platform Branding & Status */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-950/80 border border-emerald-600/40 flex items-center justify-center text-emerald-400 font-bold text-lg shadow-inner">
                  {/* Chess.com Pawn SVG */}
                  <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
                    <path d="M19 22H5v-2h14v2M12 2a4 4 0 0 0-4 4c0 1.3.6 2.4 1.5 3.2L8 16h8l-1.5-6.8c.9-.8 1.5-1.9 1.5-3.2a4 4 0 0 0-4-4z" />
                  </svg>
                </div>
                <div>
                  <h4 className="text-base font-bold text-[var(--text-primary)]">Chess.com</h4>
                  <span className="text-[11px] text-[var(--text-muted)]">Published Data API</span>
                </div>
              </div>

              {chessComLoading ? (
                <div className="w-16 h-5 rounded-full bg-[var(--bg-secondary)] animate-pulse" />
              ) : chessComAccount ? (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Connected
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--bg-secondary)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                  Not Connected
                </span>
              )}
            </div>

            {/* Connection Information or Connect Form */}
            {chessComAccount ? (
              <div className="space-y-3.5 my-4 p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)]">Connected Handle</span>
                  <span className="font-mono font-bold text-emerald-400">
                    @{chessComAccount.external_username}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)] flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Last Synced
                  </span>
                  <span className="text-[var(--text-secondary)] font-mono">
                    {formatRelativeTime(chessComAccount.last_synced_at)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)]">Games Stored</span>
                  <span className="font-mono font-bold text-[var(--text-primary)]">
                    {chessComAccount.games_imported || 0} games
                  </span>
                </div>

                {chessComSyncing && chessComProgress && (
                  <div className="pt-2 border-t border-[var(--border-subtle)] text-[11px] text-emerald-400 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      Importing Chess.com archives...
                    </span>
                    <span className="font-mono font-semibold">
                      {chessComProgress.imported} imported
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleConnectChessCom} className="my-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Chess.com Username
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      type="text"
                      placeholder="e.g. MagnusCarlsen or Hikaru"
                      value={chessComUsername}
                      onChange={(e) => setChessComUsername(e.target.value)}
                      disabled={chessComConnecting}
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-emerald-500 font-mono transition-colors"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  Chess.com provides public player archives. We will verify your username and stream your monthly game archives safely.
                </p>
              </form>
            )}
          </div>

          {/* Action Footer */}
          <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
            {chessComAccount ? (
              <>
                <button
                  onClick={handleDisconnectChessCom}
                  className="px-3 py-1.5 text-xs text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Unlink className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>

                <button
                  onClick={handleSyncChessCom}
                  disabled={chessComSyncing}
                  className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${chessComSyncing ? 'animate-spin' : ''}`} />
                  <span>{chessComSyncing ? 'Syncing...' : 'Sync Now'}</span>
                </button>
              </>
            ) : (
              <button
                onClick={handleConnectChessCom}
                disabled={chessComConnecting || !chessComUsername.trim()}
                className="w-full py-2.5 px-4 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
              >
                {chessComConnecting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Verifying Profile...</span>
                  </>
                ) : (
                  <>
                    <span>Connect Chess.com</span>
                    <Check className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

