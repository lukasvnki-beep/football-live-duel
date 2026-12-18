package app.footballliveduel;

import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import androidx.browser.customtabs.CustomTabsIntent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Same plugin name as on iPhone (NativeApp.swift), so native.js works unchanged.
// web(): opens Google's sign-in page in a Chrome Custom Tab (Google refuses sign-in inside a WebView)
// and resolves with the redirect URL (com.googleusercontent.apps.<id>:/oauth2redirect?code=...).
// The redirect comes back to MainActivity through the intent filter in AndroidManifest.xml.
@CapacitorPlugin(name = "NativeAuth")
public class NativeAuthPlugin extends Plugin {

    private String pendingId = null;
    private boolean opened = false;

    @PluginMethod
    public void web(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) {
            call.reject("Invalid URL");
            return;
        }
        PluginCall old = pendingId == null ? null : bridge.getSavedCall(pendingId);
        if (old != null) {
            old.reject("Cancelled", "CANCELED");
            bridge.releaseCall(old);
        }
        call.setKeepAlive(true);
        bridge.saveCall(call);
        pendingId = call.getCallbackId();
        opened = true;
        new CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(getActivity(), Uri.parse(url));
    }

    // Sign in with Apple is iPhone only (the app hides the button on Android)
    @PluginMethod
    public void apple(PluginCall call) {
        call.reject("Not available on Android", "UNAVAILABLE");
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        Uri data = intent == null ? null : intent.getData();
        if (data == null || data.getScheme() == null || !data.getScheme().startsWith("com.googleusercontent.apps.")) return;
        PluginCall call = pendingId == null ? null : bridge.getSavedCall(pendingId);
        pendingId = null;
        opened = false;
        if (call == null) return;
        JSObject r = new JSObject();
        r.put("url", data.toString());
        call.resolve(r);
        bridge.releaseCall(call);
    }

    // Back in the app without a redirect = the person closed the sign-in tab
    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (!opened) return;
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            if (!opened || pendingId == null) return;
            PluginCall call = bridge.getSavedCall(pendingId);
            pendingId = null;
            opened = false;
            if (call == null) return;
            call.reject("Cancelled", "CANCELED");
            bridge.releaseCall(call);
        }, 800);
    }
}
