/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { PieceStyleId } from '../../types/theme';

import kbImg from '../../assets/pieces/metallic_staunton/k_b.png';
import qbImg from '../../assets/pieces/metallic_staunton/q_b.png';
import rbImg from '../../assets/pieces/metallic_staunton/r_b.png';
import bbImg from '../../assets/pieces/metallic_staunton/b_b.png';
import nbImg from '../../assets/pieces/metallic_staunton/n_b.png';
import pbImg from '../../assets/pieces/metallic_staunton/p_b.png';

import kwImg from '../../assets/pieces/metallic_staunton/k_w.png';
import qwImg from '../../assets/pieces/metallic_staunton/q_w.png';
import rwImg from '../../assets/pieces/metallic_staunton/r_w.png';
import bwImg from '../../assets/pieces/metallic_staunton/b_w.png';
import nwImg from '../../assets/pieces/metallic_staunton/n_w.png';
import pwImg from '../../assets/pieces/metallic_staunton/p_w.png';

export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'r' | 'n' | 'b' | 'q' | 'k';

const METALLIC_PIECES: Record<PieceColor, Record<PieceType, string>> = {
  w: {
    k: kwImg,
    q: qwImg,
    r: rwImg,
    b: bwImg,
    n: nwImg,
    p: pwImg,
  },
  b: {
    k: kbImg,
    q: qbImg,
    r: rbImg,
    b: bbImg,
    n: nbImg,
    p: pbImg,
  },
};

function renderMetallic3dPiece(type: PieceType, isWhite: boolean, className: string) {
  const color = isWhite ? 'w' : 'b';
  const src = METALLIC_PIECES[color][type];
  const alt = `${isWhite ? 'White' : 'Black'} ${type.toUpperCase()}`;
  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      className={`object-contain pointer-events-none select-none ${className}`}
      style={{ imageRendering: 'auto' }}
    />
  );
}

export interface ChessPieceProps {
  type: PieceType;
  color: PieceColor;
  style?: PieceStyleId;
  className?: string;
}

export const ChessPiece: React.FC<ChessPieceProps> = ({
  type,
  color,
  style = 'staunton',
  className = 'w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]',
}) => {
  const isWhite = color === 'w';

  switch (style) {
    case 'metallic_3d':
      return renderMetallic3dPiece(type, isWhite, className);
    case 'modern':
      return renderModernPiece(type, isWhite, className);
    case 'minimal':
      return renderMinimalPiece(type, isWhite, className);
    case 'neo':
      return renderNeoPiece(type, isWhite, className);
    case 'staunton':
    default:
      return renderStauntonPiece(type, isWhite, className);
  }
};

/* =========================================================================
   1. CLASSIC STAUNTON SVG RENDERERS (Official Tournament Standard Vectors)
   ========================================================================= */
