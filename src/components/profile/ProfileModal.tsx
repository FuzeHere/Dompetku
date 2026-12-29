'use client';

import React, { useRef, useState } from 'react';
import {
  User,
  Check,
  X,
  Shield,
  Plus,
  RefreshCw,
  Download,
  Upload,
  FolderUp,
  HardDrive,
  LogOut,
} from 'lucide-react';
import { useFinance } from '../../lib/store/financeContext';
import { useAppUpdate } from '../../lib/updater/appUpdateContext';
import { shareOrDownloadBackup } from '../../lib/ai/voiceShortcut';
import { getTodayDateString } from '../../lib/finance/dates';

export function ProfileModal() {
  const {
    currentUser,
    profiles,
    loginOrCreateProfile,
    switchProfile,
    logoutToGuest,
    isProfileModalOpen,
    closeProfileModal,
    accounts,
    transactions,
    exportBackupJSON,
    importBackupJSON,
    lastBackupAt,
    markBackupExported,
  } = useFinance();

  const {
    installedVersion,
    status: updateStatus,
    errorMessage: updateError,
    checkManual,
  } = useAppUpdate();

  const [name, setName] = useState('');
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [backupMessage, setBackupMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isProfileModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    loginOrCreateProfile(name.trim());
    setName('');
    setIsCreatingNew(false);
  };

  const handleExportBackup = async () => {
    setIsExporting(true);
    setBackupMessage(null);
    try {
      const json = exportBackupJSON();
      const filename = `dompetku-backup-${getTodayDateString()}.json`;
      const mode = await shareOrDownloadBackup(filename, json);
      markBackupExported();
      setBackupMessage({
        ok: true,
        text:
          mode === 'shared'
            ? `File ${filename} siap disimpan — pilih Google Drive atau Penyimpanan.`
            : `File ${filename} berhasil diunduh. Upload ke Google Drive untuk cadangan.`,
      });
    } catch (err) {
      setBackupMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Gagal membuat file backup.',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBackupMessage(null);
    try {
      const content = await file.text();
      const res = importBackupJSON(content);
      if (res.ok) {
        setBackupMessage({
          ok: true,
          text: `Backup berhasil dimuat (${res.count ?? 0} transaksi dipulihkan).`,
        });
      } else {
        setBackupMessage({
          ok: false,
          text: res.message || 'Format file backup tidak valid.',
        });
      }
    } catch {
      setBackupMessage({ ok: false, text: 'Gagal membaca file backup.' });
    }
  };

  const formatBackupTime = (isoString: string | null) => {
    if (!isoString) return 'Belum pernah dibackup';
    try {
      const d = new Date(isoString);
      return d.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'Baru saja';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--scrim)] backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Profil dan Backup File"
        className="bg-surface border border-line rounded-2xl p-5 max-w-sm w-full max-h-[90vh] overflow-y-auto space-y-4 shadow-xl animate-in zoom-in-95 duration-150 text-fg"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-elevated border border-line text-fg flex items-center justify-center">
              <HardDrive className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-fg">Profil &amp; Backup File</h3>
              <p className="text-[11px] text-fg-muted">100% Offline • Simpan / Muat via Google Drive</p>
            </div>
          </div>
          <button
            onClick={closeProfileModal}
            className="w-9 h-9 rounded-lg text-fg-muted hover:text-fg hover:bg-elevated flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Section Utama: Backup & Restore File (Google Drive) */}
        <div className="bg-canvas p-3.5 rounded-xl border border-line space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-fg">Cadangan Data (.json)</p>
              <p className="text-[11px] text-fg-muted tabular-nums">
                {accounts.length} dompet • {transactions.length} transaksi
              </p>
            </div>
            <span className="text-[10px] font-mono text-fg-muted text-right">
              {formatBackupTime(lastBackupAt)}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={handleExportBackup}
              className="w-full min-h-11 px-3.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <FolderUp className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{isExporting ? 'Menyiapkan file...' : 'Simpan / Upload ke Google Drive'}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-10 px-3.5 rounded-xl bg-surface hover:bg-elevated border border-line text-fg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Load / Muat File Backup</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {backupMessage && (
            <p
              role="status"
              className={`text-[11px] leading-relaxed ${
                backupMessage.ok ? 'text-fg font-medium' : 'text-red-500'
              }`}
            >
              {backupMessage.text}
            </p>
          )}
        </div>

        {/* Profil Lokal Aktif */}
        <div className="bg-canvas p-3.5 rounded-xl border border-line space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-primary text-primary-fg font-bold text-xs flex items-center justify-center shrink-0">
                {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'D'}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-fg truncate">{currentUser.name}</p>
                <p className="text-[11px] text-fg-muted truncate">Penyimpanan lokal di perangkat ini</p>
              </div>
            </div>
            {!currentUser.isGuest && (
              <button
                onClick={logoutToGuest}
                className="w-8 h-8 rounded-lg text-fg-muted hover:text-fg hover:bg-elevated flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                title="Kembali ke profil default"
                aria-label="Kembali ke profil default"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </div>

          {profiles.length > 1 && !isCreatingNew && (
            <div className="pt-2 border-t border-line space-y-1.5 max-h-24 overflow-y-auto no-scrollbar">
              {profiles.map((p) => {
                const isActive = p.id === currentUser.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => switchProfile(p.id)}
                    className={`w-full min-h-9 flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'border-primary bg-primary text-primary-fg'
                        : 'border-line bg-surface text-fg hover:bg-elevated'
                    }`}
                  >
                    <span className="text-xs font-semibold truncate">{p.name}</span>
                    {isActive && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}

          {isCreatingNew ? (
            <form onSubmit={handleSubmit} className="space-y-2 pt-2 border-t border-line">
              <div className="relative">
                <User
                  className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  type="text"
                  placeholder="Nama profil (cth: Fairuz)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-10 bg-surface border border-line rounded-xl pl-9 pr-3 py-2 text-xs text-fg placeholder:text-fg-muted focus:outline-none focus:border-line-strong"
                  required
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreatingNew(false)}
                  className="flex-1 min-h-9 rounded-xl border border-line bg-surface text-xs font-semibold text-fg-muted cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-9 rounded-xl bg-primary text-primary-fg text-xs font-semibold cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setIsCreatingNew(true)}
              className="w-full min-h-9 rounded-lg bg-surface hover:bg-elevated text-fg-secondary hover:text-fg text-xs font-semibold border border-line transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Ubah / Tambah Nama Profil</span>
            </button>
          )}
        </div>

        {/* Versi Aplikasi & Pembaruan */}
        <div className="pt-3 border-t border-line space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-fg">
                DompetKu <span className="font-mono text-fg-secondary">v{installedVersion}</span>
              </p>
              <p className="text-[11px] text-fg-muted truncate">
                {updateStatus === 'up_to_date'
                  ? `Sudah versi terbaru (v${installedVersion})`
                  : updateStatus === 'error'
                  ? updateError || 'Gagal memeriksa pembaruan'
                  : 'Pembaruan otomatis via GitHub Releases'}
              </p>
            </div>
            <button
              type="button"
              disabled={updateStatus === 'checking'}
              onClick={async () => {
                const res = await checkManual();
                if (res?.hasUpdate) {
                  closeProfileModal();
                }
              }}
              className="min-h-10 px-3 rounded-xl bg-elevated hover:border-line-strong border border-line text-xs font-semibold text-fg flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
            >
              {updateStatus === 'checking' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Download className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{updateStatus === 'checking' ? 'Mengecek...' : 'Cek Pembaruan'}</span>
            </button>
          </div>
        </div>

        {/* Footer Security Note */}
        <div className="pt-2 border-t border-line flex items-center gap-2 text-[11px] text-fg-muted">
          <Shield className="w-4 h-4 text-fg-secondary shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>
            Semua data tersimpan 100% lokal di perangkat ini tanpa perlu server. Simpan file backup ke Google Drive secara berkala.
          </span>
        </div>
      </div>
    </div>
  );
}
