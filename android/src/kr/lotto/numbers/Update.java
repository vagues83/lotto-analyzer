package kr.lotto.numbers;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
/** 새 버전의 화면 파일(app.html)을 받아 둡니다. 다음에 앱을 켤 때 적용됩니다. */
class Update {
  static final String SOURCE = "https://raw.githubusercontent.com/vagues83/lotto-analyzer/HEAD/app.html";
  private static final Pattern VERSION = Pattern.compile("<meta name=\"app-version\" content=\"(\\d{1,8})\">");
  /** 온전한 앱 파일이면 버전 번호, 아니면 0 */
  static int version(byte[] b) {
    if (b == null) return 0;
    String s = new String(b, StandardCharsets.UTF_8);
    if (!s.startsWith("<!DOCTYPE html>") || !s.trim().endsWith("</html>")) return 0;
    Matcher m = VERSION.matcher(s);
    return m.find() ? Integer.parseInt(m.group(1)) : 0;
  }
  static byte[] read(InputStream in) throws IOException {
    try {
      ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n;
      while ((n = in.read(buf)) > 0) { o.write(buf, 0, n); if (o.size() > 5000000) throw new IOException("too big"); }
      return o.toByteArray();
    } finally { in.close(); }
  }
  static byte[] readFile(File f) { try { return f.exists() ? read(new FileInputStream(f)) : null; } catch (IOException e) { return null; } }
  /** current보다 새롭고 문제가 있었던 버전(bad)이 아니면 저장합니다. */
  static boolean fetch(String url, File target, int current, int bad) {
    try {
      HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
      c.setConnectTimeout(15000); c.setReadTimeout(15000); c.setUseCaches(false);
      byte[] b;
      try { if (c.getResponseCode() != 200) return false; b = read(c.getInputStream()); } finally { c.disconnect(); }
      int v = version(b);
      if (v <= current || v == bad) return false;
      File tmp = new File(target.getPath() + ".tmp");
      FileOutputStream o = new FileOutputStream(tmp);
      try { o.write(b); o.getFD().sync(); } finally { o.close(); }
      return tmp.renameTo(target);
    } catch (IOException e) { return false; }
  }
}
