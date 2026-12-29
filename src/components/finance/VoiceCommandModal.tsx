'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { SpeechRecognition as NativeSpeech } from '@capacitor-community/speech-recognition';
import { X, Mic, Square, Sparkles, Loader2, Trash2, Check } from 'lucide-react';
import { useFinance, getApiBaseUrl, getAuthToken } from '../../lib/store/financeContext';
import { formatIDR } from '../../lib/finance/currency';
import { getTodayDateString } from '../../lib/finance/dates';
import type { ParsedTransaction } from '../../lib/ai/parseCommand';
import type { Transaction } from '../../lib/types';

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const TYPE_LABEL = { expense: 'Keluar', income: 'Masuk', transfer: 'Transfer' } as const;

interface VoiceCommandModalProps {
  isOpen: boolean;
  onClose: () => void;
  autoStart?: boolean;
  autoSave?: boolean;
  onAutoSaved?: (saved: Transaction[]) => void;
}

export function VoiceCommandModal({
  isOpen,
  onClose,
  autoStart = false,
  autoSave = false,
  onAutoSaved,
}: VoiceCommandModalProps) {
  if (!isOpen) return null;
  return (
    <VoiceCommandBody
      onClose={onClose}
      autoStart={autoStart}
      autoSave={autoSave}
      onAutoSaved={onAutoSaved}
    />
  );
}

