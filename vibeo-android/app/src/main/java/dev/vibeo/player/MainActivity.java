package dev.vibeo.player;

import android.app.Activity;
import android.app.PictureInPictureParams;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Rational;
import android.view.ViewTreeObserver;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.webkit.WebViewAssetLoader;

import java.util.Locale;

/** Shows the packed web app full screen and connects it to the phone. */
public class MainActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/index.html";
    private static final int PICK_VIDEO = 1;

    private WebView web;
    private ValueCallback<Uri[]> picking;
    private boolean playing;
    private boolean ready;
    private int safeTop, safeBottom;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().setDecorFitsSystemWindows(false);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);

        FrameLayout root = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.paper));
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        root.addView(web);
        setContentView(root);
        // Keep the logo up until the page has its first screen in place, but never for long.
        root.getViewTreeObserver().addOnPreDrawListener(new ViewTreeObserver.OnPreDrawListener() {
            @Override
            public boolean onPreDraw() {
                if (ready) root.getViewTreeObserver().removeOnPreDrawListener(this);
                return ready;
            }
        });
        root.postDelayed(this::showPage, 3000);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setSupportZoom(false);

        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().startsWith(HOME); // nothing but the app itself loads here
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                sendInsets();
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                recreate();
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (picking != null) picking.onReceiveValue(null);
                picking = callback;
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("video/*");
                try {
                    startActivityForResult(pick, PICK_VIDEO);
                    return true;
                } catch (android.content.ActivityNotFoundException e) {
                    picking = null;
                    return false;
                }
            }
        });
        web.addJavascriptInterface(new Bridge(), "VibeoNative");

        root.setOnApplyWindowInsetsListener((view, insets) -> {
            Insets bars = insets.getInsets(WindowInsets.Type.systemBars());
            Insets keyboard = insets.getInsets(WindowInsets.Type.ime());
            // With the keyboard up the page gets shorter, so text fields stay in sight.
            root.setPadding(0, 0, 0, keyboard.bottom);
            safeTop = bars.top;
            safeBottom = keyboard.bottom > 0 ? 0 : bars.bottom;
            sendInsets();
            return WindowInsets.CONSUMED;
        });

        String place = saved == null ? null : saved.getString("place");
        web.loadUrl(place != null && place.startsWith(HOME) ? place : HOME);
    }

    private void run(String script) {
        web.evaluateJavascript(script, null);
    }

    private void showPage() {
        ready = true;
        web.invalidate();
    }

    private void sendInsets() {
        float density = getResources().getDisplayMetrics().density;
        run(String.format(Locale.US, "window.V && V.setInsets && V.setInsets(%.2f, %.2f)", safeTop / density, safeBottom / density));
    }

    /** What the page can ask the phone to do. Calls arrive on another thread. */
    private class Bridge {
        @JavascriptInterface
        public void ready() {
            runOnUiThread(() -> {
                sendInsets();
                web.evaluateJavascript("0", done -> showPage()); // runs after the insets are applied
            });
        }

        @JavascriptInterface
        public void bars(boolean whiteStatus, boolean whiteNavigation) {
            runOnUiThread(() -> {
                WindowInsetsController bars = getWindow().getInsetsController();
                int status = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS;
                int navigation = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                if (bars != null) bars.setSystemBarsAppearance((whiteStatus ? 0 : status) | (whiteNavigation ? 0 : navigation), status | navigation);
            });
        }

        @JavascriptInterface
        public void playing(boolean on) {
            runOnUiThread(() -> {
                if (on == playing) return;
                playing = on;
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                if (Build.VERSION.SDK_INT >= 31) setPictureInPictureParams(pipParams());
            });
        }

        @JavascriptInterface
        public void fullscreen(boolean on) {
            runOnUiThread(() -> {
                setRequestedOrientation(on ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
                WindowInsetsController bars = getWindow().getInsetsController();
                if (bars == null) return;
                bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                if (on) bars.hide(WindowInsets.Type.systemBars()); else bars.show(WindowInsets.Type.systemBars());
            });
        }

        @JavascriptInterface
        public void share(String text) {
            runOnUiThread(() -> startActivity(Intent.createChooser(
                    new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null)));
        }
    }

    private PictureInPictureParams pipParams() {
        PictureInPictureParams.Builder params = new PictureInPictureParams.Builder().setAspectRatio(new Rational(16, 9));
        if (Build.VERSION.SDK_INT >= 31) params.setAutoEnterEnabled(playing);
        return params.build();
    }

    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (Build.VERSION.SDK_INT < 31 && playing) enterPictureInPictureMode(pipParams());
    }

    @Override
    public void onPictureInPictureModeChanged(boolean on, Configuration config) {
        super.onPictureInPictureModeChanged(on, config);
        run("V.pip(" + on + ")");
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != PICK_VIDEO || picking == null) return;
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        picking.onReceiveValue(uri == null ? null : new Uri[]{uri});
        picking = null;
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("!!(window.V && V.nativeBack && V.nativeBack())", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putString("place", web.getUrl());
    }

    @Override
    protected void onStop() {
        super.onStop();
        // Covers the home button without picture in picture, and closing the little window.
        run("window.V && V.player && V.player.pause()");
    }

    @Override
    protected void onDestroy() {
        ((FrameLayout) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }
}
