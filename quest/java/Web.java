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
  volatile boolean open;      // the keyboard
  volatile int state = NONE; SurfaceTexture st; VirtualDisplay vd; Presentation win; FrameLayout root, page; WebView web; View full; WebChromeClient.CustomViewCallback fullEnd; Keys keys; TextView note;
  static final int SHUT = 0, OUT = 1, POCKET = 2;      // the app is closed; you are holding it; it is in your pocket, and what plays goes on playing
  int W, H, dir; int how = SHUT; boolean awake = true, broken; int idle; long downT; String url = HOME;
  // the bottom strip belongs to the phone itself (the way back, and the bar you swipe up to go home), the top one to the camera hole
  static final int KEYS = 37;      // the keyboard, in hundredths of the height; src/phone.h knows this too
  int top() { return H * 55 / 1000; } int bottom() { return H * 42 / 1000; }

  Web(Activity a) { act = a; }

  void open(int tex, int w, int h) {
    if (st != null) return; W = w; H = h; state = LOADING; how = OUT; st = new SurfaceTexture(tex); st.setDefaultBufferSize(w, h); st.setOnFrameAvailableListener(t -> fresh.set(true), main); main.post(this::build);
  }
  /** Takes the newest picture into the texture. Returns the state, and on top of it 16 if the picture is new, 32 if the keyboard is open, 64 if a film can be heard. */
  int frame() { int s = state | (open ? 32 : 0) | (heard ? 64 : 0); if (st == null || !fresh.getAndSet(false)) return s; st.updateTexImage(); return s | 16; }
  void touch(int kind, float x, float y) { long t = SystemClock.uptimeMillis(); main.post(() -> give(kind, x, y, t)); }
  void show(int h) { main.post(() -> { how = h; idle = 0; wake(); }); }
  void turn(int d) { main.post(() -> { dir = d; lay(); }); }
  /** The headset went to sleep or came back. */
  void awake(boolean on) { awake = on; wake(); }

  static final int REST = 40;      // half seconds without anything playing before it rests in your pocket; the next film may take a while to begin
  boolean live() { return awake && (how == OUT || (how == POCKET && idle < REST)); }
  void wake() {
    if (web == null) return; if (live()) { web.onResume(); return; } songState = 0;
    // the app closed, the headset asleep, or nothing on for a while in your pocket: it rests
    web.evaluateJavascript("document.querySelectorAll('video,audio').forEach(function(v){v.pause()})", r -> { if (web != null && !live()) web.onPause(); });
  }

  void build() {
    try {
      DisplayManager dm = (DisplayManager) act.getSystemService(Context.DISPLAY_SERVICE);
      vd = dm.createVirtualDisplay("longline phone", W, H, W / 2, new Surface(st), DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY | DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION);
      win = new Presentation(act, vd.getDisplay()); Window w = win.getWindow();
      // never takes the buttons away from the game
      w.addFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS); w.setBackgroundDrawable(new ColorDrawable(0xff0f0f0f)); win.setCancelable(false);
      Context c = win.getContext(); root = new FrameLayout(c); root.setBackgroundColor(0xff0f0f0f); page = new FrameLayout(c); FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(-1, -1); p.topMargin = top(); p.bottomMargin = bottom(); root.addView(page, p);
      keys = new Keys(c, this); FrameLayout.LayoutParams k = new FrameLayout.LayoutParams(-1, H * KEYS / 100, Gravity.BOTTOM); k.bottomMargin = bottom(); keys.setVisibility(View.GONE); root.addView(keys, k);
      note = new TextView(c); note.setTextColor(0xfff1f1f1); note.setTextSize(20); note.setGravity(Gravity.CENTER); note.setPadding(W / 12, 0, W / 12, 0); note.setBackgroundColor(0xff0f0f0f); note.setVisibility(View.GONE); note.setOnClickListener(v -> again()); root.addView(note, new FrameLayout.LayoutParams(-1, -1));
      win.setContentView(root); win.show(); browser(c); main.post(tuner);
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
    if (root == null) return; if (kind == 4) { back(); return; } if (kind > 4) { more(kind, x, y); return; } if (kind == 0) downT = t; int a = kind == 0 ? MotionEvent.ACTION_DOWN : kind == 1 ? MotionEvent.ACTION_MOVE : kind == 2 ? MotionEvent.ACTION_UP : MotionEvent.ACTION_CANCEL;
    MotionEvent e = MotionEvent.obtain(downT, t, a, x, y, 1, 1, 0, 1, 1, 0, 0); e.setSource(InputDevice.SOURCE_TOUCHSCREEN); root.dispatchTouchEvent(e); e.recycle();
    if (kind == 2 && web != null && !(keys.getVisibility() == View.VISIBLE && y > H - bottom() - keys.getHeight())) { main.postDelayed(this::typing, 300); main.postDelayed(this::typing, 1000); }
  }
  // what a finger cannot do: thumbs on the keyboard, how loud it is, and where the phone is held
  void more(int kind, float x, float y) {
    if (kind == 10) { loud = x / W; tune(); return; } if (kind == 11) { pan = x / W; near = y / H; tune(); return; } if (kind == 9) { keys.thumb(0, 3, 0, 0); keys.thumb(1, 3, 0, 0); return; } if (!open) return;
    y -= H - bottom() - H * KEYS / 100; if (kind == 5 || kind == 6) keys.thumb(kind - 5, 0, x, y); else if (kind == 7 || kind == 8) keys.thumb(kind - 7, 1, x, y); else if (kind > 11) keys.thumb(kind - 12, 2, x, y);
  }
  void back() { if (full != null) endFull(); else if (keys.getVisibility() == View.VISIBLE) { keys(false); if (web != null) web.evaluateJavascript("document.activeElement&&document.activeElement.blur()", null); } else if (web != null && !broken && web.canGoBack()) web.goBack(); }
  static final String FIELD = "(function(){var e=document.activeElement;while(e&&e.shadowRoot&&e.shadowRoot.activeElement)e=e.shadowRoot.activeElement;return !!e&&(e.tagName=='TEXTAREA'||e.isContentEditable||(e.tagName=='INPUT'&&!/checkbox|radio|button|submit|reset|range|file|image|color/.test(e.type)))})()";
  static final String TEXT = "(function(){var e=document.activeElement;while(e&&e.shadowRoot&&e.shadowRoot.activeElement)e=e.shadowRoot.activeElement;return e&&e.type!='password'?e.value||(e.isContentEditable?e.textContent:'')||'':''})()";
  void typing() { if (web != null && full == null && !broken) web.evaluateJavascript(FIELD, r -> keys("true".equals(r))); }
  void keys(boolean on) { if (keys == null || (keys.getVisibility() == View.VISIBLE) == on) return; open = on; keys.clear(); keys.set = keys.caps = 0; if (on) read(); keys.setVisibility(on ? View.VISIBLE : View.GONE); FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) page.getLayoutParams(); p.bottomMargin = bottom() + (on ? H * KEYS / 100 : 0); page.setLayoutParams(p); }
  void type(String s) { if (web != null) web.evaluateJavascript("document.execCommand('insertText',false," + org.json.JSONObject.quote(s) + ")", null); read(); }
  void rub() { if (web != null) web.evaluateJavascript("document.execCommand('delete')", null); read(); }
  void read() { if (web != null) web.evaluateJavascript(TEXT, r -> { try { String t = new org.json.JSONArray("[" + r + "]").optString(0, ""); keys.text = t.length() > 200 ? t.substring(t.length() - 200) : t; keys.invalidate(); } catch (Exception e) { } }); }
  void enter() {
    if (web == null) return; long t = SystemClock.uptimeMillis(); for (int a : new int[] {KeyEvent.ACTION_DOWN, KeyEvent.ACTION_UP}) web.dispatchKeyEvent(new KeyEvent(t, t, a, KeyEvent.KEYCODE_ENTER, 0, 0, KeyCharacterMap.VIRTUAL_KEYBOARD, 0, KeyEvent.FLAG_SOFT_KEYBOARD));
    main.postDelayed(() -> { if (web != null) web.evaluateJavascript("document.activeElement&&document.activeElement.blur()", r -> keys(false)); }, 250);
  }

  /**
   * The keyboard. A finger's key counts when you lift it, so you can slide to the right one first; a thumb's key counts at once. The key you are on shows above your finger or thumb.
   * ROWS: ^ capitals, < rub out, # signs, a letters, > search
   */
  static final class Keys extends View {
    static final String[][] ROWS = {{"qwertyuiop", "asdfghjkl", "^zxcvbnm<", "#, .>"}, {"1234567890", "@#$&*()'\"", "%-+=/;:!<", "a, ?>"}};
    static final int FINGER = 2; final Web app; final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); final RectF r = new RectF(); final Path q = new Path(); final Typeface font = Typeface.create("sans-serif", Typeface.NORMAL), bold = Typeface.create("sans-serif-medium", Typeface.NORMAL);
    int set, caps; long capT; final int[] row = {-1, -1, -1}, col = {-1, -1, -1}; final boolean[] down = new boolean[3]; String text = ""; boolean rubbed; int rubBy = -1;
    final Runnable again = new Runnable() { @Override public void run() { if (rubBy < 0) return; rubbed = true; app.rub(); postDelayed(this, 65); } };
    Keys(Context c, Web a) { super(c); app = a; setBackgroundColor(0xff17171a); }
    int strip() { return app.H * 45 / 1000; }
    static float wide(int row, char k) { return row == 3 ? k == ' ' ? 4.3f : k == '>' ? 2.1f : k == '#' || k == 'a' ? 1.6f : 1 : k == '^' || k == '<' ? 1.5f : 1; }
    /** Where a key is, in this view, with the gap round it. */
    void key(int row, int i) { String s = ROWS[set][row]; float all = 0, x = 0; for (int k = 0; k < s.length(); k++) { if (k < i) x += wide(row, s.charAt(k)); all += wide(row, s.charAt(k)); } float m = getWidth() / 120f, u = (getWidth() - 2 * m) / 10, h = (getHeight() - strip() - m) / 4f, o = Math.max(0, (10 - all) / 2), w = wide(row, s.charAt(i)) * (all > 10 ? 10 / all : 1); if (all > 10) x *= 10 / all; r.set(m + (o + x) * u, strip() + row * h, m + (o + x + w) * u, strip() + (row + 1) * h); }
    String label(int row, char k) { if (row == 3) { if (k == '#') return "?123"; if (k == 'a') return "abc"; if (k == ' ') return "space"; } return caps > 0 && set == 0 ? String.valueOf(k).toUpperCase(java.util.Locale.ROOT) : String.valueOf(k); }
    static boolean special(int row, char k) { return k == '<' || k == '^' || (row == 3 && (k == '#' || k == 'a')); }
    static boolean go(int row, char k) { return row == 3 && k == '>'; }
    @Override protected void onDraw(Canvas c) {
      float g = getWidth() / 200f, base; p.setTypeface(font); p.setStyle(Paint.Style.FILL);
      { // what you have typed, its end always in sight
        p.setColor(0xff242428); r.set(g * 3, g * 2, getWidth() - g * 3, strip() - g * 2); c.drawRoundRect(r, g * 5, g * 5, p); p.setTextSize(strip() * .52f); p.setTextAlign(Paint.Align.LEFT); base = r.centerY() - (p.ascent() + p.descent()) / 2; float room = r.width() - g * 14, w = p.measureText(text), x = r.left + g * 6 - Math.max(0, w - room); c.save(); c.clipRect(r.left + g * 5, r.top, r.right - g * 4, r.bottom); p.setColor(text.isEmpty() ? 0xff8e8e93 : 0xffffffff); c.drawText(text.isEmpty() ? "Search YouTube" : text, x, base, p); if (!text.isEmpty()) { p.setColor(0xffff3b30); c.drawRect(x + w + g, r.top + g * 2.5f, x + w + g * 2.2f, r.bottom - g * 2.5f, p); } c.restore(); }
      p.setTextAlign(Paint.Align.CENTER);
      for (int y = 0; y < 4; y++) for (int i = 0; i < ROWS[set][y].length(); i++) {
        char k = ROWS[set][y].charAt(i); key(y, i); r.inset(g * 1.1f, g * 2.1f); boolean on = false, hit = false; for (int t = 0; t < 3; t++) if (row[t] == y && col[t] == i) { on = true; hit |= down[t]; }
        int col0 = go(y, k) ? 0xffd70015 : special(y, k) ? 0xff333338 : 0xff4b4b51; if (k == '^' && caps > 0) col0 = 0xffe5e5ea; p.setColor(0xff0b0b0d); c.drawRoundRect(r.left, r.top + g * 1.2f, r.right, r.bottom + g * 1.2f, g * 4, g * 4, p); p.setColor(hit ? 0xff8a8a92 : on ? 0xff6c6c74 : col0); c.drawRoundRect(r, g * 4, g * 4, p);
        if (on && !hit) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(g * .9f); p.setColor(0xffffffff); c.drawRoundRect(r, g * 4, g * 4, p); p.setStyle(Paint.Style.FILL); }
        float X = r.centerX(), Y = r.centerY(); p.setColor(k == '^' && caps > 0 ? 0xff17171a : 0xffffffff);
        if (k == '<') rubSign(c, X, Y, g); else if (k == '^') capSign(c, X, Y, g); else if (go(y, k)) glass(c, X, Y, g); else { String t = label(y, k); p.setTextSize(t.length() > 1 ? g * 9.5f : g * 16.5f); if (k == ' ') p.setColor(0xffb0b0b8); c.drawText(t, X, Y - (p.ascent() + p.descent()) / 2, p); }
      }
      // the key you are on, large and above it, where neither finger nor thumb covers it; each thumb's stays on its own half
      for (int t = 0; t < 3; t++) { if (row[t] < 0) continue; char k = ROWS[set][row[t]].charAt(col[t]); if (special(row[t], k) || go(row[t], k) || k == ' ') continue; key(row[t], col[t]); float w = g * 30, h = g * 33, x = Math.max(g, Math.min(getWidth() - w - g, r.centerX() - w / 2)), y = Math.max(g, r.top - h - g), mid = getWidth() / 2f; if (t == 0) x = Math.min(x, mid - w - g * 2); else if (t == 1) x = Math.max(x, mid + g * 2); r.set(x, y, x + w, y + h); p.setColor(0x90000000); c.drawRoundRect(x - g, y, x + w + g, y + h + g * 2, g * 7, g * 7, p); p.setColor(down[t] ? 0xffffffff : 0xffececf0); c.drawRoundRect(r, g * 6, g * 6, p); p.setColor(0xff111114); p.setTypeface(bold); p.setTextSize(g * 25); c.drawText(label(row[t], k), r.centerX(), r.centerY() - (p.ascent() + p.descent()) / 2, p); p.setTypeface(font); }
    }
    void line(float g) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(g * 1.25f); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND); }
    void rubSign(Canvas c, float X, float Y, float g) { line(g); float a = g * 5; q.rewind(); q.moveTo(X - a * 1.6f, Y); q.lineTo(X - a * .6f, Y - a); q.lineTo(X + a * 1.3f, Y - a); q.lineTo(X + a * 1.3f, Y + a); q.lineTo(X - a * .6f, Y + a); q.close(); c.drawPath(q, p); c.drawLine(X - a * .05f, Y - a * .4f, X + a * .75f, Y + a * .4f, p); c.drawLine(X + a * .75f, Y - a * .4f, X - a * .05f, Y + a * .4f, p); p.setStyle(Paint.Style.FILL); }
    void capSign(Canvas c, float X, float Y, float g) { line(g); float a = g * 5.5f; q.rewind(); q.moveTo(X, Y - a * 1.1f); q.lineTo(X + a * 1.1f, Y + a * .1f); q.lineTo(X + a * .5f, Y + a * .1f); q.lineTo(X + a * .5f, Y + a * .9f); q.lineTo(X - a * .5f, Y + a * .9f); q.lineTo(X - a * .5f, Y + a * .1f); q.lineTo(X - a * 1.1f, Y + a * .1f); q.close(); if (caps > 0) p.setStyle(Paint.Style.FILL_AND_STROKE); c.drawPath(q, p); if (caps == 2) c.drawLine(X - a * .5f, Y + a * 1.45f, X + a * .5f, Y + a * 1.45f, p); p.setStyle(Paint.Style.FILL); }
    void glass(Canvas c, float X, float Y, float g) { line(g * 1.5f); c.drawCircle(X - g * 1.5f, Y - g * 1.5f, g * 5, p); c.drawLine(X + g * 2.2f, Y + g * 2.2f, X + g * 6.5f, Y + g * 6.5f, p); p.setStyle(Paint.Style.FILL); }
    /** Which key is nearest. One that you are already on keeps you a little longer, so it never flickers between two. */
    void at(int t, float x, float y) {
      if (row[t] >= 0) { key(row[t], col[t]); float m = getWidth() / 90f; r.inset(-m, -m); if (r.contains(x, y)) return; }
      row[t] = Math.max(0, Math.min(3, (int) ((y - strip()) * 4 / (getHeight() - strip())))); float best = 1e9f; for (int i = 0; i < ROWS[set][row[t]].length(); i++) { key(row[t], i); float d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0; if (d < best) { best = d; col[t] = i; } }
    }
    boolean rubs(int t) { return row[t] == 2 && ROWS[set][2].charAt(col[t]) == '<'; }
    void press(int t) {
      char k = ROWS[set][row[t]].charAt(col[t]); int y = row[t]; if (go(y, k)) { app.enter(); return; } if (k == '<') { app.rub(); return; } if (y == 3 && (k == '#' || k == 'a')) { set = 1 - set; for (int i = 0; i < 3; i++) if (i != t) row[i] = -1; col[t] = 0; return; }
      if (k == '^') { long n = SystemClock.uptimeMillis(); caps = caps == 1 && n - capT < 450 ? 2 : caps > 0 ? 0 : 1; capT = n; return; } app.type(label(y, k).equals("space") ? " " : label(y, k)); if (caps == 1) caps = 0;
    }
    void holdRub(int t) { rubBy = t; rubbed = false; removeCallbacks(again); postDelayed(again, 420); } void stopRub(int t) { if (rubBy == t) { rubBy = -1; removeCallbacks(again); } }
    void clear() { for (int t = 0; t < 3; t++) { row[t] = -1; down[t] = false; } rubBy = -1; removeCallbacks(again); invalidate(); }
    /** kind 0: over it, 1: presses, 2: lets go, 3: gone. x and y are in this view. */
    void thumb(int t, int kind, float x, float y) {
      if (kind == 3) { row[t] = -1; down[t] = false; stopRub(t); } else if (kind == 2) { down[t] = false; stopRub(t); } else { at(t, x, y); if (kind == 1) { down[t] = true; press(t); if (row[t] >= 0 && rubs(t)) holdRub(t); } } invalidate();
    }
    @Override public boolean onTouchEvent(MotionEvent e) {
      int a = e.getAction(); final int t = FINGER; if (a == MotionEvent.ACTION_CANCEL) { row[t] = -1; down[t] = false; stopRub(t); invalidate(); return true; } at(t, e.getX(), e.getY()); down[t] = true;
      if (a == MotionEvent.ACTION_DOWN && rubs(t)) holdRub(t); else if (!rubs(t)) stopRub(t); if (a == MotionEvent.ACTION_UP) { boolean did = rubBy == t && rubbed; stopRub(t); if (!did) press(t); row[t] = -1; down[t] = false; } invalidate(); return true;
    }
  }

  /**
   * Better sound for whatever film is running: fuller lows, clearer voices, quiet and loud brought closer together, a limit so that loud never cracks, and it comes from where the phone is.
   * Runs in the page twice a second. A film whose sound the page may not touch keeps its own, and is only made louder or quieter. Returns whether something is being heard.
   */
  static final String SOUND = "(function(G,P,D){try{var L=window.__ll||(window.__ll={n:0,ok:0,bad:0});try{if(sessionStorage.getItem('__ll'))L.bad=1}catch(e){}"
    + "function graph(){var c=L.c=new AudioContext({latencyHint:'interactive'}),f=function(t,h,g,q){var b=c.createBiquadFilter();b.type=t;b.frequency.value=h;b.gain.value=g||0;if(q)b.Q.value=q;return b},k=function(t,r,w,a,b){var m=c.createDynamicsCompressor();m.threshold.value=t;m.ratio.value=r;m.knee.value=w;m.attack.value=a;m.release.value=b;return m};"
    + "L.i=c.createGain();L.a=c.createAnalyser();L.a.fftSize=2048;L.i.connect(L.a);L.g=c.createGain();L.g.gain.value=0;L.p=c.createStereoPanner();var z=[L.i,f('highpass',28,0,.7),f('lowshelf',130,3.5),f('peaking',320,-1.5,.9),f('peaking',2800,1.8,.8),f('highshelf',7500,2.5),k(-22,2.4,18,.012,.22),L.g,L.p,k(-2.5,20,3,.002,.12),c.destination];for(var i=1;i<z.length;i++)z[i-1].connect(z[i])}"
    + "var u=document.querySelector('.ytp-unmute');if(u&&/^.(watch|shorts)/.test(location.pathname)&&!L.u){L.u=1;u.click()}"
    + "var heard=false,vs=document.querySelectorAll('video');for(var i=0;i<vs.length;i++){var v=vs[i],run=!v.paused&&!v.ended&&v.readyState>2;if(run&&!v.muted)heard=true;var own=/^blob:/.test(v.currentSrc||'')&&!v.mediaKeys;"
    + "if(run&&own&&!v.__ll&&!L.bad){if(!L.c)graph();if(L.c.state=='running'){v.__ll=L.c.createMediaElementSource(v);v.__ll.connect(L.i)}else L.c.resume()}"
    + "if(v.__ll){if(v.volume!=1)v.volume=1;if(L.c.state!='running')L.c.resume();if(run&&!v.muted&&!L.ok){var b=new Float32Array(2048),m=0;L.a.getFloatTimeDomainData(b);for(var j=0;j<2048;j++)m=Math.max(m,Math.abs(b[j]));if(m>1e-5)L.ok=1;else if(++L.n>24){sessionStorage.setItem('__ll','1');location.reload()}}}"
    + "else{var w=Math.min(1,G);if(Math.abs(v.volume-w)>.01)v.volume=w}}"
    + "if(L.c){var t=L.c.currentTime;L.g.gain.setTargetAtTime(G*D,t,.04);L.p.pan.setTargetAtTime(P,t,.05)}return heard}catch(e){return 'x '+e}})";
  float loud = .6f, pan, near = 1; volatile boolean heard;
  // as loud as you ask: silent at the bottom, as the film was made at two thirds, twice that at the top
  String sound() { double g = 2 * Math.pow(loud, 1.7); return SOUND + String.format(java.util.Locale.ROOT, "(%.3f,%.3f,%.3f)", g, pan, near); }
  void tune() { if (web == null || broken || !live()) { heard = false; songState = 0; return; } web.evaluateJavascript(sound(), r -> { heard = "true".equals(r); if (test && r != null && r.startsWith("\"x")) Log.i("longline-page", "sound: " + r); }); }
  /** What is on: its name, whose it is, where it is, how long it is (-1 if it has no end) and whether it runs. A film without sound, such as the little ones in the list, is not music. */
  static final String SONG = "(function(){try{var vs=document.querySelectorAll('video'),v=null;for(var i=0;i<vs.length;i++){var q=vs[i];if(q.muted||q.readyState<1||(q.paused&&!(q.currentTime>0)))continue;if(!v||(v.paused&&!q.paused))v=q}if(!v)return null;"
    + "var p=v.closest('.html5-video-player'),d=p&&p.getVideoData?p.getVideoData():null,ad=!!p&&p.classList.contains('ad-showing');"
    + "return [ad?'Advert':d&&d.title||document.title.replace(/^\\(\\d+\\) /,'').replace(/ - YouTube$/,''),ad?'':d&&d.author||'',v.currentTime,d&&d.isLive&&!ad||!isFinite(v.duration)?-1:v.duration,v.paused||v.ended?2:1]}catch(e){return null}})()";
  private String songText = "\n"; private boolean songNew; private float songAt, songLen; private long songT; private volatile int songState;
  // the letters the game can draw: accents come off, what is left over goes
  static String plain(String s) { return java.text.Normalizer.normalize(s, java.text.Normalizer.Form.NFKD).replaceAll("[\u2018\u2019\u02bc]", "'").replaceAll("[\u201c\u201d]", "\"").replaceAll("[\u2010-\u2015\u2212]", "-").replaceAll("[\u00b7\u2022|]", "-").replace("\u00d8", "O").replace("\u00f8", "o").replace("\u00df", "ss").replace("\u0142", "l").replace("\u00e6", "ae").replaceAll("\\p{M}", "").replaceAll("[^ -~]+", " ").replaceAll(" +", " ").trim(); }
  void listen() {
    web.evaluateJavascript(SONG, r -> { try {
      if (r == null || r.equals("null") || !live()) { songState = 0; idle++; if (how == POCKET && idle == REST) wake(); return; }
      org.json.JSONArray a = new org.json.JSONArray(r); String t = plain(a.optString(0, "")), b = plain(a.optString(1, "")); if (!t.matches(".*[A-Za-z0-9].*")) t = "YouTube video"; String all = t + "\n" + b;
      synchronized (this) { if (!all.equals(songText)) { songText = all; songNew = true; } songAt = (float) a.optDouble(2, 0); songLen = (float) a.optDouble(3, -1); songT = SystemClock.uptimeMillis(); songState = a.optInt(4, 0); }
      if (songState == 1) idle = 0; else { idle++; if (how == POCKET && idle == REST) wake(); }
    } catch (Exception e) { songState = 0; } });
  }
  /** For the game: fills in where the song is, how long it is, and 0 nothing, 1 playing, 2 paused. Returns its name and whose it is when they are new, else null. */
  synchronized String song(float[] f) { f[0] = songAt + (songState == 1 ? (SystemClock.uptimeMillis() - songT) / 1000f : 0); f[1] = songLen; f[2] = songState; if (!songNew) return null; songNew = false; return songText; }
  final Runnable tuner = new Runnable() { @Override public void run() { tune(); if (web != null && !broken && live()) listen(); main.postDelayed(this, 500); } };
}
