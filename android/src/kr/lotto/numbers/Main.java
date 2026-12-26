package kr.lotto.numbers;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
/** 분석기 화면을 보여 주고, 뒤에서 새 버전을 받아 둡니다. 바깥 링크는 브라우저로 엽니다. */
public class Main extends Activity {
  private static final String HOST = "appassets.androidplatform.net", PAGE = "https://" + HOST + "/index.html";
  private WebView web;
  private File saved;
  private SharedPreferences prefs;
  private volatile byte[] page;
  private byte[] builtin;
  private boolean checked;
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    saved = new File(getFilesDir(), "app.html");
    prefs = getSharedPreferences("update", MODE_PRIVATE);
    try { builtin = Update.read(getAssets().open("app.html")); } catch (IOException e) { builtin = new byte[0]; }
    byte[] newer = Update.readFile(saved);
    page = Update.version(newer) > Update.version(builtin) ? newer : builtin;
    web = new WebView(this);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        if (!HOST.equals(r.getUrl().getHost())) return null;
        boolean ok = "/index.html".equals(r.getUrl().getPath());
        return new WebResourceResponse("text/html", "utf-8", new ByteArrayInputStream(ok ? page : new byte[0]));
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
        if (url.startsWith("https://")) {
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
    setContentView(web);
    web.loadUrl(PAGE);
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
    if (checked) return;
    checked = true;
    final int current = Update.version(page), bad = prefs.getInt("bad", 0);
    new Thread(new Runnable() { @Override public void run() { Update.fetch(Update.SOURCE, saved, current, bad); } }).start();
  }
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
