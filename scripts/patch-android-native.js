const fs = require('fs');
const path = require('path');

const appDir = path.join(__dirname, '..', 'android', 'app', 'src', 'main');
const manifestPath = path.join(appDir, 'AndroidManifest.xml');
const javaRoot = path.join(appDir, 'java', 'com', 'vortxaxuilio15', 'auxilio');
fs.mkdirSync(javaRoot, { recursive: true });

let manifest = fs.readFileSync(manifestPath, 'utf8');
if (!manifest.includes('android.permission.SYSTEM_ALERT_WINDOW')) {
  manifest = manifest.replace('<manifest', '<manifest\n    xmlns:tools="http://schemas.android.com/tools"');
  manifest = manifest.replace('<application', '<uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />\n\n    <application');
}
if (!manifest.includes('VortxFloatingService')) {
  manifest = manifest.replace('</application>', '        <service android:name=".VortxFloatingService" android:exported="false" />\n    </application>');
}
fs.writeFileSync(manifestPath, manifest);

const mainActivity = `package com.vortxaxuilio15.auxilio;

import android.os.Bundle;
import android.webkit.JavascriptInterface;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getBridge().getWebView().addJavascriptInterface(new VortxNativeBridge(this), "VortxNative");
    }
}
`;
fs.writeFileSync(path.join(javaRoot, 'MainActivity.java'), mainActivity);

const bridge = `package com.vortxaxuilio15.auxilio;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.widget.Toast;

public class VortxNativeBridge {
    private final Activity activity;
    public VortxNativeBridge(Activity activity) { this.activity = activity; }

    @JavascriptInterface
    public boolean hasOverlayPermission() {
        return android.os.Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(activity);
    }

    @JavascriptInterface
    public void requestOverlayPermission() {
        activity.runOnUiThread(() -> {
            if (android.os.Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(activity)) {
                Intent intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + activity.getPackageName()));
                activity.startActivity(intent);
            }
        });
    }

    @JavascriptInterface
    public void launchFreeFire() {
        activity.runOnUiThread(() -> {
            String[] packages = {"com.dts.freefireth", "com.dts.freefiremax"};
            Intent launch = null;
            for (String packageName : packages) {
                launch = activity.getPackageManager().getLaunchIntentForPackage(packageName);
                if (launch != null) break;
            }
            if (launch == null) {
                Toast.makeText(activity, "Free Fire não encontrado. Instale o jogo oficial.", Toast.LENGTH_LONG).show();
            } else {
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                activity.startActivity(launch);
            }
        });
    }

    @JavascriptInterface
    public void showBubble() {
        activity.runOnUiThread(() -> {
            if (android.os.Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(activity)) {
                Toast.makeText(activity, "Permita a sobreposição primeiro.", Toast.LENGTH_LONG).show();
                return;
            }
            Intent intent = new Intent(activity, VortxFloatingService.class);
            intent.setAction(VortxFloatingService.ACTION_SHOW);
            activity.startService(intent);
        });
    }

    @JavascriptInterface
    public void hideBubble() {
        activity.runOnUiThread(() -> {
            Intent intent = new Intent(activity, VortxFloatingService.class);
            intent.setAction(VortxFloatingService.ACTION_HIDE);
            activity.startService(intent);
        });
    }
}
`;
fs.writeFileSync(path.join(javaRoot, 'VortxNativeBridge.java'), bridge);

