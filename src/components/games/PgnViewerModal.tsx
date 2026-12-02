/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Copy, Check, FileText } from 'lucide-react';
import { Modal } from '../common/Modal';
import { ImportedGame } from '../../types/integration';

interface PgnViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  game: ImportedGame | null;
}

export const PgnViewerModal: React.FC<PgnViewerModalProps> = ({
  isOpen,
  onClose,
  game,
}) => {
  const [copied, setCopied] = useState(false);

  if (!game) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(game.pgn);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${game.white_player} vs ${game.black_player}`}
      subtitle={`Raw PGN export from ${game.platform === 'lichess' ? 'Lichess' : 'Chess.com'} (${game.time_class || 'Standard'})`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="relative">
          <pre className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-secondary)] overflow-x-auto max-h-96 whitespace-pre-wrap select-all">
            {game.pgn || 'No PGN data available.'}
          </pre>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
          <span className="text-[11px] text-[var(--text-muted)] font-mono">
            {game.external_game_id}
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-medium rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              onClick={handleCopy}
              className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy PGN</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

