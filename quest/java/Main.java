package io.github.austinslair.longline;

import android.app.NativeActivity;

/** The game itself is all in the native library. This is only its way to the phone's web page. */
public final class Main extends NativeActivity {
  private final Web web = new Web(this);
  // called by the game, on the thread it draws on
  public void pageOpen(int tex, int w, int h) { web.open(tex, w, h); }
  public int pageFrame(float[] m) { int s = web.frame(); if ((s & 16) != 0) web.st.getTransformMatrix(m); return s; }
  public void pageTouch(int kind, float x, float y) { web.touch(kind, x, y); }
  public void pageShow(int how) { web.show(how); }
  public String pageSong(float[] f) { return web.song(f); }
  public void pageTurn(int d) { web.turn(d); }
  @Override protected void onPause() { super.onPause(); web.awake(false); }
  @Override protected void onResume() { super.onResume(); web.awake(true); }
}
