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
  private android.net.wifi.WifiManager.WifiLock quick; private android.net.wifi.WifiManager.MulticastLock calls;      // no naps of the Wi-Fi while playing, and calls to everybody on it are heard
  @Override protected void onPause() { super.onPause(); web.awake(false); if (quick != null) { quick.release(); calls.release(); } }
  @Override protected void onResume() {
    super.onResume(); web.awake(true);
    if (quick == null) { android.net.wifi.WifiManager m = (android.net.wifi.WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE); if (m == null) return; quick = m.createWifiLock(android.net.wifi.WifiManager.WIFI_MODE_FULL_LOW_LATENCY, "longline"); calls = m.createMulticastLock("longline"); quick.setReferenceCounted(false); calls.setReferenceCounted(false); }
    quick.acquire(); calls.acquire();
  }
}
