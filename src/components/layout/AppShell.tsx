'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Check, RotateCcw } from 'lucide-react';
import { FinanceProvider, useFinance } from '../../lib/store/financeContext';
import { ThemeProvider } from '../../lib/store/themeContext';
import { AppUpdateProvider } from '../../lib/updater/appUpdateContext';
import { Navbar } from './Navbar';
import { BottomNav } from './BottomNav';
import { TransactionModal } from '../finance/TransactionModal';
import { VoiceCommandModal } from '../finance/VoiceCommandModal';
import { ProfileModal } from '../profile/ProfileModal';
import { ResetAllDataModal } from '../common/ResetAllDataModal';
import { AppUpdateModal } from '../common/AppUpdateModal';
import { consumePendingVoiceTrigger, subscribeVoiceTrigger } from '../../lib/ai/voiceShortcut';
import { formatIDR } from '../../lib/finance/currency';
import type { Transaction } from '../../lib/types';

function AppContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isAddModalOpen, closeAddModal, initialModalType, isLoaded, deleteTransactions } = useFinance();
  const [voiceModal, setVoiceModal] = useState<{
    open: boolean;
    autoStart: boolean;
    autoSave: boolean;
    triggerId: number;
  }>({ open: false, autoStart: false, autoSave: false, triggerId: 0 });
  const [autoSavedToast, setAutoSavedToast] = useState<Transaction[] | null>(null);

  const isAuthPage = pathname === '/login' || pathname === '/register';

  useEffect(() => {
    if (!isLoaded || isAuthPage) return;

    let active = true;
    const openFromShortcut = (autoSave: boolean) => {
      if (!active) return;
      setVoiceModal({
        open: true,
        autoStart: true,
        autoSave,
        triggerId: Date.now(),
      });
    };

    void consumePendingVoiceTrigger().then((payload) => {
      if (payload) openFromShortcut(payload.autoSave);
    });

    const unsubscribe = subscribeVoiceTrigger((payload) => {
      openFromShortcut(payload.autoSave);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [isLoaded, isAuthPage]);

  useEffect(() => {
    if (!autoSavedToast) return;
    const timer = setTimeout(() => setAutoSavedToast(null), 6000);
    return () => clearTimeout(timer);
  }, [autoSavedToast]);

  if (isAuthPage) return <>{children}</>;

  const handleUndoAutoSave = () => {
    if (!autoSavedToast) return;
    deleteTransactions(autoSavedToast.map((t) => t.id));
    setAutoSavedToast(null);
  };

  const toastTotal = autoSavedToast ? autoSavedToast.reduce((sum, t) => sum + t.amount, 0) : 0;
  const toastLabel =
    autoSavedToast && autoSavedToast.length === 1
      ? autoSavedToast[0].note || 'Transaksi tersimpan'
      : `${autoSavedToast?.length ?? 0} transaksi tersimpan`;

  return (
    <div className="min-h-screen flex flex-col antialiased bg-canvas text-fg transition-colors duration-200">
      <Navbar />
      <main className="flex-1 w-full max-w-md mx-auto">
        {children}
      </main>
      <BottomNav
        onOpenVoice={() =>
          setVoiceModal({ open: true, autoStart: false, autoSave: false, triggerId: Date.now() })
        }
      />
      {autoSavedToast && autoSavedToast.length > 0 && (
        <div className="fixed bottom-20 left-0 right-0 z-50 px-4 pointer-events-none">
          <div
            role="status"
            className="max-w-md mx-auto pointer-events-auto rounded-xl bg-primary text-primary-fg border border-line px-3.5 py-2.5 shadow-lg flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">{toastLabel}</p>
                <p className="text-[11px] opacity-80 tabular-nums">{formatIDR(toastTotal)}</p>
              </div>
            </div>
            <button
              onClick={handleUndoAutoSave}
              className="h-8 px-2.5 rounded-lg bg-surface/15 hover:bg-surface/25 text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Batalkan
            </button>
          </div>
        </div>
      )}
      <TransactionModal
        isOpen={isAddModalOpen}
        onClose={closeAddModal}
        initialType={initialModalType}
      />
      <VoiceCommandModal
        key={voiceModal.triggerId}
        isOpen={voiceModal.open}
        onClose={() => setVoiceModal((prev) => ({ ...prev, open: false }))}
        autoStart={voiceModal.autoStart}
        autoSave={voiceModal.autoSave}
        onAutoSaved={(saved) => setAutoSavedToast(saved)}
      />
      <ProfileModal />
      <ResetAllDataModal />
      <AppUpdateModal />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <FinanceProvider>
        <AppUpdateProvider>
          <AppContent>{children}</AppContent>
        </AppUpdateProvider>
      </FinanceProvider>
    </ThemeProvider>
  );
}
