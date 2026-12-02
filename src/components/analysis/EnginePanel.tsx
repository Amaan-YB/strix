/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { EngineEvaluation, EnginePVLine } from '../../types/engine';
import { Cpu, Eye, EyeOff, Play, Square, Sparkles, Activity, Layers, Gauge } from 'lucide-react';

interface EnginePanelProps {
  evaluation: EngineEvaluation | null;
  isAnalyzing: boolean;
  isAutoAnalyze: boolean;
  selectedDepth: number;
  selectedMultiPV: number;
  showBestMoveArrow: boolean;
  onToggleAutoAnalyze: () => void;
  onManualAnalyze: () => void;
  onStopAnalyze: () => void;
  onChangeDepth: (depth: number) => void;
  onChangeMultiPV: (lines: number) => void;
  onToggleArrow: () => void;
  onPreviewMove?: (moveUci: string) => void;
  onOpenGameAnalysis: () => void;
  canAnalyzeGame: boolean;
}

const DEPTH_OPTIONS = [10, 15, 20, 25, 30];
const MULTIPV_OPTIONS = [1, 2, 3, 5];

export const EnginePanel: React.FC<EnginePanelProps> = ({
  evaluation,
  isAnalyzing,
  isAutoAnalyze,
  selectedDepth,
  selectedMultiPV,
  showBestMoveArrow,
  onToggleAutoAnalyze,
  onManualAnalyze,
  onStopAnalyze,
  onChangeDepth,
  onChangeMultiPV,
  onToggleArrow,
  onPreviewMove,
  onOpenGameAnalysis,
  canAnalyzeGame,
}) => {
  const formatEvalPill = (score: number | null, mate: number | null) => {
    if (mate !== null) {
      return mate > 0 ? `+M${mate}` : `-M${Math.abs(mate)}`;
    }
    if (score !== null) {
      const pawns = (score / 100).toFixed(2);
      return score > 0 ? `+${pawns}` : `${pawns}`;
    }
    return '0.00';
  };

  const formatNodes = (nodes: number) => {
    if (nodes >= 1_000_000) return `${(nodes / 1_000_000).toFixed(1)}M`;
    if (nodes >= 1_000) return `${(nodes / 1_000).toFixed(0)}k`;
    return `${nodes}`;
  };

  return (
    <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl overflow-hidden text-[var(--text-primary)]">
      {/* Header Bar */}
      <div className="p-3.5 sm:p-4 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold tracking-tight">Stockfish 19 WASM</h2>
              <span
                className={`px-1.5 py-0.5 text-[10px] font-semibold rounded-md border ${
                  isAnalyzing
                    ? 'bg-amber-500/10 text-amber-400 border-amber-500/30 animate-pulse'
                    : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                }`}
              >
                {isAnalyzing ? 'Thinking...' : 'Engine Ready'}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              UCI Standard · Deep Position Analysis
            </p>
          </div>
        </div>

        {/* Master Controls */}
        <div className="flex items-center gap-2">
          {/* Arrow Toggle */}
          <button
            onClick={onToggleArrow}
            title={showBestMoveArrow ? 'Hide Best Move Arrow' : 'Show Best Move Arrow'}
            className={`p-2 rounded-lg border text-xs transition-colors cursor-pointer flex items-center gap-1.5 ${
              showBestMoveArrow
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {showBestMoveArrow ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Arrow</span>
          </button>

          {/* Live Analysis Toggle */}
          <button
            onClick={onToggleAutoAnalyze}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              isAutoAnalyze
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500 shadow-sm'
                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-card-hover)]'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>{isAutoAnalyze ? 'Auto: ON' : 'Auto: OFF'}</span>
          </button>

          {/* Manual Run/Stop Button */}
          {isAnalyzing ? (
            <button
              onClick={onStopAnalyze}
              className="px-2.5 py-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 text-xs font-medium transition-colors cursor-pointer flex items-center gap-1"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              onClick={onManualAnalyze}
              className="px-2.5 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 text-xs font-medium transition-colors cursor-pointer flex items-center gap-1"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Eval</span>
            </button>
          )}
        </div>
      </div>

      {/* Engine Configuration Row */}
      <div className="p-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Depth Selector */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-[var(--text-muted)] flex items-center gap-1">
            <Gauge className="w-3 h-3 text-[var(--accent)]" />
            Depth:
          </span>
          <div className="flex items-center gap-1 bg-[var(--bg-card)] p-0.5 rounded-lg border border-[var(--border-subtle)]">
            {DEPTH_OPTIONS.map((d) => (
              <button
                key={d}
                onClick={() => onChangeDepth(d)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                  selectedDepth === d
                    ? 'bg-[var(--accent)] text-white font-bold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        {/* Multi-PV Selector */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-[var(--text-muted)] flex items-center gap-1">
            <Layers className="w-3 h-3 text-[var(--accent)]" />
            Lines:
          </span>
          <div className="flex items-center gap-1 bg-[var(--bg-card)] p-0.5 rounded-lg border border-[var(--border-subtle)]">
            {MULTIPV_OPTIONS.map((lines) => (
              <button
                key={lines}
                onClick={() => onChangeMultiPV(lines)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                  selectedMultiPV === lines
                    ? 'bg-[var(--accent)] text-white font-bold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {lines}
              </button>
            ))}
          </div>
        </div>

        {/* Full Game Analysis Trigger */}
        <button
          onClick={onOpenGameAnalysis}
          disabled={!canAnalyzeGame}
          className="ml-auto px-3 py-1 rounded-lg bg-[var(--accent)]/15 hover:bg-[var(--accent)]/25 text-[var(--accent)] border border-[var(--accent)]/30 text-[11px] font-semibold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Game Review</span>
        </button>
      </div>

      {/* Engine Stats Strip */}
      {evaluation && (
        <div className="px-4 py-2 bg-[var(--bg-secondary)]/20 border-b border-[var(--border-subtle)] grid grid-cols-4 gap-2 text-center font-mono text-[11px]">
          <div>
            <span className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] block font-sans">
              Depth
            </span>
            <span className="font-bold text-[var(--text-primary)]">{evaluation.depth}</span>
          </div>
          <div>
            <span className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] block font-sans">
              Nodes
            </span>
            <span className="font-bold text-[var(--text-primary)]">{formatNodes(evaluation.nodes)}</span>
          </div>
          <div>
            <span className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] block font-sans">
              Time
            </span>
            <span className="font-bold text-[var(--text-primary)]">{evaluation.timeMs}ms</span>
          </div>
          <div>
            <span className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] block font-sans">
              White Win %
            </span>
            <span className="font-bold text-emerald-400">{evaluation.winProbability}%</span>
          </div>
        </div>
      )}

      {/* Multi-PV Evaluation Lines */}
      <div className="p-3 sm:p-4 space-y-2.5 max-h-[260px] overflow-y-auto">
        {evaluation && evaluation.lines.length > 0 ? (
          evaluation.lines.map((line: EnginePVLine) => {
            const isWhiteAdv = (line.mate !== null && line.mate > 0) || (line.score !== null && line.score > 0);
            return (
              <div
                key={line.rank}
                className="p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-card-hover)] transition-colors flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[var(--bg-card)] border border-[var(--border-subtle)] flex items-center justify-center text-[10px] font-bold font-mono text-[var(--text-muted)]">
                      #{line.rank}
                    </span>

                    {/* Score Tag */}
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-mono font-bold ${
                        isWhiteAdv
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/30'
                      }`}
                    >
                      {formatEvalPill(line.score, line.mate)}
                    </span>

                    {/* Best Move Quick-Button */}
                    {line.bestMove && line.bestMove.san && (
                      <button
                        onClick={() => onPreviewMove && onPreviewMove(line.bestMove.uci)}
                        title="Click to preview best move arrow"
                        className="px-2 py-0.5 rounded bg-[var(--accent)]/15 text-[var(--accent)] hover:bg-[var(--accent)]/30 font-mono text-xs font-bold transition-colors cursor-pointer"
                      >
                        {line.bestMove.san}
                      </button>
                    )}
                  </div>

                  <span className="text-[10px] text-[var(--text-muted)] font-mono">
                    d:{line.depth}
                  </span>
                </div>

                {/* PV Line Moves */}
                <div className="text-[11px] font-mono text-[var(--text-secondary)] truncate flex items-center gap-1.5 pl-7">
                  <span className="text-[10px] uppercase text-[var(--text-muted)] font-sans">
                    PV:
                  </span>
                  <span className="truncate">
                    {line.pvSan && line.pvSan.length > 0
                      ? line.pvSan.slice(0, 10).join(' ')
                      : line.bestMove.san}
                  </span>
                </div>
              </div>
            );
          })
        ) : (
          <div className="py-6 text-center text-xs text-[var(--text-muted)] flex flex-col items-center justify-center gap-2">
            <Cpu className="w-5 h-5 opacity-40" />
            <span>
              {isAnalyzing
                ? 'Stockfish is calculating variations...'
                : 'Click "Eval" or toggle "Auto: ON" to evaluate this position.'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
