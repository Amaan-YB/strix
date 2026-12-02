/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * UserArrows – renders all user right-click arrows in a SINGLE SVG overlay
 * that covers the 8×8 board grid exactly.
 *
 * Coordinate system
 * -----------------
 * viewBox = "0 0 800 800" with preserveAspectRatio="xMidYMid meet"
 * (meet keeps the aspect ratio square even if the CSS box is ever slightly
 * non-square, so coordinates stay accurate for all board sizes).
 *
 * Each square = 100 × 100 units.
 * Centre of square at (col, row) = (col*100 + 50, row*100 + 50).
 *
 * Arrow geometry
 * --------------
 * • The arrowhead is a filled triangle whose TIP sits exactly at the
 *   destination square centre.
 * • The shaft starts 20 units from the from-square centre (so it doesn't
 *   cover the origin highlight dot) and ends where the arrowhead base begins.
 * • All offsets are in viewBox units, independent of board pixel size.
 */

import React from 'react';

const FILES  = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS  = ['8', '7', '6', '5', '4', '3', '2', '1']; // row 0 = rank 8

export interface DrawnArrow {
  from:  string; // e.g. 'e2'
  to:    string; // e.g. 'e4'
  color: string; // CSS colour string
}

interface UserArrowsProps {
  arrows:    DrawnArrow[];
  isFlipped: boolean;
}

/** Convert a square name to its (col, row) index in the displayed grid. */
function squareToGrid(square: string, isFlipped: boolean): { col: number; row: number } | null {
  if (!square || square.length < 2) return null;
  const file = square[0];
  const rank = square[1];

  const activeFiles = isFlipped ? [...FILES].reverse() : FILES;
  const activeRanks = isFlipped ? [...RANKS].reverse() : RANKS;

  const col = activeFiles.indexOf(file);
  const row = activeRanks.indexOf(rank);
  if (col === -1 || row === -1) return null;
  return { col, row };
}

/** Centre of a grid cell in viewBox units. */
function cellCentre(col: number, row: number): { x: number; y: number } {
  return { x: col * 100 + 50, y: row * 100 + 50 };
}

interface ArrowPathProps {
  arrow:     DrawnArrow;
  idx:       number;
  isFlipped: boolean;
}

/** Renders one arrow (shaft + arrowhead) as SVG elements. */
const ArrowPath: React.FC<ArrowPathProps> = ({ arrow, idx, isFlipped }) => {
  const fromGrid = squareToGrid(arrow.from, isFlipped);
  const toGrid   = squareToGrid(arrow.to,   isFlipped);
  if (!fromGrid || !toGrid) return null;

  const c1 = cellCentre(fromGrid.col, fromGrid.row);
  const c2 = cellCentre(toGrid.col,   toGrid.row);

  if (c1.x === c2.x && c1.y === c2.y) return null; // same square, nothing to draw

  const dx  = c2.x - c1.x;
  const dy  = c2.y - c1.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  const ux  = dx / len; // unit vector x
  const uy  = dy / len; // unit vector y

  // Arrow geometry constants (all in viewBox units)
  const SHAFT_WIDTH      = 14;   // half-width of shaft
  const HEAD_LENGTH      = 30;   // tip-to-base length of arrowhead
  const HEAD_HALF_WIDTH  = 22;   // half-width at arrowhead base
  const SHAFT_START_GAP  = 18;   // gap from origin centre to shaft start
  const SHAFT_END_OFFSET = HEAD_LENGTH; // shaft ends where arrowhead base begins

  // Shaft start: a small gap from origin centre
  const shaftStartX = c1.x + ux * SHAFT_START_GAP;
  const shaftStartY = c1.y + uy * SHAFT_START_GAP;

  // Arrowhead base: HEAD_LENGTH units before the destination centre
  const baseX = c2.x - ux * HEAD_LENGTH;
  const baseY = c2.y - uy * HEAD_LENGTH;

  // Shaft end (same as arrowhead base)
  const shaftEndX = baseX;
  const shaftEndY = baseY;

  // Perpendicular unit vector (for shaft width + head width)
  const px = -uy;
  const py =  ux;

  // Shaft rectangle corners (4 points)
  const s1x = shaftStartX + px * SHAFT_WIDTH;
  const s1y = shaftStartY + py * SHAFT_WIDTH;
  const s2x = shaftStartX - px * SHAFT_WIDTH;
  const s2y = shaftStartY - py * SHAFT_WIDTH;
  const s3x = shaftEndX   - px * SHAFT_WIDTH;
  const s3y = shaftEndY   - py * SHAFT_WIDTH;
  const s4x = shaftEndX   + px * SHAFT_WIDTH;
  const s4y = shaftEndY   + py * SHAFT_WIDTH;

  // Arrowhead triangle: tip at destination centre, base two corners
  const h1x = c2.x; // tip
  const h1y = c2.y;
  const h2x = baseX + px * HEAD_HALF_WIDTH; // base left
  const h2y = baseY + py * HEAD_HALF_WIDTH;
  const h3x = baseX - px * HEAD_HALF_WIDTH; // base right
  const h3y = baseY - py * HEAD_HALF_WIDTH;

  const shaftPath = `M ${s1x},${s1y} L ${s2x},${s2y} L ${s3x},${s3y} L ${s4x},${s4y} Z`;
  const headPath  = `M ${h1x},${h1y} L ${h2x},${h2y} L ${h3x},${h3y} Z`;

  // Unique filter id per arrow to avoid SVG filter id collisions
  const filterId = `ua-shadow-${idx}`;

  return (
    <g key={`ua-${idx}`}>
      <defs>
        <filter id={filterId} x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="1" stdDeviation="2" floodColor="#000" floodOpacity="0.4" />
        </filter>
      </defs>

      {/* Origin dot */}
      <circle
        cx={c1.x}
        cy={c1.y}
        r={SHAFT_WIDTH * 0.9}
        fill={arrow.color}
        fillOpacity={0.72}
        stroke="#fff"
        strokeWidth={2.5}
        strokeOpacity={0.8}
        filter={`url(#${filterId})`}
      />

      {/* Arrow shaft */}
      <path
        d={shaftPath}
        fill={arrow.color}
        fillOpacity={0.78}
        filter={`url(#${filterId})`}
      />

      {/* Arrowhead */}
      <path
        d={headPath}
        fill={arrow.color}
        fillOpacity={0.9}
        filter={`url(#${filterId})`}
      />
    </g>
  );
};

export const UserArrows: React.FC<UserArrowsProps> = ({ arrows, isFlipped }) => {
  if (arrows.length === 0) return null;

  return (
    <svg
      /**
       * Cover the grid exactly.
       * "xMidYMid meet" preserves square aspect ratio, keeping every
       * square exactly 100×100 units regardless of the CSS pixel size.
       */
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: 35 }}
      viewBox="0 0 800 800"
      preserveAspectRatio="xMidYMid meet"
    >
      {arrows.map((arrow, idx) => (
        <ArrowPath
          key={`${arrow.from}-${arrow.to}-${idx}`}
          arrow={arrow}
          idx={idx}
          isFlipped={isFlipped}
        />
      ))}
    </svg>
  );
};