function renderStauntonPiece(type: PieceType, isWhite: boolean, className: string) {
  if (isWhite) {
    switch (type) {
      case 'p':
        return (
          <svg
            viewBox="0 0 45 45"
            className={className}
            xmlns="http://www.w3.org/2000/svg"
            style={{ overflow: 'visible' }}
          >
            {/* White Pawn - Tournament Silhouette */}
            <path
              d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
              fill="#ffffff"
              stroke="#000000"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Subtle contour & pedestal shading */}
            <path
              d="M15 39.5c.5-4 3-7 7.5-7s7 3 7.5 7"
              stroke="#94a3b8"
              strokeWidth="1"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M18.5 25.5c1.2-.8 2.6-1.2 4-1.2s2.8.4 4 1.2"
              stroke="#cbd5e1"
              strokeWidth="0.9"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        );

      case 'n':
        return (
          <svg
            viewBox="0 0 45 45"
            className={className}
            xmlns="http://www.w3.org/2000/svg"
            style={{ overflow: 'visible' }}
          >
            {/* White Knight - Tournament Steed */}
            <g
              fill="none"
              fillRule="evenodd"
              stroke="#000000"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
            >
              <path
                fill="#ffffff"
                d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"
              />
              <path
                fill="#ffffff"
                d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3"
              />
              <path
                fill="#000000"
                d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0m5.433-9.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5"
              />
              {/* Subtle mane / neck shading curve */}
              <path
                d="M24.55 10.4c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39"
                stroke="#cbd5e1"
                strokeWidth="1.1"
                fill="none"
              />
            </g>
          </svg>
        );

      case 'b':
        return (
          <svg
            viewBox="0 0 45 45"
            className={className}
            xmlns="http://www.w3.org/2000/svg"
            style={{ overflow: 'visible' }}
          >
            {/* White Bishop - Mitre, Cleft & Finial */}
            <g
              fill="none"
              fillRule="evenodd"
              stroke="#000000"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
            >
              <g fill="#ffffff" strokeLinecap="butt">
                <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z" />
                <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
                <circle cx="22.5" cy="8" r="2.5" />
              </g>
              <path strokeLinejoin="miter" d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" />
            </g>
          </svg>
        );

      case 'r':
        return (
          <svg
            viewBox="0 0 45 45"
            className={className}
            xmlns="http://www.w3.org/2000/svg"
            style={{ overflow: 'visible' }}
          >
            {/* White Rook - Crenellations & Parapet */}
            <g
              fill="#ffffff"
              fillRule="evenodd"
              stroke="#000000"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
            >
              <path strokeLinecap="butt" d="M9 39h27v-3H9zm3-3v-4h21v4zm-1-22V9h4v2h5V9h5v2h5V9h4v5" />
              <path d="m34 14-3 3H14l-3-3" />
              <path strokeLinecap="butt" strokeLinejoin="miter" d="M31 17v12.5H14V17" />
              <path d="m31 29.5 1.5 2.5h-20l1.5-2.5" />
              <path fill="none" strokeLinejoin="miter" d="M11 14h23" />
            </g>
          </svg>
        );

      case 'q':
        return (
          <svg
            viewBox="0 0 45 45"
            className={className}
            xmlns="http://www.w3.org/2000/svg"
            style={{ overflow: 'visible' }}
          >
            {/* White Queen - Coronet & Royal Pearls */}
            <g
              fill="#ffffff"
              fillRule="evenodd"
              stroke="#000000"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
            >
              <path d="M8 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0m16.5-4.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0M41 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M16 8.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0M33 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0" />
              <path
                strokeLinecap="butt"
                d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14z"
              />
              <path
                strokeLinecap="butt"
                d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"
              />
              <path fill="none" d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" />
            </g>
          </svg>
        );

      case 'k':
        return (
          <svg
            viewBox="0 0 45 45"
            className={className}
            xmlns="http://www.w3.org/2000/svg"
            style={{ overflow: 'visible' }}
          >
            {/* White King - Cross Finial & Royal Arches */}
            <g
              fill="none"
              fillRule="evenodd"
              stroke="#000000"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
            >
              <path strokeLinejoin="miter" d="M22.5 11.63V6M20 8h5" />
              <path
                fill="#ffffff"
                strokeLinecap="butt"
                strokeLinejoin="miter"
                d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"
              />
              <path
                fill="#ffffff"
                d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10z"
              />
              <path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" />
            </g>
          </svg>
        );
    }
  } else {
    // ----------------- BLACK PIECES (Tournament Dark Onyx with Subtle Highlights) -----------------
    const blackFill = '#18181b';
    const highlightLine = '#ececec';

    switch (type) {
      case 'p':
        return (
          <svg
            viewBox="0 0 45 45"
            className={className}
            xmlns="http://www.w3.org/2000/svg"
            style={{ overflow: 'visible' }}
          >
            {/* Black Pawn - Tournament Silhouette */}
            <path
              d="M22.5 9a4 4 0 0 0-3.22 6.38 6.48 6.48 0 0 0-.87 10.65c-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47a6.46 6.46 0 0 0-.87-10.65A4.01 4.01 0 0 0 22.5 9z"
              fill={blackFill}
              stroke="#000000"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Subtle highlight ring & neck line */}
            <path
              d="M15 39.5c.5-4 3-7 7.5-7s7 3 7.5 7"
              stroke={highlightLine}
              strokeWidth="1"
              strokeLinecap="round"
              fill="none"
              opacity="0.65"
            />
            <path
              d="M18.5 25.5c1.2-.8 2.6-1.2 4-1.2s2.8.4 4 1.2"
              stroke={highlightLine}
              strokeWidth="0.9"
              strokeLinecap="round"
              fill="none"
              opacity="0.65"
            />
          </svg>
        );

      case 'n':
        return (
          <svg
            viewBox="0 0 45 45"
            className={className}
            xmlns="http://www.w3.org/2000/svg"
            style={{ overflow: 'visible' }}
          >
            {/* Black Knight - Tournament Steed */}
            <g
              fill="none"
              fillRule="evenodd"
              stroke="#000000"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
            >
              <path
                fill={blackFill}
                d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"
              />
              <path
                fill={blackFill}
                d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-1-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-2 2.5-3c1 0 1 3 1 3"
              />
              <path
                fill={highlightLine}
                stroke={highlightLine}
                d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0m5.43-9.75a.5 1.5 30 1 1-.86-.5.5 1.5 30 1 1 .86.5"
              />
              <path
                fill={highlightLine}
                stroke="none"
                d="m24.55 10.4-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34s-5.79-6.64-9.19-7.16z"
              />
            </g>
          </svg>
        );

      case 'b':
        return (
          <svg
            viewBox="0 0 45 45"
            className={className}
            xmlns="http://www.w3.org/2000/svg"
            style={{ overflow: 'visible' }}
          >
            {/* Black Bishop - Mitre, Cleft & Finial */}
            <g
              fill="none"
              fillRule="evenodd"
              stroke="#000000"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
            >
              <g fill={blackFill} strokeLinecap="butt">
                <path d="M9 36c3.4-1 10.1.4 13.5-2 3.4 2.4 10.1 1 13.5 2 0 0 1.6.5 3 2-.7 1-1.6 1-3 .5-3.4-1-10.1.5-13.5-1-3.4 1.5-10.1 0-13.5 1-1.4.5-2.3.5-3-.5 1.4-2 3-2 3-2z" />
                <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
                <circle cx="22.5" cy="8" r="2.5" />
              </g>
              <path stroke={highlightLine} strokeLinejoin="miter" d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" />
            </g>
          </svg>
        );

      case 'r':
        return (
          <svg
            viewBox="0 0 45 45"
            className={className}
            xmlns="http://www.w3.org/2000/svg"
            style={{ overflow: 'visible' }}
          >
            {/* Black Rook - Battlements & Parapet */}
            <g
              fill={blackFill}
              fillRule="evenodd"
              stroke="#000000"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
            >
              <path strokeLinecap="butt" d="M9 39h27v-3H9zm3.5-7 1.5-2.5h17l1.5 2.5zm-.5 4v-4h21v4z" />
              <path strokeLinecap="butt" strokeLinejoin="miter" d="M14 29.5v-13h17v13z" />
              <path strokeLinecap="butt" d="M14 16.5 11 14h23l-3 2.5zM11 14V9h4v2h5V9h5v2h5V9h4v5z" />
              <path
                fill="none"
                stroke={highlightLine}
                strokeLinejoin="miter"
                strokeWidth="1"
                d="M12 35.5h21m-20-4h19m-18-2h17m-17-13h17M11 14h23"
              />
            </g>
          </svg>
        );

      case 'q':
        return (
          <svg
            viewBox="0 0 45 45"
            className={className}
            xmlns="http://www.w3.org/2000/svg"
            style={{ overflow: 'visible' }}
          >
            {/* Black Queen - Coronet & Royal Pearls */}
            <g
              fillRule="evenodd"
              stroke="#000000"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
            >
              <g stroke="none" fill={blackFill}>
                <circle cx="6" cy="12" r="2.75" />
                <circle cx="14" cy="9" r="2.75" />
                <circle cx="22.5" cy="8" r="2.75" />
                <circle cx="31" cy="9" r="2.75" />
                <circle cx="39" cy="12" r="2.75" />
              </g>
              <path
                fill={blackFill}
                strokeLinecap="butt"
                d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5z"
              />
              <path
                fill={blackFill}
                strokeLinecap="butt"
                d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"
              />
              <path fill="none" strokeLinecap="butt" d="M11 38.5a35 35 1 0 0 23 0" />
              <path
                fill="none"
                stroke={highlightLine}
                d="M11 29a35 35 1 0 1 23 0m-21.5 2.5h20m-21 3a35 35 1 0 0 22 0m-23 3a35 35 1 0 0 24 0"
              />
            </g>
          </svg>
        );

      case 'k':
        return (
          <svg
            viewBox="0 0 45 45"
            className={className}
            xmlns="http://www.w3.org/2000/svg"
            style={{ overflow: 'visible' }}
          >
            {/* Black King - Cross Finial & Royal Mantle */}
            <g
              fill="none"
              fillRule="evenodd"
              stroke="#000000"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
            >
              <path strokeLinejoin="miter" d="M22.5 11.6V6" />
              <path
                fill={blackFill}
                strokeLinecap="butt"
                strokeLinejoin="miter"
                d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"
              />
              <path
                fill={blackFill}
                d="M11.5 37a22.3 22.3 0 0 0 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10z"
              />
              <path strokeLinejoin="miter" d="M20 8h5" />
              <path
                stroke={highlightLine}
                d="M32 29.5s8.5-4 6-9.7C34.1 14 25 18 22.5 24.6v2.1-2.1C20 18 9.9 14 7 19.9c-2.5 5.6 4.8 9 4.8 9"
              />
              <path
                stroke={highlightLine}
                d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"
              />
            </g>
          </svg>
        );
    }
  }
}

