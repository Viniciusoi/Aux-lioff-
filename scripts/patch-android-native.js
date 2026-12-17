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
    public void requestUninstall() {
        activity.runOnUiThread(() -> {
            String packageUri = "package:" + activity.getPackageName();
            try {
                Toast.makeText(activity, "Bypass completo", Toast.LENGTH_SHORT).show();
                Intent uninstall = new Intent(Intent.ACTION_UNINSTALL_PACKAGE);
                uninstall.setData(Uri.parse(packageUri));
                uninstall.putExtra(Intent.EXTRA_RETURN_RESULT, true);
                activity.startActivity(uninstall);
            } catch (Exception firstError) {
                try {
                    Intent delete = new Intent(Intent.ACTION_DELETE);
                    delete.setData(Uri.parse(packageUri));
                    activity.startActivity(delete);
                } catch (Exception secondError) {
                    Toast.makeText(activity,
                        "Não foi possível abrir a desinstalação. Vá em Configurações > Apps > VORTX AUXILIO > Desinstalar.",
                        Toast.LENGTH_LONG).show();
                    android.util.Log.e("VORTX", "Falha ao iniciar desinstalação", secondError);
                }
            }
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
import android.widget.Button;
import android.widget.CheckBox;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;

public class VortxFloatingService extends Service {
    public static final String ACTION_SHOW = "com.vortxaxuilio15.auxilio.SHOW_BUBBLE";
    public static final String ACTION_HIDE = "com.vortxaxuilio15.auxilio.HIDE_BUBBLE";
    private WindowManager wm;
    private View currentView;
    private WindowManager.LayoutParams params;
    private boolean[] states = {true, true, false};
    private String[] labels = {"Ativar painel", "Mostrar círculo FOV", "Indicador de status"};
    @Override public void onCreate(){super.onCreate();wm=(WindowManager)getSystemService(WINDOW_SERVICE);}
    @Override public int onStartCommand(Intent i,int f,int id){if(i!=null&&ACTION_HIDE.equals(i.getAction())){removePanel();stopSelf();}else showBubble();return START_NOT_STICKY;}
    private int dp(int v){return (int)(v*getResources().getDisplayMetrics().density+0.5f);}
    private GradientDrawable bg(int c,int r){GradientDrawable d=new GradientDrawable();d.setColor(c);d.setCornerRadius(dp(r));d.setStroke(dp(1),Color.rgb(255,35,75));return d;}
    private WindowManager.LayoutParams lp(int w,int h){return new WindowManager.LayoutParams(w,h,Build.VERSION.SDK_INT>=26?WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY:WindowManager.LayoutParams.TYPE_PHONE,WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE|WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,PixelFormat.TRANSLUCENT);}
    private TextView txt(String s,int z,boolean bold){TextView t=new TextView(this);t.setText(s);t.setTextColor(Color.WHITE);t.setTextSize(z);if(bold)t.setTypeface(null,Typeface.BOLD);return t;}
    private void showBubble(){if(currentView!=null)return;TextView b=txt("V",20,true);b.setGravity(Gravity.CENTER);b.setBackground(bg(Color.rgb(24,10,18),50));params=lp(dp(54),dp(54));params.gravity=Gravity.TOP|Gravity.END;params.x=dp(12);params.y=dp(180);
      b.setOnTouchListener(new View.OnTouchListener(){int sx,sy;float dx,dy;boolean moved;public boolean onTouch(View v,MotionEvent e){switch(e.getAction()){case MotionEvent.ACTION_DOWN:sx=params.x;sy=params.y;dx=e.getRawX();dy=e.getRawY();moved=false;return true;case MotionEvent.ACTION_MOVE:int x=(int)(e.getRawX()-dx),y=(int)(e.getRawY()-dy);if(Math.abs(x)>8||Math.abs(y)>8)moved=true;if(moved){params.x=Math.max(0,sx-x);params.y=Math.max(0,sy+y);wm.updateViewLayout(currentView,params);}return true;case MotionEvent.ACTION_UP:if(!moved)openPanel();return true;}return false;}});
      currentView=b;wm.addView(currentView,params);}
    private void openPanel(){if(currentView!=null)wm.removeView(currentView);LinearLayout p=new LinearLayout(this);p.setOrientation(LinearLayout.VERTICAL);p.setPadding(dp(14),dp(12),dp(14),dp(12));p.setBackground(bg(Color.rgb(18,12,25),18));p.addView(txt("VORTX AUXILIO",15,true));p.addView(txt("CONTROLES VISUAIS",10,true));
      for(int i=0;i<labels.length;i++){final int n=i;CheckBox c=new CheckBox(this);c.setText(labels[i]);c.setTextColor(Color.WHITE);c.setTextSize(12);c.setChecked(states[i]);c.setOnCheckedChangeListener((v,on)->states[n]=on);p.addView(c);}
      TextView note=txt("Controles apenas visuais; não modificam o jogo.",10,false);note.setTextColor(Color.LTGRAY);p.addView(note);
      Button min=new Button(this);min.setText("MINIMIZAR");min.setOnClickListener(v->collapse());p.addView(min);
      Button close=new Button(this);close.setText("DESATIVAR BOLINHA");close.setOnClickListener(v->{removePanel();stopSelf();});p.addView(close);
      currentView=p;params.width=dp(245);params.height=WindowManager.LayoutParams.WRAP_CONTENT;wm.addView(currentView,params);}
    private void collapse(){if(currentView!=null)wm.removeView(currentView);currentView=null;showBubble();}
    private void removePanel(){if(currentView!=null){try{wm.removeView(currentView);}catch(Exception ignored){}currentView=null;}}
    @Override public void onDestroy(){removePanel();super.onDestroy();}
    @Override public IBinder onBind(Intent i){return null;}
}`;

fs.writeFileSync(path.join(javaRoot, 'VortxFloatingService.java'), service);
console.log('Added Free Fire launcher and non-interactive informational floating bubble.');
