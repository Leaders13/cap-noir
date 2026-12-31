import fs from 'fs';
import path from 'path';

const root = process.cwd();
const manifestPath = path.join(root, 'android/app/src/main/AndroidManifest.xml');
const gradlePath = path.join(root, 'android/app/build.gradle');
const mainActPath = path.join(root, 'android/app/src/main/java/com/leaders13/capnoir/MainActivity.java');

// 1) Force sensorLandscape + hardwareAccelerated on MainActivity in AndroidManifest.xml
if (fs.existsSync(manifestPath)) {
  let xml = fs.readFileSync(manifestPath, 'utf8');
  if (!xml.includes('android:hardwareAccelerated')) {
    xml = xml.replace('<application', '<application android:hardwareAccelerated="true"');
  }
  if (!xml.includes('android:screenOrientation')) {
    xml = xml.replace(
      'android:name=".MainActivity"',
      'android:name=".MainActivity" android:screenOrientation="sensorLandscape"'
    );
  }
  fs.writeFileSync(manifestPath, xml, 'utf8');
  console.log('PATCHED AndroidManifest.xml (sensorLandscape + hardwareAccelerated)');
}

// 2) Set versionCode & versionName cleanly in android/app/build.gradle
if (fs.existsSync(gradlePath)) {
  let gr = fs.readFileSync(gradlePath, 'utf8');
  gr = gr.replace(/versionCode\s+\d+/, 'versionCode 31');
  gr = gr.replace(/versionName\s+"[^"]+"/, 'versionName "31.0"');
  fs.writeFileSync(gradlePath, gr, 'utf8');
  console.log('PATCHED build.gradle (v31.0)');
}

// 3) Enable true Android Immersive Fullscreen Sticky + Keep Screen On in MainActivity.java
if (fs.existsSync(mainActPath)) {
  const javaSrc = `package com.leaders13.capnoir;

import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    private void hideSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.hide(WindowInsetsCompat.Type.systemBars());
            controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN
            );
        }
    }
}
`;
  fs.writeFileSync(mainActPath, javaSrc, 'utf8');
  console.log('PATCHED MainActivity.java (Immersive Sticky Fullscreen + KeepScreenOn)');
}
