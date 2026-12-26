package kr.lotto.numbers;
import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.util.Arrays;
/** 분석기 화면을 보여 주고, 뒤에서 새 버전을 받아 둡니다. 바깥 링크는 브라우저로 엽니다. */
public class Main extends Activity {
  private static final String HOST = "appassets.androidplatform.net", PAGE = "https://" + HOST + "/index.html";
  private WebView web;
  private File saved;
  private SharedPreferences prefs;
  private volatile byte[] page;
  private byte[] builtin;
  private volatile boolean updating;
  private PermissionRequest camera;
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    saved = new File(getFilesDir(), "app.html");
    prefs = getSharedPreferences("update", MODE_PRIVATE);
    try { builtin = Update.read(getAssets().open("app.html")); } catch (IOException e) { builtin = new byte[0]; }
    choose();
    web = new WebView(this);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setUserAgentString(s.getUserAgentString() + " LottoApp/8");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        if (!HOST.equals(r.getUrl().getHost())) return null;
        String path = r.getUrl().getPath();
        // 화면이 새 버전을 다 받았는지 물어보는 주소
        if ("/saved".equals(path)) return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(String.valueOf(Update.version(Update.readFile(saved))).getBytes()));
        boolean ok = "/index.html".equals(path);
        if (ok) choose();
        return new WebResourceResponse("text/html", "utf-8", new ByteArrayInputStream(ok ? page : new byte[0]));
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
        if (url.startsWith("https://") || url.startsWith("http://qr.dhlottery.co.kr/")) {
          try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (ActivityNotFoundException e) { }
        }
        return true;
      }
      @Override public void onPageFinished(final WebView v, String url) {
        v.evaluateJavascript("window.APP_READY===true", new ValueCallback<String>() {
          @Override public void onReceiveValue(String ok) { loaded("true".equals(ok)); }
        });
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public void onPermissionRequest(final PermissionRequest r) {
        runOnUiThread(new Runnable() { @Override public void run() {
          boolean ours = HOST.equals(r.getOrigin().getHost()) && Arrays.equals(r.getResources(), new String[] {PermissionRequest.RESOURCE_VIDEO_CAPTURE});
          if (!ours) { r.deny(); return; }
          answer(false);
          camera = r;
          if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) answer(true);
          else requestPermissions(new String[] {Manifest.permission.CAMERA}, 1);
        } });
      }
      @Override public void onPermissionRequestCanceled(PermissionRequest r) { if (r == camera) camera = null; }
    });
    setContentView(web);
    web.loadUrl(PAGE);
  }
  /** 받아 둔 버전과 설치 때 들어 있던 버전 중 새것을 고릅니다. */
  private void choose() {
    byte[] newer = Update.readFile(saved);
    page = Update.version(newer) > Update.version(builtin) ? newer : builtin;
  }
  /** 카메라는 앱 화면이 QR을 찍을 때만 허용합니다. */
  private void answer(boolean ok) {
    PermissionRequest r = camera; camera = null;
    if (r == null) return;
    if (ok) r.grant(new String[] {PermissionRequest.RESOURCE_VIDEO_CAPTURE}); else r.deny();
  }
  @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
    answer(results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED);
  }
  @Override public void onBackPressed() {
    web.evaluateJavascript("!!(window.goBack&&goBack())", new ValueCallback<String>() {
      @Override public void onReceiveValue(String done) { if (!"true".equals(done)) finish(); }
    });
  }
  /** 받아 둔 버전이 제대로 열리지 않으면 버리고 설치 때 들어 있던 화면으로 돌아갑니다. */
  private void loaded(boolean ok) {
    if (!ok && page != builtin) {
      prefs.edit().putInt("bad", Update.version(page)).apply();
      saved.delete();
      page = builtin;
      web.loadUrl(PAGE);
      return;
    }
    if (updating) return;
    updating = true;
    final int current = Update.version(page), bad = prefs.getInt("bad", 0);
    new Thread(new Runnable() { @Override public void run() { try { Update.fetch(Update.SOURCE, saved, current, bad); } finally { updating = false; } } }).start();
  }
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