function VoiceCommandBody({
  onClose,
  autoStart,
  autoSave,
  onAutoSaved,
}: {
  onClose: () => void;
  autoStart: boolean;
  autoSave: boolean;
  onAutoSaved?: (saved: Transaction[]) => void;
}) {
  const { accounts, categories, addTransactions } = useFinance();
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [items, setItems] = useState<ParsedTransaction[] | null>(null);
  const [isNative] = useState(() => Capacitor.isNativePlatform());
  const [supported] = useState(() => isNative || getRecognitionCtor() !== null);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const handlesRef = useRef<PluginListenerHandle[]>([]);
  const latestTextRef = useRef('');
  const autoAnalyzedRef = useRef(false);
  const mountedRef = useRef(true);

  const updateText = useCallback((next: string) => {
    latestTextRef.current = next;
    setText(next);
  }, []);

  const analyze = useCallback(
    async (overrideText?: string, shouldAutoSave = false) => {
      const promptText = (overrideText ?? latestTextRef.current).trim();
      if (!promptText) return;

      recRef.current?.stop();
      if (isNative) {
        NativeSpeech.stop().catch(() => {});
      }
      setListening(false);
      setLoading(true);
      setError('');
      setItems(null);

      try {
        const token = getAuthToken();
        const res = await fetch(`${getApiBaseUrl()}/api/ai/parse`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            text: promptText,
            today: getTodayDateString(),
            accounts: accounts.map(({ id, name, type }) => ({ id, name, type })),
            categories: categories.map(({ id, name, type }) => ({ id, name, type })),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!mountedRef.current) return;
        if (!res.ok) throw new Error(data.message || 'Gagal menghubungi server AI.');

        const parsed: ParsedTransaction[] = Array.isArray(data.transactions) ? data.transactions : [];
        if (parsed.length === 0) {
          setError('Tidak ada transaksi yang terdeteksi. Coba sebutkan nominal dan keperluannya.');
        } else if (shouldAutoSave) {
          const saved = addTransactions(parsed);
          onAutoSaved?.(saved);
          onClose();
        } else {
          setItems(parsed);
        }
      } catch (e) {
        if (mountedRef.current) {
          setError(e instanceof Error ? e.message : 'Terjadi kesalahan.');
        }
      } finally {
        if (mountedRef.current) {
          setLoading(false);
        }
      }
    },
    [accounts, addTransactions, categories, isNative, onAutoSaved, onClose]
  );

  const analyzeRef = useRef(analyze);
  useEffect(() => {
    analyzeRef.current = analyze;
  }, [analyze]);

  const handleSpeechStopped = useCallback(() => {
    setListening(false);
    if (autoSave && !autoAnalyzedRef.current && latestTextRef.current.trim()) {
      autoAnalyzedRef.current = true;
      void analyzeRef.current(latestTextRef.current, true);
    }
  }, [autoSave]);

  const startNative = useCallback(async () => {
    setError('');
    setItems(null);
    autoAnalyzedRef.current = false;
    try {
      const { available } = await NativeSpeech.available();
      if (!mountedRef.current) return;
      if (!available) {
        setError(
          'Layanan pengenalan suara (Google) tidak tersedia di HP ini. Ketik perintahnya atau pakai mikrofon keyboard.'
        );
        return;
      }
      const perm = await NativeSpeech.requestPermissions();
      if (!mountedRef.current) return;
      if (perm.speechRecognition !== 'granted') {
        setError('Izin mikrofon ditolak. Aktifkan di Pengaturan > Aplikasi > DompetKu > Izin.');
        return;
      }
      handlesRef.current.forEach((h) => h.remove());
      handlesRef.current = [
        await NativeSpeech.addListener('partialResults', (d) => {
          if (d.matches?.[0]) updateText(d.matches[0]);
        }),
        await NativeSpeech.addListener('listeningState', (d) => {
          if (d.status === 'stopped') handleSpeechStopped();
        }),
      ];
      setListening(true);
      await NativeSpeech.start({ language: 'id-ID', partialResults: true, popup: false });
    } catch {
      if (mountedRef.current) {
        setListening(false);
        setError('Suara tidak bisa dimulai. Coba lagi atau ketik perintahnya.');
      }
    }
  }, [handleSpeechStopped, updateText]);

  const startWeb = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = 'id-ID';
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let t = '';
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      updateText(t);
    };
    rec.onerror = (e) => {
      setError(
        e.error === 'not-allowed'
          ? 'Izin mikrofon ditolak. Izinkan mikrofon atau ketik perintahnya.'
          : 'Suara tidak terbaca. Coba lagi atau ketik perintahnya.'
      );
    };
    rec.onend = () => handleSpeechStopped();
    recRef.current = rec;
    autoAnalyzedRef.current = false;
    setError('');
    setItems(null);
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }, [handleSpeechStopped, updateText]);

  const startListeningRef = useRef<() => void>(() => {});
  useEffect(() => {
    startListeningRef.current = () => {
      if (isNative) {
        void startNative();
      } else {
        startWeb();
      }
    };
  }, [isNative, startNative, startWeb]);

  useEffect(() => {
    mountedRef.current = true;
    const handles = handlesRef;
    let timer: ReturnType<typeof setTimeout> | null = null;

    if (autoStart && supported) {
      timer = setTimeout(() => {
        if (mountedRef.current) {
          startListeningRef.current();
        }
      }, 150);
    }

    return () => {
      mountedRef.current = false;
      if (timer) clearTimeout(timer);
      recRef.current?.stop();
      handles.current.forEach((h) => h.remove());
      if (Capacitor.isNativePlatform()) NativeSpeech.stop().catch(() => {});
    };
  }, [autoStart, supported]);

  const toggleListen = () => {
    if (isNative) {
      if (listening) {
        void NativeSpeech.stop()
          .catch(() => {})
          .finally(() => handleSpeechStopped());
      } else {
        void startNative();
      }
      return;
    }
    if (listening) {
      recRef.current?.stop();
      return;
    }
    startWeb();
  };

  const accName = (id?: string) => accounts.find((a) => a.id === id)?.name || '-';
  const catName = (id?: string) => categories.find((c) => c.id === id)?.name || '-';

  const saveAll = () => {
    if (items && items.length > 0) {
      addTransactions(items);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Catat dengan suara"
    >
      <div className="w-full max-w-md bg-surface border border-line rounded-t-2xl sm:rounded-2xl p-4 space-y-4 max-h-[90vh] overflow-y-auto safe-area-bottom">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-fg flex items-center gap-2">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            {autoSave ? 'Catat Cepat (Suara)' : 'Catat dengan AI'}
          </h2>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-lg hover:bg-elevated flex items-center justify-center text-fg-muted cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[11px] text-fg-muted">
          {autoSave
            ? listening
              ? 'Mendengarkan... selesai bicara otomatis diproses & tersimpan.'
              : loading
                ? 'Memproses & menyimpan otomatis...'
                : 'Contoh: "40rb makan nasi goreng"'
            : 'Contoh: "tadi makan siang 35 ribu pakai cash, terus isi bensin 50rb"'}
        </p>

        <textarea
          value={text}
          onChange={(e) => updateText(e.target.value)}
          rows={3}
          placeholder="Ucapkan atau ketik transaksi..."
          className="w-full rounded-xl bg-elevated border border-line p-3 text-sm text-fg outline-none focus:border-line-strong resize-none"
        />

        <div className="flex gap-2">
          <button
            onClick={toggleListen}
            disabled={!supported || loading}
            className={`h-11 px-4 rounded-xl border border-line text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
              listening ? 'bg-primary text-primary-fg' : 'bg-elevated text-fg'
            }`}
          >
            {listening ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {listening ? 'Berhenti' : 'Bicara'}
          </button>
          <button
            onClick={() => void analyze(undefined, autoSave)}
            disabled={loading || !text.trim()}
            className="flex-1 h-11 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? 'Memproses...' : autoSave ? 'Proses & Simpan' : 'Proses'}
          </button>
        </div>

        {!supported && (
          <p className="text-[11px] text-fg-muted">
            Perangkat ini belum mendukung input suara di dalam app. Ketik perintah, atau pakai ikon mikrofon di keyboard.
          </p>
        )}
        {error && (
          <p className="text-xs text-red-500" role="alert">
            {error}
          </p>
        )}

        {items && (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold text-fg-muted uppercase tracking-wide">Periksa sebelum disimpan</p>
            {items.map((t, i) => (
              <div
                key={i}
                className="rounded-xl border border-line bg-elevated p-3 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-fg truncate">{t.note || catName(t.categoryId)}</p>
                  <p className="text-[11px] text-fg-muted truncate">
                    {TYPE_LABEL[t.type]} •{' '}
                    {t.type === 'transfer'
                      ? `${accName(t.accountId)} → ${accName(t.toAccountId)}`
                      : `${catName(t.categoryId)} • ${accName(t.accountId)}`}{' '}
                    • {t.date}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-xs font-semibold tabular-nums text-fg">{formatIDR(t.amount)}</span>
                  <button
                    onClick={() => setItems(items.filter((_, j) => j !== i))}
                    className="w-7 h-7 flex items-center justify-center text-fg-muted cursor-pointer"
                    aria-label="Hapus"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
            <button
              onClick={saveAll}
              disabled={items.length === 0}
              className="w-full h-11 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Check className="w-4 h-4" /> Simpan {items.length} transaksi
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
