/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { detectBrilliantMoves } from '../../services/brilliantMoveDetector';
import { GameAnalysisResult, MoveAnalysis, MoveClassification } from '../../types/engine';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import {
  X,
  Award,
  AlertTriangle,
  TrendingDown,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  Flame,
  CheckCircle2,
  Info,
  BookOpen,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';

interface GameAnalysisViewProps {
  analysis: GameAnalysisResult;
  onClose: () => void;
  onSelectMove: (moveIndex: number) => void;
  selectedMoveIndex: number | null;
}

export const CLASSIFICATION_COLORS: Record<
  MoveClassification,
  { bg: string; text: string; border: string; badge: string; symbol: string }
> = {
  Book: { bg: 'bg-indigo-500/15', text: 'text-indigo-400', border: 'border-indigo-500/30', badge: 'bg-indigo-600 text-white', symbol: 'Book' },
  Best: { bg: 'bg-emerald-500/15', text: 'text-emerald-400', border: 'border-emerald-500/30', badge: 'bg-emerald-600 text-white', symbol: '★ Best' },
  Excellent: { bg: 'bg-teal-500/15', text: 'text-teal-400', border: 'border-teal-500/30', badge: 'bg-teal-600 text-white', symbol: 'Excellent' },
  Good: { bg: 'bg-blue-500/15', text: 'text-blue-400', border: 'border-blue-500/30', badge: 'bg-blue-600 text-white', symbol: 'Good' },
  Inaccuracy: { bg: 'bg-amber-500/15', text: 'text-amber-400', border: 'border-amber-500/30', badge: 'bg-amber-600 text-white', symbol: '?! Inaccuracy' },
  Mistake: { bg: 'bg-orange-500/15', text: 'text-orange-400', border: 'border-orange-500/30', badge: 'bg-orange-600 text-white', symbol: '? Mistake' },
  Blunder: { bg: 'bg-rose-500/15', text: 'text-rose-400', border: 'border-rose-500/30', badge: 'bg-rose-600 text-white', symbol: '?? Blunder' },
  Forced: { bg: 'bg-slate-500/15', text: 'text-slate-400', border: 'border-slate-500/30', badge: 'bg-slate-600 text-white', symbol: '□ Forced' },
};

export const GameAnalysisView: React.FC<GameAnalysisViewProps> = ({
  analysis,
  onClose,
  onSelectMove,
  selectedMoveIndex,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'moves' | 'moments'>('overview');
  const [selectedInternalMove, setSelectedInternalMove] = useState<number>(
    selectedMoveIndex ?? 0
  );

  // Brilliant Move detection: run once per analysis result, cancel if analysis changes
  const [brilliantIndices, setBrilliantIndices] = useState<number[]>([]);
  const [brilliantLoading, setBrilliantLoading] = useState(false);
  const brilliantCancelledRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    brilliantCancelledRef.current = false;
    setBrilliantIndices([]);
    setBrilliantLoading(true);

    detectBrilliantMoves(analysis.moves, undefined, undefined, undefined, {
      signal: controller.signal,
    })
      .then((indices) => {
        if (!brilliantCancelledRef.current && !controller.signal.aborted) {
          setBrilliantIndices(indices);
        }
      })
      .catch(() => {
        // Detection errors and aborts are non-fatal; silently ignore so existing UI is unaffected
      })
      .finally(() => {
        if (!brilliantCancelledRef.current && !controller.signal.aborted) {
          setBrilliantLoading(false);
        }
      });

    return () => {
      brilliantCancelledRef.current = true;
      controller.abort();
    };
  }, [analysis]);

  // Prepare chart data: Evaluation across moves clamped to -8 to +8 pawns
  const chartData = analysis.moves.map((m, idx) => {
    let evalVal = 0;
    if (m.evalAfter.mate !== null) {
      evalVal = m.evalAfter.mate > 0 ? 8 : -8;
    } else if (m.evalAfter.score !== null) {
      evalVal = Math.max(-8, Math.min(8, m.evalAfter.score / 100));
    }

    let evalBeforeVal = 0;
    if (m.evalBefore.mate !== null) {
      evalBeforeVal = m.evalBefore.mate > 0 ? 8 : -8;
    } else if (m.evalBefore.score !== null) {
      evalBeforeVal = Math.max(-8, Math.min(8, m.evalBefore.score / 100));
    }

    return {
      index: idx,
      ply: idx + 1,
      moveLabel: `${m.moveNumber}${m.turn === 'w' ? '.' : '...'}${m.san}`,
      turn: m.turn,
      san: m.san,
      eval: evalVal,
      evalBeforeVal,
      evalDisplay: m.evalAfter.mate !== null
        ? (m.evalAfter.mate > 0 ? `+M${m.evalAfter.mate}` : `-M${Math.abs(m.evalAfter.mate)}`)
        : `${evalVal > 0 ? '+' : ''}${evalVal.toFixed(2)}`,
      evalBeforeDisplay: m.evalBefore.mate !== null
        ? (m.evalBefore.mate > 0 ? `+M${m.evalBefore.mate}` : `-M${Math.abs(m.evalBefore.mate)}`)
        : `${evalBeforeVal > 0 ? '+' : ''}${evalBeforeVal.toFixed(2)}`,
      classification: m.classification,
      bestSan: m.bestMove.san,
      cpLoss: m.centipawnLoss,
      explanation: m.explanation || m.comment || '',
    };
  });

  const { whiteAccuracy, blackAccuracy, whiteAvgCentipawnLoss, blackAvgCentipawnLoss, counts, criticalMoments } =
    analysis.summary;

  const currentInspectedMove = analysis.moves[selectedInternalMove] || analysis.moves[0];
  const inspectedChartItem = chartData[selectedInternalMove] || chartData[0];

  const handleSelectMoveInternal = (idx: number) => {
    setSelectedInternalMove(idx);
    onSelectMove(idx);
  };

  // Custom Dot Renderer for the Advantage Graph highlighting Blunders, Mistakes, and Inaccuracies
  const renderAdvantageDot = (props: any) => {
    const { cx, cy, payload } = props;
    if (!cx || !cy || !payload) return null;
    const cls = payload.classification as MoveClassification;

    if (cls === 'Blunder') {
      return (
        <g
          key={`blunder-dot-${payload.index}`}
          className="cursor-pointer transition-transform hover:scale-125"
          onClick={() => handleSelectMoveInternal(payload.index)}
        >
          <circle cx={cx} cy={cy} r={6.5} fill="#f43f5e" stroke="#fff" strokeWidth={1.5} />
          <text
            x={cx}
            y={cy + 3}
            fontSize={8}
            fontWeight="900"
            fill="#ffffff"
            textAnchor="middle"
            pointerEvents="none"
          >
            !
          </text>
        </g>
      );
    }

    if (cls === 'Mistake') {
      return (
        <g
          key={`mistake-dot-${payload.index}`}
          className="cursor-pointer transition-transform hover:scale-125"
          onClick={() => handleSelectMoveInternal(payload.index)}
        >
          <polygon
            points={`${cx},${cy - 5.5} ${cx + 5},${cy + 4.5} ${cx - 5},${cy + 4.5}`}
            fill="#f97316"
            stroke="#fff"
            strokeWidth={1.2}
          />
        </g>
      );
    }

    if (cls === 'Inaccuracy') {
      return (
        <g
          key={`inacc-dot-${payload.index}`}
          className="cursor-pointer transition-transform hover:scale-125"
          onClick={() => handleSelectMoveInternal(payload.index)}
        >
          <polygon
            points={`${cx},${cy - 4.5} ${cx + 4.5},${cy} ${cx},${cy + 4.5} ${cx - 4.5},${cy}`}
            fill="#f59e0b"
            stroke="#fff"
            strokeWidth={1}
          />
        </g>
      );
    }

    return null;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl max-h-[92vh] bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[var(--text-primary)]">
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">Stockfish Game Review</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  {analysis.totalMoves} Plies Analyzed
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Chess.com-style classifications, accuracy ratings, and move-by-move engine analysis
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] border border-[var(--border-subtle)] transition-colors cursor-pointer"
            title="Close review modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-2.5 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'overview'
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Overview & Advantage Graph
          </button>
          <button
            onClick={() => setActiveTab('moves')}
            className={`py-2.5 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'moves'
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Move-by-Move ({analysis.moves.length}){brilliantLoading && <span className="ml-1.5 text-cyan-400 opacity-70 animate-pulse font-mono">!!</span>}
          </button>
          <button
            onClick={() => setActiveTab('moments')}
            className={`py-2.5 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'moments'
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span>Key Turning Points ({criticalMoments.length})</span>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
          {/* Accuracy Scorecards (Always visible) */}
          <div className="grid grid-cols-2 gap-4">
            {/* White Player Stats */}
            <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-100 border border-slate-300" />
                  White Accuracy
                </span>
                <Award className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold font-mono text-[var(--text-primary)]">
                  {whiteAccuracy}%
                </span>
                <span className="text-xs text-[var(--text-muted)] font-mono">
                  ACPL: {whiteAvgCentipawnLoss}
                </span>
              </div>
            </div>

            {/* Black Player Stats */}
            <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-neutral-900 border border-neutral-700" />
                  Black Accuracy
                </span>
                <Award className="w-4 h-4 text-indigo-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold font-mono text-[var(--text-primary)]">
                  {blackAccuracy}%
                </span>
                <span className="text-xs text-[var(--text-muted)] font-mono">
                  ACPL: {blackAvgCentipawnLoss}
                </span>
              </div>
            </div>
          </div>

          {activeTab === 'overview' && (
            <>
              {/* Interactive Advantage Graph with Clickable Markers */}
              <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Advantage Graph (Pawns)
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Click any point or marker to inspect the exact board position
                    </p>
                  </div>

                  {/* Marker Legend */}
                  <div className="flex items-center gap-3 text-[10px] font-mono flex-wrap">
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                      <span>Blunder</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 bg-orange-500 inline-block rotate-45" />
                      <span>Mistake</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 bg-amber-500 inline-block" />
                      <span>Inaccuracy</span>
                    </span>
                    <span className="text-[var(--text-muted)] pl-1">
                      + White / - Black
                    </span>
                  </div>
                </div>

                <div className="w-full h-52 sm:h-60 pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={chartData}
                      onClick={(e: any) => {
                        if (e && e.activePayload && e.activePayload.length > 0) {
                          const payload = e.activePayload[0].payload;
                          handleSelectMoveInternal(payload.index);
                        }
                      }}
                    >
                      <defs>
                        <linearGradient id="evalGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0.4} />
                        </linearGradient>
                      </defs>
                      <XAxis
                        dataKey="ply"
                        stroke="var(--text-muted)"
                        tick={{ fontSize: 10 }}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[-6, 6]}
                        stroke="var(--text-muted)"
                        tick={{ fontSize: 10 }}
                        tickLine={false}
                        tickFormatter={(v) => (v > 0 ? `+${v}` : `${v}`)}
                      />
                      <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" strokeDasharray="3 3" />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const data = payload[0].payload;
                            const styling = CLASSIFICATION_COLORS[data.classification as MoveClassification];
                            return (
                              <div className="p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-2xl text-xs space-y-1.5 font-mono max-w-xs">
                                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-1">
                                  <span className="font-bold text-[var(--text-primary)]">
                                    {data.moveLabel}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${styling.badge}`}
                                  >
                                    {data.classification}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="text-[var(--text-muted)]">Eval:</span>
                                  <span className="text-emerald-400 font-bold">
                                    {data.evalDisplay}
                                  </span>
                                </div>
                                {data.bestSan && data.bestSan !== data.san && (
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span className="text-[var(--text-muted)]">Best move:</span>
                                    <span className="text-emerald-400 font-bold">
                                      {data.bestSan}
                                    </span>
                                  </div>
                                )}
                                {data.cpLoss > 10 && (
                                  <div className="text-[10px] text-rose-400">
                                    Loss: -{(data.cpLoss / 100).toFixed(1)} pawns
                                  </div>
                                )}
                                {data.explanation && (
                                  <p className="text-[10px] text-[var(--text-secondary)] font-sans pt-1 border-t border-[var(--border-subtle)]">
                                    {data.explanation}
                                  </p>
                                )}
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="eval"
                        stroke="#10b981"
                        strokeWidth={2}
                        fill="url(#evalGrad)"
                        dot={renderAdvantageDot}
                        activeDot={{ r: 5, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Move Classifications Table Breakdown */}
              <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Move Classification Breakdown
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-center text-xs">
                  {(['Book', 'Best', 'Excellent', 'Good', 'Inaccuracy', 'Mistake', 'Blunder', 'Forced'] as MoveClassification[]).map((cls) => {
                    const styling = CLASSIFICATION_COLORS[cls];
                    const wCount = (counts.white as any)[cls.toLowerCase()] || 0;
                    const bCount = (counts.black as any)[cls.toLowerCase()] || 0;

                    return (
                      <div
                        key={cls}
                        className={`p-2 rounded-xl border ${styling.bg} ${styling.border} flex flex-col items-center gap-1`}
                      >
                        <span className={`text-[10px] font-bold ${styling.text}`}>
                          {styling.symbol}
                        </span>
                        <div className="flex items-center gap-1.5 text-xs font-mono font-bold">
                          <span title="White moves" className="text-slate-200">
                            {wCount}
                          </span>
                          <span className="opacity-40">/</span>
                          <span title="Black moves" className="text-slate-400">
                            {bCount}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {activeTab === 'moves' && (
            <div className="space-y-4">
              {/* Selected Move Detail Card */}
              {currentInspectedMove && (
                <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3 shadow-md">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-bold font-mono text-[var(--text-muted)]">
                        Move {currentInspectedMove.moveNumber} ({currentInspectedMove.turn === 'w' ? 'White' : 'Black'})
                      </span>
                      <span className="text-base font-mono font-extrabold text-[var(--text-primary)]">
                        {currentInspectedMove.san}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          CLASSIFICATION_COLORS[currentInspectedMove.classification].badge
                        }`}
                      >
                        {CLASSIFICATION_COLORS[currentInspectedMove.classification].symbol}
                      </span>
                      {brilliantIndices.includes(currentInspectedMove.moveIndex) && (
                        <span
                          title="Brilliant move"
                          className="px-2 py-0.5 rounded-full text-xs font-black bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                        >
                          !!
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleSelectMoveInternal(Math.max(0, selectedInternalMove - 1))}
                        disabled={selectedInternalMove === 0}
                        className="p-1.5 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-card)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                        title="Previous move"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="text-xs font-mono text-[var(--text-muted)]">
                        {selectedInternalMove + 1} / {analysis.moves.length}
                      </span>
                      <button
                        onClick={() => handleSelectMoveInternal(Math.min(analysis.moves.length - 1, selectedInternalMove + 1))}
                        disabled={selectedInternalMove >= analysis.moves.length - 1}
                        className="p-1.5 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-card)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                        title="Next move"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Evaluation & Engine Comparison Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                    <div className="p-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
                      <span className="text-[10px] text-[var(--text-muted)] uppercase block">
                        Engine Evaluation
                      </span>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-mono font-semibold text-[var(--text-secondary)]">
                          {inspectedChartItem.evalBeforeDisplay}
                        </span>
                        <ArrowRight className="w-3 h-3 text-[var(--text-muted)]" />
                        <span className="font-mono font-bold text-emerald-400">
                          {inspectedChartItem.evalDisplay}
                        </span>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
                      <span className="text-[10px] text-[var(--text-muted)] uppercase block">
                        Best Alternative
                      </span>
                      <div className="mt-1 font-mono font-bold text-emerald-400 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{currentInspectedMove.bestMove.san}</span>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
                      <span className="text-[10px] text-[var(--text-muted)] uppercase block">
                        Evaluation Change
                      </span>
                      <div className="mt-1 font-mono font-bold">
                        {currentInspectedMove.centipawnLoss > 15 ? (
                          <span className="text-rose-400">
                            -{(currentInspectedMove.centipawnLoss / 100).toFixed(1)} pawns
                          </span>
                        ) : (
                          <span className="text-emerald-400">Optimal (0.0 loss)</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Explanation Banner */}
                  <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] leading-relaxed flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                    <span>
                      {currentInspectedMove.explanation ||
                        `Played ${currentInspectedMove.san}. Stockfish evaluated ${currentInspectedMove.bestMove.san} as the top continuation.`}
                    </span>
                  </div>
                </div>
              )}

              {/* Move-by-Move List */}
              <div className="text-xs text-[var(--text-muted)]">
                Click any move below to inspect its engine evaluation and review on the board:
              </div>

              <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                {analysis.moves.map((m: MoveAnalysis) => {
                  const styling = CLASSIFICATION_COLORS[m.classification];
                  const isSelected = selectedInternalMove === m.moveIndex;

                  return (
                    <div
                      key={m.moveIndex}
                      onClick={() => handleSelectMoveInternal(m.moveIndex)}
                      className={`p-3 flex items-center justify-between gap-3 text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--accent)]/15 font-semibold border-l-4 border-l-[var(--accent)]'
                          : 'hover:bg-[var(--bg-card-hover)]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-8 font-mono text-[var(--text-muted)]">
                          {m.moveNumber}{m.turn === 'w' ? '.' : '...'}
                        </span>
                        <span className="font-mono font-bold text-sm text-[var(--text-primary)]">
                          {m.san}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${styling.bg} ${styling.text} ${styling.border}`}
                        >
                          {styling.symbol}
                        </span>
                        {brilliantIndices.includes(m.moveIndex) && (
                          <span
                            title="Brilliant move"
                            className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                          >
                            !!
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 font-mono text-xs">
                        {m.centipawnLoss > 15 && (
                          <span className="text-[11px] text-rose-400 font-sans">
                            -{(m.centipawnLoss / 100).toFixed(1)}
                          </span>
                        )}
                        {m.bestMove && m.bestMove.san !== m.san && (
                          <span className="text-[var(--text-muted)] hidden sm:inline">
                            Best: <span className="text-emerald-400 font-bold">{m.bestMove.san}</span>
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'moments' && (
            <div className="space-y-3">
              {criticalMoments.length === 0 ? (
                <div className="p-8 text-center text-xs text-[var(--text-muted)]">
                  No major blunders or critical turning points detected. Well played!
                </div>
              ) : (
                criticalMoments.map((moment, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleSelectMoveInternal(moment.moveIndex)}
                    className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/15 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
                        <AlertTriangle className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-rose-300">
                            Move {moment.moveNumber} ({moment.turn === 'w' ? 'White' : 'Black'}): {moment.san}
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.2 rounded bg-rose-900/60 text-rose-200">
                            {moment.classification}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] mt-1">
                          {moment.description}
                        </p>
                      </div>
                    </div>

                    <button className="px-3 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] text-xs font-semibold hover:border-[var(--accent)] transition-colors shrink-0 self-end sm:self-center">
                      Review Position
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 flex items-center justify-between">
          <span className="text-xs text-[var(--text-muted)]">
            Powered by Stockfish 19 UCI Engine & Master Opening Book
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-bold shadow-md hover:opacity-90 transition-opacity cursor-pointer"
          >
            Review on Chessboard
          </button>
        </div>
      </div>
    </div>
  );
};
