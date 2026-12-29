import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface VoiceTriggerPayload {
  autoSave: boolean;
}

interface VoiceShortcutNativePlugin {
  consumePendingTrigger(): Promise<{ triggered: boolean; autoSave?: boolean }>;
  shareBackupFile(options: { filename: string; content: string }): Promise<{ shared: boolean }>;
  addListener(
    eventName: 'voiceTrigger',
    listenerFunc: (data: { autoSave?: boolean }) => void
  ): Promise<PluginListenerHandle>;
}

const VoiceShortcutNative = registerPlugin<VoiceShortcutNativePlugin>('VoiceShortcut');

/**
 * Cek apakah aplikasi dibuka dari Widget / App Shortcut Android (atau URL ?voice=1 di web).
 */
export async function consumePendingVoiceTrigger(): Promise<VoiceTriggerPayload | null> {
  if (typeof window === 'undefined') return null;

  if (Capacitor.isNativePlatform()) {
    try {
      const res = await VoiceShortcutNative.consumePendingTrigger();
      if (res?.triggered) {
        return { autoSave: res.autoSave !== false };
      }
    } catch {
      // Abaikan jika plugin belum tersedia di APK versi lama
    }
    return null;
  }

  const params = new URLSearchParams(window.location.search);
  if (params.get('voice') === '1') {
    const autoSave = params.get('autosave') !== '0';
    params.delete('voice');
    params.delete('autosave');
    const nextSearch = params.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', nextUrl);
    return { autoSave };
  }

  return null;
}

/**
 * Dengarkan trigger baru saat aplikasi sudah berjalan di background (warm start).
 */
export function subscribeVoiceTrigger(onTrigger: (payload: VoiceTriggerPayload) => void): () => void {
  if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) {
    return () => {};
  }

  let disposed = false;
  let handle: PluginListenerHandle | null = null;

  VoiceShortcutNative.addListener('voiceTrigger', (data) => {
    if (!disposed) {
      onTrigger({ autoSave: data?.autoSave !== false });
    }
  })
    .then((h) => {
      if (disposed) {
        h.remove().catch(() => {});
      } else {
        handle = h;
      }
    })
    .catch(() => {});

  return () => {
    disposed = true;
    handle?.remove().catch(() => {});
  };
}

/**
 * Bagikan/simpan file backup JSON.
 * - Di Android APK: membuka Android Share Sheet agar bisa langsung dipilih "Simpan ke Google Drive".
 * - Di Web/Desktop: mengunduh file .json langsung.
 */
export async function shareOrDownloadBackup(filename: string, content: string): Promise<'shared' | 'downloaded'> {
  if (Capacitor.isNativePlatform()) {
    await VoiceShortcutNative.shareBackupFile({ filename, content });
    return 'shared';
  }

  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return 'downloaded';
}
