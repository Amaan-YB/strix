/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface BestMoveArrowProps {
  from: string; // e.g. 'e2'
  to: string;   // e.g. 'e4'
  isFlipped?: boolean;
  color?: string; // Hex or CSS color
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export const BestMoveArrow: React.FC<BestMoveArrowProps> = ({
  from,
  to,
  isFlipped = false,
  color = '#10b981', // Emerald green
}) => {
  if (!from || !to || from.length < 2 || to.length < 2) return null;

  const activeFiles = isFlipped ? [...FILES].reverse() : FILES;
  const activeRanks = isFlipped ? [...RANKS].reverse() : RANKS;

  const fromFile = from[0];
  const fromRank = from[1];
  const toFile = to[0];
  const toRank = to[1];

  const fromCol = activeFiles.indexOf(fromFile);
  const fromRow = activeRanks.indexOf(fromRank);
  const toCol = activeFiles.indexOf(toFile);
  const toRow = activeRanks.indexOf(toRank);

  if (fromCol === -1 || fromRow === -1 || toCol === -1 || toRow === -1) {
    return null;
  }

  // Board coordinate space: 0 to 800 (100 units per square)
  const squareSize = 100;
  const x1 = fromCol * squareSize + squareSize / 2;
  const y1 = fromRow * squareSize + squareSize / 2;
  const x2 = toCol * squareSize + squareSize / 2;
  const y2 = toRow * squareSize + squareSize / 2;

  // Vector calculation
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.sqrt(dx * dx + dy * dy);

  if (length === 0) return null;

  // Start arrow slightly outside origin dot for a clean, detached look
  const startOffset = 10;
  const startScale = startOffset / length;
  const startX = x1 + dx * startScale;
  const startY = y1 + dy * startScale;

  // Shorten endpoint comfortably inside the destination square so it doesn't crowd pieces
  const shortenedLength = Math.max(10, length - 28);
  const scale = shortenedLength / length;
  const targetX = x1 + dx * scale;
  const targetY = y1 + dy * scale;

  const markerId = `arrowhead-${from}-${to}`;

  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none z-30 transition-opacity duration-200"
      viewBox="0 0 800 800"
      preserveAspectRatio="none"
      shapeRendering="geometricPrecision"
    >
      <defs>
        <marker
          id={markerId}
          viewBox="0 0 12 12"
          refX="7.5"
          refY="6"
          markerWidth="8"
          markerHeight="8"
          orient="auto-start-reverse"
        >
          <path
            d="M 1.5 2.5 L 9.5 6 L 1.5 9.5 z"
            fill={color}
            fillOpacity="0.82"
            stroke={color}
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </marker>
        <filter id="arrow-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="2.5" floodColor="#000000" floodOpacity="0.38" />
        </filter>
      </defs>

      {/* Origin Square subtle dot */}
      <circle
        cx={x1}
        cy={y1}
        r="10"
        fill={color}
        fillOpacity="0.7"
        stroke="#ffffff"
        strokeWidth="2"
        strokeOpacity="0.85"
        filter="url(#arrow-glow)"
      />

      {/* Target Square Ring: refined radius & stroke thickness */}
      <circle
        cx={x2}
        cy={y2}
        r="24"
        fill="none"
        stroke={color}
        strokeWidth="3.5"
        strokeDasharray="5 3"
        strokeOpacity="0.7"
      />

      {/* Refined Arrow Shaft (11.5px thickness, ~23% reduction from 15px) */}
      <line
        x1={startX}
        y1={startY}
        x2={targetX}
        y2={targetY}
        stroke={color}
        strokeWidth="11.5"
        strokeLinecap="round"
        strokeOpacity="0.75"
        markerEnd={`url(#${markerId})`}
        filter="url(#arrow-glow)"
      />
    </svg>
  );
};
