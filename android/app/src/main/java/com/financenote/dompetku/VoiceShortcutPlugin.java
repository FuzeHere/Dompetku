package com.financenote.dompetku;

import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "VoiceShortcut")
public class VoiceShortcutPlugin extends Plugin {

    public static final String ACTION_VOICE_ENTRY = "com.financenote.dompetku.ACTION_VOICE_ENTRY";
    public static final String EXTRA_AUTO_SAVE = "autoSave";

    private boolean pendingTrigger = false;
    private boolean pendingAutoSave = true;

    @Override
    public void load() {
        super.load();
        if (getActivity() != null) {
            inspectIntent(getActivity().getIntent(), false);
        }
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        inspectIntent(intent, true);
    }

    private void inspectIntent(Intent intent, boolean allowNotifyNow) {
        if (intent == null || !ACTION_VOICE_ENTRY.equals(intent.getAction())) {
            return;
        }
        boolean autoSave = intent.getBooleanExtra(EXTRA_AUTO_SAVE, true);
        // Clear action so activity recreation (e.g. rotation) does not re-trigger.
        intent.setAction(Intent.ACTION_MAIN);
        intent.removeExtra(EXTRA_AUTO_SAVE);

        if (allowNotifyNow && hasListeners("voiceTrigger")) {
            JSObject data = new JSObject();
            data.put("autoSave", autoSave);
            notifyListeners("voiceTrigger", data);
        } else {
            pendingTrigger = true;
            pendingAutoSave = autoSave;
        }
    }

    @PluginMethod
    public void consumePendingTrigger(PluginCall call) {
        JSObject result = new JSObject();
        result.put("triggered", pendingTrigger);
        result.put("autoSave", pendingAutoSave);
        pendingTrigger = false;
        call.resolve(result);
    }

    @PluginMethod
    public void shareBackupFile(PluginCall call) {
        String filename = call.getString("filename", "dompetku-backup.json");
        String content = call.getString("content", "");
        if (content == null || content.isEmpty()) {
            call.reject("Konten backup kosong.");
            return;
        }

        // Sanitize filename to prevent path traversal
        String safeName = filename.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (!safeName.endsWith(".json")) {
            safeName = safeName + ".json";
        }

        try {
            File outFile = new File(getContext().getCacheDir(), safeName);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(content.getBytes(StandardCharsets.UTF_8));
            }

            Uri uri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                outFile
            );

            Intent shareIntent = new Intent(Intent.ACTION_SEND);
            shareIntent.setType("application/json");
            shareIntent.putExtra(Intent.EXTRA_STREAM, uri);
            shareIntent.putExtra(Intent.EXTRA_SUBJECT, safeName);
            shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(shareIntent, "Simpan / Upload Backup ke Google Drive");
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);

            JSObject res = new JSObject();
            res.put("shared", true);
            call.resolve(res);
        } catch (IOException e) {
            call.reject("Gagal membuat file backup: " + e.getMessage());
        }
    }
}