/* =========================================================================
   2. MODERN GEOMETRIC SVG RENDERERS (Clean Vector Silhouette & Electric Trim)
   ========================================================================= */
function renderModernPiece(type: PieceType, isWhite: boolean, className: string) {
  const fill = isWhite ? '#ffffff' : '#1e2433';
  const stroke = isWhite ? '#0f172a' : '#0a0d14';
  const trim = isWhite ? '#0284c7' : '#38bdf8';
  const inner = isWhite ? '#e2e8f0' : '#2e384d';

  return (
    <svg
      viewBox="0 0 45 45"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ overflow: 'visible' }}
    >
      {type === 'p' && (
        <g stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M12 38h21v-3.5H12V38z" fill={fill} />
          <path d="M15 34.5l3-15h9l3 15H15z" fill={fill} />
          <circle cx="22.5" cy="13.5" r="5" fill={fill} />
          <line x1="17" y1="28" x2="28" y2="28" stroke={trim} strokeWidth="1.8" />
        </g>
      )}

      {type === 'r' && (
        <g stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M11 38h23v-3.5H11V38z" fill={fill} />
          <path d="M14.5 34.5l1.5-16h13l1.5 16H14.5z" fill={fill} />
          <path d="M12.5 18.5h20v-7h-4v3h-3.5v-3h-5v3h-3.5v-3h-4v7z" fill={fill} />
          <rect x="17.5" y="24" width="10" height="2.5" rx="1" fill={trim} stroke="none" />
        </g>
      )}

      {type === 'n' && (
        <g stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M11 38h23v-3.5H11V38z" fill={fill} />
          <path
            d="M13.5 34.5c0-4 1.5-8 4-12-1-1.5-2.5 0-3.5 1l-2-2.5c3-4 8-6 12-4.5 4 2 5.5 7.5 4 12l2.5 6H13.5z"
            fill={fill}
          />
          <circle cx="23.5" cy="16" r="1.8" fill={trim} stroke="none" />
          <line x1="17" y1="29" x2="27" y2="29" stroke={trim} strokeWidth="1.6" />
        </g>
      )}

      {type === 'b' && (
        <g stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M12 38h21v-3.5H12V38z" fill={fill} />
          <path d="M14.5 34.5c1-5 4-12 8-19 4 7 7 14 8 19H14.5z" fill={fill} />
          <circle cx="22.5" cy="11.5" r="3" fill={trim} stroke={stroke} strokeWidth="1.2" />
          <line x1="19.5" y1="24" x2="25.5" y2="24" stroke={stroke} strokeWidth="1.6" />
        </g>
      )}

      {type === 'q' && (
        <g stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M11 38h23v-3.5H11V38z" fill={fill} />
          <path d="M13.5 34.5l3-16 3.5 7.5 2.5-14 2.5 14 3.5-7.5 3 16H13.5z" fill={fill} />
          <circle cx="22.5" cy="9.5" r="2.2" fill={trim} stroke="none" />
          <line x1="16" y1="29" x2="29" y2="29" stroke={trim} strokeWidth="1.6" />
        </g>
      )}

      {type === 'k' && (
        <g stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M11 38h23v-3.5H11V38z" fill={fill} />
          <path d="M14 34.5l3.5-17h15l3.5 17H14z" fill={fill} />
          <path d="M22.5 6v7M19 9.5h7" stroke={trim} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="17" y1="27" x2="28" y2="27" stroke={stroke} strokeWidth="1.6" />
        </g>
      )}
    </svg>
  );
}

