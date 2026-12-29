'use client';

import React from 'react';
import { Wallet2, Sun, Moon, HardDrive, RotateCcw } from 'lucide-react';
import { formatDateIndo, getTodayDateString } from '../../lib/finance/dates';
import { useFinance } from '../../lib/store/financeContext';
import { useTheme } from '../../lib/store/themeContext';

export function Navbar() {
  const todayStr = getTodayDateString();
  const { currentUser, openProfileModal, openResetModal } = useFinance();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-30 w-full bg-canvas/90 backdrop-blur-md border-b border-line px-4 py-2.5 transition-colors duration-200">
      <div className="max-w-md mx-auto flex items-center justify-between gap-2">
        {/* Brand & Date */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-primary text-primary-fg flex items-center justify-center shrink-0">
            <Wallet2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold tracking-tight text-fg leading-tight">DompetKu</h1>
            <p className="font-mono text-[11px] text-fg-muted truncate">
              {formatDateIndo(todayStr, true)}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={openProfileModal}
            className="flex items-center gap-2 min-h-10 px-3 rounded-xl bg-surface hover:bg-elevated border border-line text-fg text-xs font-semibold transition-colors duration-150 cursor-pointer"
            title="Profil & Backup File (Google Drive)"
            aria-label="Profil & Backup File"
          >
            <HardDrive className="w-3.5 h-3.5 text-fg-secondary shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="text-xs max-w-[76px] truncate font-medium">
              {currentUser.isGuest ? 'Backup' : currentUser.name}
            </span>
          </button>

          <button
            onClick={toggleTheme}
            className="w-10 h-10 rounded-xl bg-surface hover:bg-elevated border border-line text-fg flex items-center justify-center transition-colors duration-150 cursor-pointer"
            aria-label={theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
            title={theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>

          <button
            onClick={openResetModal}
            className="w-10 h-10 rounded-xl bg-surface hover:bg-elevated border border-line text-fg-secondary hover:text-fg flex items-center justify-center transition-colors duration-150 cursor-pointer"
            aria-label="Reset Semua Data"
            title="Reset Semua Data"
          >
            <RotateCcw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
