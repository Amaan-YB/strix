/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Palette, Sliders, Sparkles, Link2 } from 'lucide-react';
import { ThemeSelector } from './ThemeSelector';
import { ChessboardSettings } from './ChessboardSettings';
import { ConnectedAccounts } from './ConnectedAccounts';
import { LiquidMetalButtonDemo } from '../ui/demo';

interface SettingsViewProps {
  initialSubTab?: 'themes' | 'chessboard' | 'accounts' | 'shaders';
  onNavigateToLibrary?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  initialSubTab = 'chessboard',
  onNavigateToLibrary,
}) => {
  const [activeTab, setActiveTab] = useState<'themes' | 'chessboard' | 'accounts' | 'shaders'>(
    initialSubTab
  );

  return (
    <div className="py-6 space-y-8">
      {/* Settings Header */}
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)] font-mono">
          Preferences & Customization
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
          System Studio
        </h1>
      </div>

      {/* Segmented Sub-Tab Switcher */}
      <div className="flex items-center gap-1.5 p-1 bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-xl w-fit flex-wrap">
        {[
          { id: 'chessboard', label: 'Chessboard Appearance', icon: Sliders },
          { id: 'themes', label: 'Interface Themes (7)', icon: Palette },
          { id: 'accounts', label: 'Connected Accounts', icon: Link2 },
          { id: 'shaders', label: 'Liquid Metal Shaders', icon: Sparkles },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                isActive
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-md font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Subtab Content */}
      <div className="pt-2">
        {activeTab === 'chessboard' && <ChessboardSettings />}
        {activeTab === 'themes' && <ThemeSelector />}
        {activeTab === 'accounts' && <ConnectedAccounts onNavigateToLibrary={onNavigateToLibrary} />}
        {activeTab === 'shaders' && (
          <div className="space-y-6 max-w-2xl">
            <LiquidMetalButtonDemo />
            <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-xs text-[var(--text-secondary)] space-y-2">
              <div className="font-semibold text-[var(--text-primary)]">Component Integration Details</div>
              <p>
                The <code>LiquidMetalButton</code> renders an interactive WebGL 2 shader using <code>@paper-design/shaders</code> with fluid velocity modulation, light reflection, and dynamic ripple propagation on click.
              </p>
              <p>
                Installed in <code>src/components/ui/liquid-metal-button.tsx</code> and aliased through <code>@/components/ui/liquid-metal-button</code> matching standard shadcn/ui conventions.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
