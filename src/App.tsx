/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ChessboardProvider } from './context/ChessboardContext';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { LandingHero } from './components/landing/LandingHero';
import { DashboardView } from './components/dashboard/DashboardView';
import { AICoachView } from './components/coach/AICoachView';
import { SettingsView } from './components/settings/SettingsView';
import { PlayChessView } from './components/game/PlayChessView';
import { PlayBotsView } from './components/bots/PlayBotsView';
import { BlindfoldChessView } from './components/blindfold/BlindfoldChessView';
import { GameLibraryView } from './components/games/GameLibraryView';
import { ImportedGameView } from './components/games/ImportedGameView';
import { AuthView } from './components/auth/AuthView';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { ChessBackgroundEffects } from './components/effects/ChessBackgroundEffects';
import { AnalyzeGameModal } from './components/common/AnalyzeGameModal';
import { ImportedGame } from './types/integration';
import {
  Compass,
  LayoutDashboard,
  BrainCircuit,
  Sliders,
  Palette,
  Swords,
  Library,
  EyeOff,
} from 'lucide-react';

function AppContent() {
  const [currentTab, setCurrentTab] = useState<string>('landing');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isAnalyzeModalOpen, setIsAnalyzeModalOpen] = useState(false);
  const [selectedImportedGame, setSelectedImportedGame] = useState<ImportedGame | null>(null);
  const { user } = useAuth();
  const prefersReducedMotion = useReducedMotion();

  // If user signs in while on the auth tab, automatically redirect to Dashboard
  useEffect(() => {
    if (user && currentTab === 'auth') {
      setCurrentTab('dashboard');
    }
  }, [user, currentTab]);

  // Handle URL query params (e.g. lichess_connected=true)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('lichess_connected') === 'true') {
      setCurrentTab('accounts');
    }
  }, []);

  // Listen for custom navigate events from child components
  useEffect(() => {
    const handleCustomNavigate = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail && typeof detail === 'string') {
        handleNavigate(detail);
      }
    };
    window.addEventListener('navigate', handleCustomNavigate);
    return () => window.removeEventListener('navigate', handleCustomNavigate);
  }, []);

  const handleNavigate = (tab: string) => {
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  const pageVariants = {
    initial: {
      opacity: 0,
      y: prefersReducedMotion ? 0 : 12,
    },
    animate: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.3,
        ease: [0.16, 1, 0.3, 1] as const,
      },
    },
    exit: {
      opacity: 0,
      y: prefersReducedMotion ? 0 : -8,
      transition: {
        duration: 0.2,
      },
    },
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)] text-[var(--text-primary)] transition-colors duration-300 relative selection:bg-[var(--accent)]/30">
      {/* Chess-themed ambient background effects */}
      <ChessBackgroundEffects showFloatingPieces={currentTab === 'landing'} />

      {/* Top Navigation Bar */}
      <Navbar
        currentTab={currentTab}
        onNavigate={handleNavigate}
        onOpenAnalyzeModal={() => setIsAnalyzeModalOpen(true)}
        onOpenAuthModal={() => handleNavigate('auth')}
      />

      {/* Main Body Layout with Collapsible Sidebar */}
      <div className="flex-1 flex max-w-7xl w-full mx-auto relative z-10">
        {/* Collapsible Animated Sidebar */}
        <Sidebar
          currentTab={currentTab}
          onNavigate={handleNavigate}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        />

        {/* Dynamic Route View with Smooth Page Transition */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 pb-16 min-w-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentTab}
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="w-full"
            >
              {currentTab === 'landing' && (
                <LandingHero
                  onExploreDashboard={() => handleNavigate('dashboard')}
                  onCustomizeBoard={() => handleNavigate('chessboard')}
                  onOpenCoachHub={() => handleNavigate('coach')}
                  onPlayChess={() => handleNavigate('play')}
                  onOpenBlindfold={() => handleNavigate('blindfold')}
                />
              )}

              {/* Play vs Real-PGN Grandmaster AI Bots */}
              {currentTab === 'bots' && (
                <PlayBotsView
                  onNavigateToLibrary={() => handleNavigate('library')}
                />
              )}

              {/* Blindfold Chess with Voice-Based Moves */}
              {currentTab === 'blindfold' && (
                <BlindfoldChessView
                  onNavigateToLibrary={() => handleNavigate('library')}
                />
              )}

              {/* Authoritative Rules Engine / Play Chess Arena */}
              {currentTab === 'play' && (
                <PlayChessView
                  onCustomizeBoard={() => handleNavigate('chessboard')}
                />
              )}

              {/* Protected Player Dashboard */}
              {currentTab === 'dashboard' && (
                <ProtectedRoute
                  fallbackTitle="Player Dashboard Access"
                  fallbackDescription="Sign in to view your personalized rating trends, games analysis, and daily training tasks."
                >
                  <DashboardView
                    onReviewGame={() => handleNavigate('coach')}
                    onOpenCoachHub={() => handleNavigate('coach')}
                  />
                </ProtectedRoute>
              )}

              {/* Protected Game Library */}
              {currentTab === 'library' && (
                <ProtectedRoute
                  fallbackTitle="Game Library Access"
                  fallbackDescription="Sign in to view, replay, and analyze your imported chess games from Lichess and Chess.com."
                >
                  <GameLibraryView
                    onViewGame={(game) => {
                      setSelectedImportedGame(game);
                      handleNavigate('game-viewer');
                    }}
                    onConnectAccounts={() => handleNavigate('accounts')}
                  />
                </ProtectedRoute>
              )}

              {/* Replay & Inspect Imported Game on Chessboard */}
              {currentTab === 'game-viewer' && selectedImportedGame && (
                <ProtectedRoute
                  fallbackTitle="Game Viewer Access"
                  fallbackDescription="Sign in to replay and analyze this imported game."
                >
                  <ImportedGameView
                    game={selectedImportedGame}
                    onBack={() => handleNavigate('library')}
                  />
                </ProtectedRoute>
              )}

              {/* Protected AI Coach Hub */}
              {currentTab === 'coach' && (
                <ProtectedRoute
                  fallbackTitle="AI Coach Hub Access"
                  fallbackDescription="Sign in to access interactive grandmaster coaching and deep move-by-move annotations."
                >
                  <AICoachView />
                </ProtectedRoute>
              )}

              {currentTab === 'chessboard' && (
                <SettingsView
                  initialSubTab="chessboard"
                  onNavigateToLibrary={() => handleNavigate('library')}
                />
              )}

              {currentTab === 'themes' && (
                <SettingsView
                  initialSubTab="themes"
                  onNavigateToLibrary={() => handleNavigate('library')}
                />
              )}

              {currentTab === 'accounts' && (
                <SettingsView
                  initialSubTab="accounts"
                  onNavigateToLibrary={() => handleNavigate('library')}
                />
              )}

              {currentTab === 'auth' && (
                <AuthView
                  onSuccess={() => handleNavigate('dashboard')}
                  onBackToHome={() => handleNavigate('landing')}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (Hidden on Desktop) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-subtle)] flex items-center justify-around py-2 px-1">
        {[
          { id: 'landing', label: 'Home', icon: Compass },
          { id: 'blindfold', label: 'Blindfold', icon: EyeOff },
          { id: 'play', label: 'Play', icon: Swords },
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'library', label: 'Library', icon: Library },
          { id: 'coach', label: 'Coach', icon: BrainCircuit },
          { id: 'chessboard', label: 'Board', icon: Sliders },
          { id: 'themes', label: 'Themes', icon: Palette },
        ].map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNavigate(item.id)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* PGN / Game Analysis Modal */}
      <AnalyzeGameModal
        isOpen={isAnalyzeModalOpen}
        onClose={() => setIsAnalyzeModalOpen(false)}
        onGameLoaded={() => handleNavigate('coach')}
      />

      {/* Clean Domain Footer */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/30 py-6 text-center text-xs text-[var(--text-muted)] relative z-10">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[var(--text-primary)]">
              Grandmaster AI
            </span>
            <span aria-hidden="true">·</span>
            <span>Personalized Chess Coaching & Multi-Platform Game Imports</span>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span>Lichess & Chess.com Compatible</span>
            <span aria-hidden="true">·</span>
            <span>Stockfish 19 UCI Engine</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ChessboardProvider>
          <AppContent />
        </ChessboardProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
