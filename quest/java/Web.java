package io.github.austinslair.longline;

import android.app.Activity;
import android.app.Presentation;
import android.content.Context;
import android.graphics.*;
import android.graphics.drawable.ColorDrawable;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.net.Uri;
import android.os.*;
import android.util.Log;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.TextView;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * What runs on the phone in the game: a web page (YouTube) on a screen of its own that nobody sees, drawn into a texture.
 * The game calls open, frame, touch, show and turn from the thread it draws on; everything else happens on the main thread.
 */
public final class Web {
  static final String HOME = "https://m.youtube.com/";
  static final int NONE = 0, LOADING = 1, SHOWN = 2, FAILED = 3;
  final Activity act; final Handler main = new Handler(Looper.getMainLooper()); final AtomicBoolean fresh = new AtomicBoolean();
  volatile int state = NONE; SurfaceTexture st; VirtualDisplay vd; Presentation win; FrameLayout root, page; WebView web; View full; WebChromeClient.CustomViewCallback fullEnd; Keys keys; TextView note;
  int W, H, dir; boolean shown, awake = true, broken; long downT; String url = HOME;
  // the bottom strip belongs to the phone itself (the way back, and the bar you swipe up to go home), the top one to the camera hole
  int top() { return H * 55 / 1000; } int bottom() { return H * 42 / 1000; }

  Web(Activity a) { act = a; }

  void open(int tex, int w, int h) {
    if (st != null) return; W = w; H = h; state = LOADING; shown = true; st = new SurfaceTexture(tex); st.setDefaultBufferSize(w, h); st.setOnFrameAvailableListener(t -> fresh.set(true), main); main.post(this::build);
  }
  /** Takes the newest picture into the texture. Returns the state, and 16 on top if the picture is new. */
  int frame() { if (st == null || !fresh.getAndSet(false)) return state; st.updateTexImage(); return state | 16; }
  void touch(int kind, float x, float y) { long t = SystemClock.uptimeMillis(); main.post(() -> give(kind, x, y, t)); }
  void show(boolean on) { main.post(() -> { shown = on; wake(); }); }
  void turn(int d) { main.post(() -> { dir = d; lay(); }); }
  /** The headset went to sleep or came back. */
  void awake(boolean on) { awake = on; wake(); }

  void wake() {
    if (web == null) return; if (shown && awake) { web.onResume(); return; }
    // like a real phone: put away, it goes quiet
    web.evaluateJavascript("document.querySelectorAll('video,audio').forEach(function(v){v.pause()})", r -> { if (web != null && !(shown && awake)) web.onPause(); });
  }