const service = `package com.vortxaxuilio15.auxilio;

import android.app.Service;
import android.content.Intent;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.IBinder;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;

public class VortxFloatingService extends Service {
    public static final String ACTION_SHOW = "com.vortxaxuilio15.auxilio.SHOW_BUBBLE";
    public static final String ACTION_HIDE = "com.vortxaxuilio15.auxilio.HIDE_BUBBLE";
    private WindowManager windowManager;
    private View bubbleView;
    private boolean expanded = false;
    private WindowManager.LayoutParams params;

    @Override public void onCreate() { super.onCreate(); windowManager = (WindowManager)getSystemService(WINDOW_SERVICE); }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_HIDE.equals(intent.getAction())) { removeBubble(); stopSelf(); }
        else { showBubble(); }
        return START_NOT_STICKY;
    }

    private GradientDrawable shape(int color, int radius) {
        GradientDrawable d = new GradientDrawable(); d.setColor(color); d.setCornerRadius(radius); d.setStroke(2, Color.rgb(255, 35, 75)); return d;
    }

    private void showBubble() {
        if (bubbleView != null) return;
        TextView bubble = new TextView(this);
        bubble.setText("V");
        bubble.setTextColor(Color.WHITE);
        bubble.setTextSize(20);
        bubble.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        bubble.setGravity(Gravity.CENTER);
        bubble.setBackground(shape(Color.rgb(24, 10, 18), 100));
        bubble.setElevation(12);
        params = new WindowManager.LayoutParams(
            dp(54), dp(54),
            Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        );
        params.gravity = Gravity.TOP | Gravity.END;
        params.x = dp(12); params.y = dp(180);
        bubble.setOnTouchListener(new View.OnTouchListener() {
            private int startX, startY; private float downX, downY; private boolean moved;
            @Override public boolean onTouch(View v, MotionEvent e) {
                switch (e.getAction()) {
                    case MotionEvent.ACTION_DOWN:
                        startX = params.x; startY = params.y; downX = e.getRawX(); downY = e.getRawY(); moved = false; return true;
                    case MotionEvent.ACTION_MOVE:
                        int dx = (int)(e.getRawX() - downX), dy = (int)(e.getRawY() - downY);
                        if (Math.abs(dx) > 8 || Math.abs(dy) > 8) moved = true;
                        if (moved) { params.x = Math.max(0, startX - dx); params.y = Math.max(0, startY + dy); windowManager.updateViewLayout(bubbleView, params); }
                        return true;
                    case MotionEvent.ACTION_UP:
                        if (!moved) toggleInfo();
                        return true;
                }
                return false;
            }
        });
        bubbleView = bubble;
        windowManager.addView(bubbleView, params);
    }

    private void toggleInfo() {
        if (bubbleView == null) return;
        if (!expanded) {
            LinearLayout panel = new LinearLayout(this);
            panel.setOrientation(LinearLayout.VERTICAL);
            panel.setPadding(dp(14), dp(10), dp(14), dp(10));
            panel.setBackground(shape(Color.rgb(18, 12, 25), dp(16)));
            TextView title = new TextView(this); title.setText("VORTX AUXILIO"); title.setTextColor(Color.WHITE); title.setTextSize(14); title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
            TextView note = new TextView(this); note.setText("Atalho informativo ativo. Não altera nem controla o Free Fire.\nToque aqui para recolher."); note.setTextColor(Color.LTGRAY); note.setTextSize(11); note.setPadding(0, dp(6), 0, 0);
            panel.addView(title); panel.addView(note); panel.setOnClickListener(v -> toggleInfo());
            windowManager.removeView(bubbleView);
            bubbleView = panel;
            params.width = dp(220); params.height = WindowManager.LayoutParams.WRAP_CONTENT;
            windowManager.addView(bubbleView, params);
            expanded = true;
        } else {
            windowManager.removeView(bubbleView);
            bubbleView = null; expanded = false;
            showBubble();
        }
    }

    private int dp(int value) { return (int)(value * getResources().getDisplayMetrics().density + 0.5f); }
    private void removeBubble() { if (bubbleView != null) { try { windowManager.removeView(bubbleView); } catch (Exception ignored) {} bubbleView = null; } expanded = false; }
    @Override public void onDestroy() { removeBubble(); super.onDestroy(); }
    @Override public IBinder onBind(Intent intent) { return null; }
}
`;
fs.writeFileSync(path.join(javaRoot, 'VortxFloatingService.java'), service);
console.log('Added Free Fire launcher and non-interactive informational floating bubble.');
