/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface ChessBackgroundEffectsProps {
  intensity?: 'subtle' | 'moderate';
  showFloatingPieces?: boolean;
}

export const ChessBackgroundEffects: React.FC<ChessBackgroundEffectsProps> = ({
  intensity = 'subtle',
  showFloatingPieces = true,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const filterId = useId();

  // Floating piece configurations with slow, gentle orbits
  const floatingElements = [
    { type: 'king', x: '10%', y: '18%', size: 90, duration: 22, delay: 0 },
    { type: 'knight', x: '82%', y: '24%', size: 100, duration: 28, delay: 2 },
    { type: 'queen', x: '14%', y: '72%', size: 85, duration: 25, delay: 4 },
    { type: 'rook', x: '88%', y: '78%', size: 95, duration: 30, delay: 1 },
    { type: 'bishop', x: '48%', y: '88%', size: 75, duration: 26, delay: 3 },
  ];

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 select-none"
    >
      {/* Dynamic ambient spotlight glow matching current theme accent */}
      <div
        className="absolute -top-[20%] left-1/2 -translate-x-1/2 w-[900px] h-[550px] rounded-full blur-[120px] opacity-25 transition-colors duration-700"
        style={{
          background: `radial-gradient(circle, var(--accent) 0%, transparent 70%)`,
        }}
      />

      {/* Secondary gentle bottom glow */}
      <div
        className="absolute -bottom-[25%] right-[10%] w-[650px] h-[500px] rounded-full blur-[140px] opacity-15 transition-colors duration-700"
        style={{
          background: `radial-gradient(circle, var(--accent) 0%, transparent 65%)`,
        }}
      />

      {/* Subtle fine grid overlay */}
      <div className="absolute inset-0 chess-grid-pattern opacity-40" />

      {/* Floating Chess Silhouette Outlines */}
      {showFloatingPieces &&
        !prefersReducedMotion &&
        floatingElements.map((el, i) => (
          <motion.div
            key={i}
            className="absolute hidden md:block opacity-[0.035] text-[var(--accent)]"
            style={{
              left: el.x,
              top: el.y,
              width: el.size,
              height: el.size,
            }}
            animate={{
              y: ['0px', '-18px', '8px', '0px'],
              rotate: [0, 4, -4, 0],
            }}
            transition={{
              duration: el.duration,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: el.delay,
            }}
          >
            {el.type === 'king' && (
              <svg viewBox="0 0 100 100" fill="currentColor" className="w-full h-full">
                <path d="M50 15v15M42 22h16M30 40h40l-5 35H35L30 40zM25 80h50v5H25z" stroke="currentColor" strokeWidth="3" fill="none" />
                <circle cx="50" cy="35" r="4" fill="currentColor" />
              </svg>
            )}
            {el.type === 'knight' && (
              <svg viewBox="0 0 100 100" fill="currentColor" className="w-full h-full">
                <path d="M50 20c-15 0-25 10-25 25 0 8 5 15 12 18-5 5-7 12-7 17h40c0-15-5-25-10-30 8-5 10-15 10-22 0-5-5-8-20-8z" stroke="currentColor" strokeWidth="3" fill="none" />
              </svg>
            )}
            {el.type === 'queen' && (
              <svg viewBox="0 0 100 100" fill="currentColor" className="w-full h-full">
                <path d="M25 75h50v5H25zM28 70l-8-35 18 15 12-20 12 20 18-15-8 35H28z" stroke="currentColor" strokeWidth="3" fill="none" />
                <circle cx="20" cy="32" r="3" fill="currentColor" />
                <circle cx="50" cy="27" r="3" fill="currentColor" />
                <circle cx="80" cy="32" r="3" fill="currentColor" />
              </svg>
            )}
            {el.type === 'rook' && (
              <svg viewBox="0 0 100 100" fill="currentColor" className="w-full h-full">
                <path d="M30 30h40v12H30zm0 12l5 30h30l5-30H30zM25 78h50v6H25z" stroke="currentColor" strokeWidth="3" fill="none" />
                <path d="M35 30v-8h8v8m6-8h8v8" stroke="currentColor" strokeWidth="3" />
              </svg>
            )}
            {el.type === 'bishop' && (
              <svg viewBox="0 0 100 100" fill="currentColor" className="w-full h-full">
                <circle cx="50" cy="22" r="4" fill="currentColor" />
                <path d="M35 75h30M38 75c0-15 4-25 12-45 8 20 12 30 12 45H38z" stroke="currentColor" strokeWidth="3" fill="none" />
              </svg>
            )}
          </motion.div>
        ))}
    </div>
  );
};