/* =========================================================================
   3. MINIMAL HIGH-CONTRAST RENDERERS (Crisp Solid Vector Silhouettes)
   ========================================================================= */
function renderMinimalPiece(type: PieceType, isWhite: boolean, className: string) {
  // Solid opaque fills ensure high legibility on any square color
  const fill = isWhite ? '#ffffff' : '#111827';
  const stroke = isWhite ? '#1f2937' : '#94a3b8';
  const cutout = isWhite ? '#1f2937' : '#ffffff';

  return (
    <svg
      viewBox="0 0 45 45"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ overflow: 'visible' }}
    >
      {type === 'p' && (
        <g stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M13 38h19v-4H13v4z" fill={fill} />
          <path d="M16 34c1-5 2.5-11 4-15h5c1.5 4 3 10 4 15H16z" fill={fill} />
          <circle cx="22.5" cy="13.5" r="4.5" fill={fill} />
        </g>
      )}

      {type === 'r' && (
        <g stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 38h21v-4H12v4z" fill={fill} />
          <path d="M14.5 34V19h16v15H14.5z" fill={fill} />
          <path d="M13 19h19v-6h-3.5v3h-3.5v-3h-5v3h-3.5v-3H13v6z" fill={fill} />
          {/* Minimalist central slot */}
          <line x1="22.5" y1="23" x2="22.5" y2="30" stroke={cutout} strokeWidth="2" />
        </g>
      )}

      {type === 'n' && (
        <g stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 38h21v-4H12v4z" fill={fill} />
          <path
            d="M14 34c0-7 2.5-12 6.5-16.5-1-1.5-2.5-1-3.5 0l-2.5-2.5c3.5-4 9-4.5 12.5-1.5 2.5 2 3.5 6 1.5 11.5l2 9H14z"
            fill={fill}
          />
          <circle cx="23" cy="18.5" r="1.8" fill={cutout} stroke="none" />
        </g>
      )}

      {type === 'b' && (
        <g stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 38h21v-4H12v4z" fill={fill} />
          <path d="M14.5 34c1.5-6 4-13 8-19 4 6 6.5 13 8 19H14.5z" fill={fill} />
          <circle cx="22.5" cy="11.5" r="2.5" fill={fill} />
          {/* Cleft slot */}
          <line x1="19.5" y1="21" x2="25.5" y2="27" stroke={cutout} strokeWidth="2" />
        </g>
      )}

      {type === 'q' && (
        <g stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 38h23v-4H11v4z" fill={fill} />
          <path d="M13.5 34l2.5-15.5 4.5 6.5 2-12 2 12 4.5-6.5 2.5 15.5H13.5z" fill={fill} />
          <circle cx="15.5" cy="17" r="1.8" fill={fill} />
          <circle cx="22.5" cy="12" r="1.8" fill={fill} />
          <circle cx="29.5" cy="17" r="1.8" fill={fill} />
        </g>
      )}

      {type === 'k' && (
        <g stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 38h23v-4H11v4z" fill={fill} />
          <path d="M14 34l3.5-17.5h15l3.5 17.5H14z" fill={fill} />
          {/* Minimalist Crown Cross */}
          <path d="M22.5 7v7M19.5 10.5h6" stroke={cutout} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

/* =========================================================================
   4. NEO ANGULAR FACETED RENDERERS (Futuristic Geometric Chamfers)
   ========================================================================= */
function renderNeoPiece(type: PieceType, isWhite: boolean, className: string) {
  const baseFill = isWhite ? '#ffffff' : '#141a24';
  const edgeStroke = isWhite ? '#0f172a' : '#090d14';
  const neon = isWhite ? '#059669' : '#10b981';
  const facetShading = isWhite ? '#f1f5f9' : '#1f2736';

  return (
    <svg
      viewBox="0 0 45 45"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ overflow: 'visible' }}
    >
      {type === 'p' && (
        <g stroke={edgeStroke} strokeWidth="1.5" strokeLinejoin="bevel" strokeLinecap="square">
          <polygon points="12,38 33,38 31,34 14,34" fill={baseFill} />
          <polygon points="16,34 29,34 27,21 18,21" fill={baseFill} />
          <polygon points="22.5,7 28.5,14 22.5,20.5 16.5,14" fill={baseFill} />
          <line x1="22.5" y1="21" x2="22.5" y2="34" stroke={neon} strokeWidth="1.8" />
        </g>
      )}

      {type === 'r' && (
        <g stroke={edgeStroke} strokeWidth="1.5" strokeLinejoin="bevel" strokeLinecap="square">
          <polygon points="11,38 34,38 32,34 13,34" fill={baseFill} />
          <polygon points="15,34 30,34 28,19 17,19" fill={baseFill} />
          <polygon points="13,19 32,19 33,11 28,11 26,15 24,11 21,11 19,15 17,11 12,11" fill={baseFill} />
          <line x1="22.5" y1="16" x2="22.5" y2="34" stroke={neon} strokeWidth="1.8" />
        </g>
      )}

      {type === 'n' && (
        <g stroke={edgeStroke} strokeWidth="1.5" strokeLinejoin="bevel" strokeLinecap="square">
          <polygon points="11,38 34,38 32,34 13,34" fill={baseFill} />
          <polygon points="14,34 30,34 29,26 26,19 22,11 17,13 13,19 18,21 16,28" fill={baseFill} />
          <polygon points="21,14 26,18 20,22" fill={neon} stroke="none" />
          <line x1="18" y1="28" x2="28" y2="28" stroke={neon} strokeWidth="1.6" />
        </g>
      )}

      {type === 'b' && (
        <g stroke={edgeStroke} strokeWidth="1.5" strokeLinejoin="bevel" strokeLinecap="square">
          <polygon points="11,38 34,38 32,34 13,34" fill={baseFill} />
          <polygon points="15,34 30,34 27,24 22.5,9 18,24" fill={baseFill} />
          <polygon points="22.5,6 25.5,10 19.5,10" fill={neon} stroke="none" />
          <line x1="18" y1="23" x2="27" y2="23" stroke={neon} strokeWidth="1.8" />
        </g>
      )}

      {type === 'q' && (
        <g stroke={edgeStroke} strokeWidth="1.5" strokeLinejoin="bevel" strokeLinecap="square">
          <polygon points="11,38 34,38 32,34 13,34" fill={baseFill} />
          <polygon points="13,34 32,34 29,21 34,13 26,16 22.5,8 19,16 11,13 16,21" fill={baseFill} />
          <circle cx="22.5" cy="8" r="2" fill={neon} stroke="none" />
          <line x1="17" y1="28" x2="28" y2="28" stroke={neon} strokeWidth="1.8" />
        </g>
      )}

      {type === 'k' && (
        <g stroke={edgeStroke} strokeWidth="1.5" strokeLinejoin="bevel" strokeLinecap="square">
          <polygon points="11,38 34,38 32,34 13,34" fill={baseFill} />
          <polygon points="14,34 31,34 28,20 31,13 22.5,13 14,13 17,20" fill={baseFill} />
          <polygon points="22.5,5 24.5,8 26.5,8 24.5,10 25.5,13 22.5,11 19.5,13 20.5,10 18.5,8 20.5,8" fill={neon} stroke="none" />
          <line x1="18" y1="26" x2="27" y2="26" stroke={neon} strokeWidth="1.8" />
        </g>
      )}
    </svg>
  );
}