  void build() {
    try {
      DisplayManager dm = (DisplayManager) act.getSystemService(Context.DISPLAY_SERVICE);
      vd = dm.createVirtualDisplay("longline phone", W, H, W / 2, new Surface(st), DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY | DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION);
      win = new Presentation(act, vd.getDisplay()); Window w = win.getWindow();
      // never takes the buttons away from the game
      w.addFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS); w.setBackgroundDrawable(new ColorDrawable(0xff0f0f0f)); win.setCancelable(false);
      Context c = win.getContext(); root = new FrameLayout(c); root.setBackgroundColor(0xff0f0f0f); page = new FrameLayout(c); FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(-1, -1); p.topMargin = top(); p.bottomMargin = bottom(); root.addView(page, p);
      keys = new Keys(c, this); FrameLayout.LayoutParams k = new FrameLayout.LayoutParams(-1, H * 36 / 100, Gravity.BOTTOM); k.bottomMargin = bottom(); keys.setVisibility(View.GONE); root.addView(keys, k);
      note = new TextView(c); note.setTextColor(0xfff1f1f1); note.setTextSize(20); note.setGravity(Gravity.CENTER); note.setPadding(W / 12, 0, W / 12, 0); note.setBackgroundColor(0xff0f0f0f); note.setVisibility(View.GONE); note.setOnClickListener(v -> again()); root.addView(note, new FrameLayout.LayoutParams(-1, -1));
      win.setContentView(root); win.show(); browser(c);
    } catch (Throwable e) { Log.e("longline", "phone screen", e); if (note != null) fail("YouTube can't open:\n" + e.getClass().getSimpleName()); else state = FAILED; }
  }

  void browser(Context c) {
    web = new WebView(c); web.setBackgroundColor(0xff0f0f0f); web.setOverScrollMode(View.OVER_SCROLL_NEVER); WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setUseWideViewPort(true); s.setLoadWithOverviewMode(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setSupportMultipleWindows(false);
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return r.isForMainFrame() && !ours(r.getUrl()); }
      @Override public void onPageStarted(WebView v, String u, Bitmap b) { broken = false; }
      @Override public void onPageCommitVisible(WebView v, String u) { if (!broken) { note.setVisibility(View.GONE); state = SHOWN; } }
      @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) { Log.i("longline", "page: " + e.getDescription()); fail("No internet connection.\n\nTap to try again"); } }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { Log.i("longline", "page stopped"); endFull(); page.removeView(web); web.destroy(); web = null; fail("YouTube stopped.\n\nTap to open it again"); return true; }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public void onShowCustomView(View v, CustomViewCallback cb) { if (full != null) { cb.onCustomViewHidden(); return; } full = v; fullEnd = cb; keys(false); root.addView(v); lay(); }
      @Override public void onHideCustomView() { endFull(); }
      @Override public boolean onConsoleMessage(ConsoleMessage m) { if (test) Log.i("longline-page", m.message()); return true; }
      @Override public Bitmap getDefaultVideoPoster() { return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888); }
    });
    page.addView(web, new FrameLayout.LayoutParams(-1, -1)); web.requestFocus(); web.loadUrl(url);
  }
  boolean test;

  // this app is YouTube: links that lead elsewhere, or to another app, do nothing
  static boolean ours(Uri u) { String h = u.getHost(), s = u.getScheme(); if (h == null || !"https".equals(s)) return false; for (String d : new String[] {"youtube.com", "youtu.be", "google.com"}) if (h.equals(d) || h.endsWith("." + d)) return true; return h.startsWith("consent.google."); }
  void fail(String t) { broken = true; keys(false); note.setText(t); note.setVisibility(View.VISIBLE); note.bringToFront(); state = FAILED; }
  void again() { if (!broken) return; state = LOADING; if (web == null) { broken = false; browser(win.getContext()); } else web.loadUrl(url); }
  void endFull() { if (full == null) return; root.removeView(full); full = null; if (fullEnd != null) fullEnd.onCustomViewHidden(); fullEnd = null; }
  /** A film on the whole screen lies the way you hold the phone. */
  void lay() { if (full == null) return; boolean side = dir != 0; full.setLayoutParams(new FrameLayout.LayoutParams(side ? H : W, side ? W : H, Gravity.CENTER)); full.setRotation(90 * dir); }

  void give(int kind, float x, float y, long t) {
    if (root == null) return; if (kind == 4) { back(); return; } if (kind == 0) downT = t; int a = kind == 0 ? MotionEvent.ACTION_DOWN : kind == 1 ? MotionEvent.ACTION_MOVE : kind == 2 ? MotionEvent.ACTION_UP : MotionEvent.ACTION_CANCEL;
    MotionEvent e = MotionEvent.obtain(downT, t, a, x, y, 1, 1, 0, 1, 1, 0, 0); e.setSource(InputDevice.SOURCE_TOUCHSCREEN); root.dispatchTouchEvent(e); e.recycle();
    if (kind == 2 && web != null && !(keys.getVisibility() == View.VISIBLE && y > H - bottom() - keys.getHeight())) { main.postDelayed(this::typing, 300); main.postDelayed(this::typing, 1000); }
  }
  void back() { if (full != null) endFull(); else if (keys.getVisibility() == View.VISIBLE) { keys(false); if (web != null) web.evaluateJavascript("document.activeElement&&document.activeElement.blur()", null); } else if (web != null && !broken && web.canGoBack()) web.goBack(); }
  static final String FIELD = "(function(){var e=document.activeElement;while(e&&e.shadowRoot&&e.shadowRoot.activeElement)e=e.shadowRoot.activeElement;return !!e&&(e.tagName=='TEXTAREA'||e.isContentEditable||(e.tagName=='INPUT'&&!/checkbox|radio|button|submit|reset|range|file|image|color/.test(e.type)))})()";
  void typing() { if (web != null && full == null && !broken) web.evaluateJavascript(FIELD, r -> keys("true".equals(r))); }
  void keys(boolean on) { if (keys == null || (keys.getVisibility() == View.VISIBLE) == on) return; keys.setVisibility(on ? View.VISIBLE : View.GONE); FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) page.getLayoutParams(); p.bottomMargin = bottom() + (on ? H * 36 / 100 : 0); page.setLayoutParams(p); }
  void type(String s) { if (web != null) web.evaluateJavascript("document.execCommand('insertText',false," + org.json.JSONObject.quote(s) + ")", null); }
  void rub() { if (web != null) web.evaluateJavascript("document.execCommand('delete')", null); }
  void enter() {
    if (web == null) return; long t = SystemClock.uptimeMillis(); for (int a : new int[] {KeyEvent.ACTION_DOWN, KeyEvent.ACTION_UP}) web.dispatchKeyEvent(new KeyEvent(t, t, a, KeyEvent.KEYCODE_ENTER, 0, 0, KeyCharacterMap.VIRTUAL_KEYBOARD, 0, KeyEvent.FLAG_SOFT_KEYBOARD));
    main.postDelayed(() -> { if (web != null) web.evaluateJavascript("document.activeElement&&document.activeElement.blur()", r -> keys(false)); }, 250);
  }

  /** A small keyboard, for searching. A key counts when you lift your finger, so you can slide to the right one first. */
  static final class Keys extends View {
    static final String[][] ROWS = {{"qwertyuiop", "asdfghjkl", "zxcvbnm<", "# >"}, {"1234567890", "@#&*-+()/", "\"':;!?,.<", "a >"}};
    final Web app; final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); final RectF r = new RectF(); int set; int hot = -1, hotRow = -1;
    Keys(Context c, Web a) { super(c); app = a; setBackgroundColor(0xff1c1c1e); }
    static float wide(char k) { return k == ' ' ? 5.4f : k == '>' ? 2.4f : k == '#' || k == 'a' ? 2f : k == '<' ? 1.5f : 1; }
    void key(int row, int i) { String s = ROWS[set][row]; boolean last = row == 3; float u = getWidth() / 10f, all = 0, x = 0; for (int k = 0; k < s.length(); k++) { float w = last || s.charAt(k) == '<' ? wide(s.charAt(k)) : 1; all += w; if (k < i) x += w; } float w = last || s.charAt(i) == '<' ? wide(s.charAt(i)) : 1, h = getHeight() / 4f, o = (10 - all) / 2; r.set((o + x) * u, row * h, (o + x + w) * u, (row + 1) * h); }
    @Override protected void onDraw(Canvas c) {
      float g = getWidth() / 150f; p.setTextAlign(Paint.Align.CENTER); for (int row = 0; row < 4; row++) for (int i = 0; i < ROWS[set][row].length(); i++) { key(row, i); r.inset(g, g * 1.4f); char k = ROWS[set][row].charAt(i); boolean on = row == hotRow && i == hot, end = row == 3; p.setColor(on ? 0xff0a84ff : k == '>' && end ? 0xffcc0000 : (end && k != ' ') || k == '<' ? 0xff3a3a3c : 0xff636366); c.drawRoundRect(r, g * 3, g * 3, p);
        String t = end ? k == '#' ? "123" : k == 'a' ? "abc" : k == '>' ? "Search" : "" : k == '<' ? "" : String.valueOf(k); p.setColor(0xffffffff); p.setTextSize(getHeight() / (t.length() > 1 ? 13f : 8.5f)); if (!t.isEmpty()) c.drawText(t, r.centerX(), r.centerY() - (p.ascent() + p.descent()) / 2, p);
        if (k == '<') { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(g * 1.1f); float a = g * 4.4f, X = r.centerX(), Y = r.centerY(); Path q = new Path(); q.moveTo(X - a * 1.5f, Y); q.lineTo(X - a * .5f, Y - a); q.lineTo(X + a * 1.3f, Y - a); q.lineTo(X + a * 1.3f, Y + a); q.lineTo(X - a * .5f, Y + a); q.close(); c.drawPath(q, p); c.drawLine(X - a * .1f, Y - a * .4f, X + a * .7f, Y + a * .4f, p); c.drawLine(X + a * .7f, Y - a * .4f, X - a * .1f, Y + a * .4f, p); p.setStyle(Paint.Style.FILL); } }
    }
    void at(float x, float y) { hotRow = Math.max(0, Math.min(3, (int) (y * 4 / getHeight()))); hot = -1; float best = 1e9f; for (int i = 0; i < ROWS[set][hotRow].length(); i++) { key(hotRow, i); float d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0; if (d < best) { best = d; hot = i; } } }
    @Override public boolean onTouchEvent(MotionEvent e) {
      int a = e.getAction(); if (a == MotionEvent.ACTION_CANCEL) { hot = hotRow = -1; invalidate(); return true; } at(e.getX(), e.getY());
      if (a == MotionEvent.ACTION_UP) { char k = ROWS[set][hotRow].charAt(hot); if (hotRow == 3 && k != ' ') { if (k == '>') app.enter(); else set = 1 - set; } else if (k == '<') app.rub(); else app.type(String.valueOf(k)); hot = hotRow = -1; }
      invalidate(); return true;
    }
  }
}
