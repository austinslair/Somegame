// Talking to the headset: OpenXR for the picture, the controllers and the buzz, AAudio for the sound. Also runs on a computer against a pretend
// headset (Monado), which is how it is tested.
#include "game.h"
#include "page.h"
#include "files.h"
#include <unistd.h>
#include <chrono>
#include <cstdlib>
#include <sys/stat.h>
#ifdef __ANDROID__
#include <aaudio/AAudio.h>
#include <android_native_app_glue.h>
#include <jni.h>
#define XR_USE_PLATFORM_ANDROID
#else
#define XR_USE_PLATFORM_EGL
#endif
#define XR_USE_GRAPHICS_API_OPENGL_ES
#include <openxr/openxr.h>
#include <openxr/openxr_platform.h>
#include <GLES2/gl2ext.h>
#include <EGL/eglext.h>
static std::string gDir, gCache;
#ifdef __ANDROID__
static AAssetManager* gAssets;
std::vector<uint8_t> readFile(const char* n) { std::vector<uint8_t> v; if (AAsset* a = AAssetManager_open(gAssets, n, AASSET_MODE_STREAMING)) { v.resize(AAsset_getLength64(a)); size_t o = 0; int r; while (o < v.size() && (r = AAsset_read(a, v.data() + o, std::min<size_t>(v.size() - o, 1 << 22))) > 0) o += r; if (o != v.size()) v.clear(); AAsset_close(a); } return v; }
#else
std::vector<uint8_t> readFile(const char* n) { std::vector<uint8_t> v; if (FILE* f = fopen((gDir + "/" + n).c_str(), "rb")) { fseek(f, 0, SEEK_END); v.resize(ftell(f)); fseek(f, 0, SEEK_SET); if (fread(v.data(), 1, v.size(), f) != v.size()) v.clear(); fclose(f); } return v; }
#endif
std::string cacheDir() { return gCache; }
static XrInstance inst; static bool ok(XrResult r, const char* w) { if (XR_SUCCEEDED(r)) return true; char b[XR_MAX_RESULT_STRING_SIZE] = "?"; if (inst) xrResultToString(inst, r, b); LOG("%s: %s (%d)", w, b, (int)r); return false; }
template <class F> static F fn(const char* n) { PFN_xrVoidFunction f = nullptr; xrGetInstanceProcAddr(inst, n, &f); return (F)f; }
typedef void (*MV)(GLenum, GLenum, GLuint, GLint, GLint, GLsizei); typedef void (*MVMS)(GLenum, GLenum, GLuint, GLint, GLsizei, GLint, GLsizei);
#ifndef GL_FRAMEBUFFER_SRGB_EXT
#define GL_FRAMEBUFFER_SRGB_EXT 0x8DB9
#endif
struct App {
  Game g; EGLDisplay dpy; EGLContext ctx; EGLConfig cfg; XrSystemId sys = 0; XrSession ses = XR_NULL_HANDLE; XrSpace space, viewSpace, aim[2]; XrSessionState st = XR_SESSION_STATE_UNKNOWN; bool running = false, quit = false, ready = false; std::vector<const char*> on; bool has(const char* e) { for (auto x : on) if (!strcmp(x, e)) return true; return false; }
  XrSwapchain sc[2]; int nsc = 1, W = 0, H = 0; std::vector<XrSwapchainImageOpenGLESKHR> img[2]; std::vector<GLuint> fbo[2]; GLuint depth[2] = {}; bool mv = false; XrActionSet set; XrAction aPose, aTrig, aGrip, aStick, aA, aB, aClick, aTouch, aBuzz, aMenu; XrPath hand[2]; XrTime lastT = 0; double fps = 72, spare = 0; float period = 1 / 72.f; int frames = 0, maxFrames = -1; std::string shot;
#ifdef __ANDROID__
  // the phone's page lives in Java (java/Web.java): it is opened the first time you tap YouTube, and only asked for its picture while it is on the screen
  JNIEnv* env = nullptr; Page pg; int pgOpen = 0, pgLie = 0; bool pgOn = false; jmethodID jOpen, jFrame, jTouch, jShow, jTurn; jfloatArray jM = nullptr;
  void page() {
    jobject A = app->activity->clazz; bool on = g.app == 1 && g.holder() >= 0; auto bad = [&] { if (!env->ExceptionCheck()) return false; env->ExceptionDescribe(); env->ExceptionClear(); return true; };
    if (on && !pgOpen) { pgOpen = 1; jclass C = env->GetObjectClass(A); jOpen = env->GetMethodID(C, "pageOpen", "(III)V"); jFrame = env->GetMethodID(C, "pageFrame", "([F)I"); jTouch = env->GetMethodID(C, "pageTouch", "(IFF)V"); jShow = env->GetMethodID(C, "pageShow", "(Z)V"); jTurn = env->GetMethodID(C, "pageTurn", "(I)V"); if (bad() || !pg.make()) { pgOpen = -1; LOG("no page"); return; } jM = (jfloatArray)env->NewGlobalRef(env->NewFloatArray(16)); g.w.named["uPage"] = pg.to; g.w.forget(); env->CallVoidMethod(A, jOpen, (jint)pg.from, (jint)Page::W, (jint)Page::H); pgOn = true; if (bad()) pgOpen = -1; }
    if (pgOpen < 1) { g.taps.clear(); return; } if (on != pgOn) { pgOn = on; env->CallVoidMethod(A, jShow, (jboolean)on); } if (g.lie != pgLie) { pgLie = g.lie; env->CallVoidMethod(A, jTurn, (jint)pgLie); }
    for (auto& t : g.taps) env->CallVoidMethod(A, jTouch, (jint)t.kind, (jfloat)(t.x * Page::W), (jfloat)(t.y * Page::H)); g.taps.clear();
    if (on) { int s = env->CallIntMethod(A, jFrame, jM); if (!env->ExceptionCheck()) { g.page = s & 15; g.keys = s & 32; g.playing = s & 64; if (s & 16) { float m[16]; env->GetFloatArrayRegion(jM, 0, 16, m); pg.draw(m); g.w.forget(); } } } else g.keys = g.playing = false; bad(); }
  android_app* app = nullptr; bool resumed = false; AAudioStream* au = nullptr;
#else
  void page() { g.taps.clear(); }
#endif
  bool gl() {
    dpy = eglGetDisplay(EGL_DEFAULT_DISPLAY);
#ifndef __ANDROID__
    dpy = eglGetPlatformDisplay(EGL_PLATFORM_SURFACELESS_MESA, EGL_DEFAULT_DISPLAY, nullptr);
#endif
    if (!eglInitialize(dpy, nullptr, nullptr)) return false; eglBindAPI(EGL_OPENGL_ES_API); EGLint n = 0, ca[] = {EGL_RED_SIZE, 8, EGL_GREEN_SIZE, 8, EGL_BLUE_SIZE, 8, EGL_ALPHA_SIZE, 8, EGL_DEPTH_SIZE, 0, EGL_RENDERABLE_TYPE, EGL_OPENGL_ES3_BIT, EGL_SURFACE_TYPE, EGL_PBUFFER_BIT, EGL_NONE}; if (!eglChooseConfig(dpy, ca, &cfg, 1, &n) || !n) return false;
    EGLint xa[] = {EGL_CONTEXT_MAJOR_VERSION, 3, EGL_CONTEXT_MINOR_VERSION, 2, EGL_NONE}, sa[] = {EGL_WIDTH, 16, EGL_HEIGHT, 16, EGL_NONE}; ctx = eglCreateContext(dpy, cfg, EGL_NO_CONTEXT, xa); EGLSurface s = eglCreatePbufferSurface(dpy, cfg, sa); return eglMakeCurrent(dpy, s, s, ctx); }
  bool instance() {
#ifdef __ANDROID__
    if (auto init = fn<PFN_xrInitializeLoaderKHR>("xrInitializeLoaderKHR")) { XrLoaderInitInfoAndroidKHR i{XR_TYPE_LOADER_INIT_INFO_ANDROID_KHR}; i.applicationVM = app->activity->vm; i.applicationContext = app->activity->clazz; init((XrLoaderInitInfoBaseHeaderKHR*)&i); }
    std::vector<const char*> want = {XR_KHR_OPENGL_ES_ENABLE_EXTENSION_NAME, XR_KHR_ANDROID_CREATE_INSTANCE_EXTENSION_NAME};
#else
    std::vector<const char*> want = {XR_KHR_OPENGL_ES_ENABLE_EXTENSION_NAME, "XR_MNDX_egl_enable"};
#endif
    size_t must = want.size(); for (const char* e : {"XR_EXT_performance_settings", "XR_FB_display_refresh_rate", "XR_KHR_android_thread_settings", "XR_EXT_local_floor", "XR_META_performance_metrics"}) want.push_back(e); uint32_t n = 0; xrEnumerateInstanceExtensionProperties(nullptr, 0, &n, nullptr); std::vector<XrExtensionProperties> ex(n, {XR_TYPE_EXTENSION_PROPERTIES}); xrEnumerateInstanceExtensionProperties(nullptr, n, &n, ex.data()); for (size_t i = 0; i < want.size(); i++) { bool f = false; for (auto& e : ex) f |= !strcmp(e.extensionName, want[i]); if (f) on.push_back(want[i]); else if (i < must) { LOG("missing %s", want[i]); return false; } }
    XrInstanceCreateInfo c{XR_TYPE_INSTANCE_CREATE_INFO}; strcpy(c.applicationInfo.applicationName, "Longline"); c.applicationInfo.apiVersion = XR_MAKE_VERSION(1, 0, 20); c.enabledExtensionCount = on.size(); c.enabledExtensionNames = on.data();
#ifdef __ANDROID__
    XrInstanceCreateInfoAndroidKHR a{XR_TYPE_INSTANCE_CREATE_INFO_ANDROID_KHR}; a.applicationVM = app->activity->vm; a.applicationActivity = app->activity->clazz; c.next = &a;
#endif
    if (!ok(xrCreateInstance(&c, &inst), "xrCreateInstance")) return false; XrSystemGetInfo s{XR_TYPE_SYSTEM_GET_INFO}; s.formFactor = XR_FORM_FACTOR_HEAD_MOUNTED_DISPLAY; return ok(xrGetSystem(inst, &s, &sys), "xrGetSystem"); }
  bool session() {
    XrGraphicsRequirementsOpenGLESKHR rq{XR_TYPE_GRAPHICS_REQUIREMENTS_OPENGL_ES_KHR}; if (auto f = fn<PFN_xrGetOpenGLESGraphicsRequirementsKHR>("xrGetOpenGLESGraphicsRequirementsKHR")) f(inst, sys, &rq);
#ifdef __ANDROID__
    XrGraphicsBindingOpenGLESAndroidKHR b{XR_TYPE_GRAPHICS_BINDING_OPENGL_ES_ANDROID_KHR}; b.display = dpy; b.config = cfg; b.context = ctx;
#else
    XrGraphicsBindingEGLMNDX b{XR_TYPE_GRAPHICS_BINDING_EGL_MNDX}; b.getProcAddress = (decltype(b.getProcAddress))eglGetProcAddress; b.display = dpy; b.config = cfg; b.context = ctx;
#endif
    XrSessionCreateInfo c{XR_TYPE_SESSION_CREATE_INFO}; c.next = &b; c.systemId = sys; if (!ok(xrCreateSession(inst, &c, &ses), "xrCreateSession")) return false;
    uint32_t n = 0; xrEnumerateReferenceSpaces(ses, 0, &n, nullptr); std::vector<XrReferenceSpaceType> rs(n); xrEnumerateReferenceSpaces(ses, n, &n, rs.data()); XrReferenceSpaceType best = XR_REFERENCE_SPACE_TYPE_LOCAL; for (auto r : rs) if (r == XR_REFERENCE_SPACE_TYPE_STAGE && best == XR_REFERENCE_SPACE_TYPE_LOCAL) best = r; else if ((int)r == 1000426000) best = r; XrReferenceSpaceCreateInfo r{XR_TYPE_REFERENCE_SPACE_CREATE_INFO}; r.referenceSpaceType = best; r.poseInReferenceSpace.orientation.w = 1; if (!ok(xrCreateReferenceSpace(ses, &r, &space), "floor")) return false; if (best == XR_REFERENCE_SPACE_TYPE_LOCAL) LOG("no floor level; using eye level");
    // buttons
    XrActionSetCreateInfo as{XR_TYPE_ACTION_SET_CREATE_INFO}; strcpy(as.actionSetName, "play"); strcpy(as.localizedActionSetName, "Play"); xrCreateActionSet(inst, &as, &set); xrStringToPath(inst, "/user/hand/left", &hand[0]); xrStringToPath(inst, "/user/hand/right", &hand[1]); auto act = [&](XrAction& a, XrActionType t, const char* nm) { XrActionCreateInfo i{XR_TYPE_ACTION_CREATE_INFO}; i.actionType = t; strcpy(i.actionName, nm); strcpy(i.localizedActionName, nm); i.countSubactionPaths = 2; i.subactionPaths = hand; ok(xrCreateAction(set, &i, &a), nm); };
    act(aPose, XR_ACTION_TYPE_POSE_INPUT, "aim"); act(aTrig, XR_ACTION_TYPE_FLOAT_INPUT, "trigger"); act(aGrip, XR_ACTION_TYPE_FLOAT_INPUT, "grip"); act(aStick, XR_ACTION_TYPE_VECTOR2F_INPUT, "stick"); act(aA, XR_ACTION_TYPE_BOOLEAN_INPUT, "lower_button"); act(aB, XR_ACTION_TYPE_BOOLEAN_INPUT, "upper_button"); act(aClick, XR_ACTION_TYPE_BOOLEAN_INPUT, "stick_press"); act(aTouch, XR_ACTION_TYPE_BOOLEAN_INPUT, "thumb"); act(aMenu, XR_ACTION_TYPE_BOOLEAN_INPUT, "menu"); act(aBuzz, XR_ACTION_TYPE_VIBRATION_OUTPUT, "buzz");
    std::vector<XrActionSuggestedBinding> B; auto bind = [&](XrAction a, const char* p) { XrPath q; if (XR_SUCCEEDED(xrStringToPath(inst, p, &q))) B.push_back({a, q}); }; for (const char* h : {"left", "right"}) { std::string u = std::string("/user/hand/") + h; bool L = h[0] == 'l'; bind(aPose, (u + "/input/aim/pose").c_str()); bind(aTrig, (u + "/input/trigger/value").c_str()); bind(aGrip, (u + "/input/squeeze/value").c_str()); bind(aStick, (u + "/input/thumbstick").c_str()); bind(aA, (u + (L ? "/input/x/click" : "/input/a/click")).c_str()); bind(aB, (u + (L ? "/input/y/click" : "/input/b/click")).c_str()); bind(aClick, (u + "/input/thumbstick/click").c_str()); bind(aTouch, (u + "/input/thumbstick/touch").c_str()); bind(aBuzz, (u + "/output/haptic").c_str()); }
    bind(aMenu, "/user/hand/left/input/menu/click"); XrInteractionProfileSuggestedBinding sb{XR_TYPE_INTERACTION_PROFILE_SUGGESTED_BINDING}; xrStringToPath(inst, "/interaction_profiles/oculus/touch_controller", &sb.interactionProfile); sb.suggestedBindings = B.data(); sb.countSuggestedBindings = B.size(); ok(xrSuggestInteractionProfileBindings(inst, &sb), "bindings"); XrSessionActionSetsAttachInfo at{XR_TYPE_SESSION_ACTION_SETS_ATTACH_INFO}; at.countActionSets = 1; at.actionSets = &set; ok(xrAttachSessionActionSets(ses, &at), "attach"); for (int i = 0; i < 2; i++) { XrActionSpaceCreateInfo s{XR_TYPE_ACTION_SPACE_CREATE_INFO}; s.action = aPose; s.subactionPath = hand[i]; s.poseInActionSpace.orientation.w = 1; xrCreateActionSpace(ses, &s, &aim[i]); }
    return chains(); }
  bool chains() {
    XrViewConfigurationView v[2] = {{XR_TYPE_VIEW_CONFIGURATION_VIEW}, {XR_TYPE_VIEW_CONFIGURATION_VIEW}}; uint32_t n = 2; if (!ok(xrEnumerateViewConfigurationViews(inst, sys, XR_VIEW_CONFIGURATION_TYPE_PRIMARY_STEREO, 2, &n, v), "views")) return false; W = v[0].recommendedImageRectWidth; H = v[0].recommendedImageRectHeight; if (getenv("SMALL")) { W = 480; H = 480; }
    uint32_t nf = 0; xrEnumerateSwapchainFormats(ses, 0, &nf, nullptr); std::vector<int64_t> fm(nf); xrEnumerateSwapchainFormats(ses, nf, &nf, fm.data()); int64_t F = 0; for (auto f : fm) if (f == GL_SRGB8_ALPHA8) F = f; if (!F) for (auto f : fm) if (f == GL_RGBA8) F = f; if (!F && nf) F = fm[0];
    const char* ex = (const char*)glGetString(GL_EXTENSIONS); auto E = [&](const char* s) { return ex && strstr(ex, s); }; mv = E("GL_OVR_multiview2") && !getenv("NOMV"); auto fMS = (MVMS)eglGetProcAddress("glFramebufferTextureMultisampleMultiviewOVR"); if (!E("GL_OVR_multiview_multisampled_render_to_texture")) fMS = nullptr; auto fMV = (MV)eglGetProcAddress("glFramebufferTextureMultiviewOVR"); auto f2D = (PFNGLFRAMEBUFFERTEXTURE2DMULTISAMPLEEXTPROC)eglGetProcAddress("glFramebufferTexture2DMultisampleEXT"); if (mv && !fMV && !fMS) mv = false; bool srgbCtl = E("GL_EXT_sRGB_write_control"); if (srgbCtl) glDisable(GL_FRAMEBUFFER_SRGB_EXT); g.w.multiview = mv; g.w.srgbWrite = srgbCtl || F != GL_SRGB8_ALPHA8;   // the shaders work out their own gamma; if the chip insists on doing it too, they stop
    nsc = mv ? 1 : 2; for (int i = 0; i < nsc; i++) { XrSwapchainCreateInfo c{XR_TYPE_SWAPCHAIN_CREATE_INFO}; c.usageFlags = XR_SWAPCHAIN_USAGE_COLOR_ATTACHMENT_BIT | XR_SWAPCHAIN_USAGE_SAMPLED_BIT; c.format = F; c.sampleCount = 1; c.width = W; c.height = H; c.faceCount = 1; c.arraySize = mv ? 2 : 1; c.mipCount = 1; if (!ok(xrCreateSwapchain(ses, &c, &sc[i]), "swapchain")) return false; uint32_t k = 0; xrEnumerateSwapchainImages(sc[i], 0, &k, nullptr); img[i].assign(k, {XR_TYPE_SWAPCHAIN_IMAGE_OPENGL_ES_KHR}); xrEnumerateSwapchainImages(sc[i], k, &k, (XrSwapchainImageBaseHeader*)img[i].data());
      glGenTextures(1, &depth[i]); GLenum T = mv ? GL_TEXTURE_2D_ARRAY : GL_TEXTURE_2D; glBindTexture(T, depth[i]); if (mv) glTexStorage3D(T, 1, GL_DEPTH_COMPONENT24, W, H, 2); else glTexStorage2D(T, 1, GL_DEPTH_COMPONENT24, W, H); fbo[i].resize(k); glGenFramebuffers(k, fbo[i].data()); for (uint32_t q = 0; q < k; q++) { glBindFramebuffer(GL_FRAMEBUFFER, fbo[i][q]); GLuint t = img[i][q].image; if (mv && fMS) { fMS(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, t, 0, 4, 0, 2); fMS(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, depth[i], 0, 4, 0, 2); } else if (mv) { fMV(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, t, 0, 0, 2); fMV(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, depth[i], 0, 0, 2); } else if (f2D && E("GL_EXT_multisampled_render_to_texture")) { f2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, T, t, 0, 4); f2D(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, T, depth[i], 0, 4); } else { glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, T, t, 0); glFramebufferTexture2D(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, T, depth[i], 0); } GLenum s = glCheckFramebufferStatus(GL_FRAMEBUFFER); if (s != GL_FRAMEBUFFER_COMPLETE) { LOG("framebuffer %x", s); return false; } } }
    LOG("picture %d by %d, both eyes at once: %d, smooth edges: %d, own gamma: %d", W, H, mv, fMS || f2D, g.w.srgbWrite); g.resW = W; g.resH = H; return true; }
  void begin() { XrSessionBeginInfo b{XR_TYPE_SESSION_BEGIN_INFO}; b.primaryViewConfigurationType = XR_VIEW_CONFIGURATION_TYPE_PRIMARY_STEREO; running = ok(xrBeginSession(ses, &b), "begin"); if (has("XR_FB_display_refresh_rate")) if (auto f = fn<PFN_xrRequestDisplayRefreshRateFB>("xrRequestDisplayRefreshRateFB")) f(ses, 72); if (has("XR_EXT_performance_settings")) if (auto f = fn<PFN_xrPerfSettingsSetPerformanceLevelEXT>("xrPerfSettingsSetPerformanceLevelEXT")) { f(ses, XR_PERF_SETTINGS_DOMAIN_CPU_EXT, XR_PERF_SETTINGS_LEVEL_SUSTAINED_HIGH_EXT); f(ses, XR_PERF_SETTINGS_DOMAIN_GPU_EXT, XR_PERF_SETTINGS_LEVEL_SUSTAINED_HIGH_EXT); }
#ifdef __ANDROID__
    if (has("XR_KHR_android_thread_settings")) if (auto f = fn<PFN_xrSetAndroidApplicationThreadKHR>("xrSetAndroidApplicationThreadKHR")) f(ses, XR_ANDROID_THREAD_TYPE_APPLICATION_MAIN_KHR, gettid());
#endif
    lastT = 0; metrics(true); }
  typedef XrResult(XRAPI_PTR* SetM)(XrSession, const void*); typedef XrResult(XRAPI_PTR* AskM)(XrSession, XrPath, void*); XrPath gpuPath = 0; AskM ask = nullptr; struct MState { XrStructureType t; const void* next; XrBool32 enabled; }; struct MCount { XrStructureType t; const void* next; XrFlags64 flags; int unit; uint32_t u; float f; };   // XR_META_performance_metrics, which older headers do not know
  void metrics(bool e) { if (!has("XR_META_performance_metrics")) return; auto f = fn<SetM>("xrSetPerformanceMetricsStateMETA"); ask = fn<AskM>("xrQueryPerformanceMetricsCounterMETA"); MState s{(XrStructureType)1000232001, nullptr, e}; if (f) f(ses, &s); xrStringToPath(inst, "/perfmetrics_meta/app/gpu_frametime", &gpuPath); }
  void events() { XrEventDataBuffer e{XR_TYPE_EVENT_DATA_BUFFER}; while (xrPollEvent(inst, &e) == XR_SUCCESS) { if (e.type == XR_TYPE_EVENT_DATA_SESSION_STATE_CHANGED) { st = ((XrEventDataSessionStateChanged*)&e)->state; if (st == XR_SESSION_STATE_READY) begin(); else if (st == XR_SESSION_STATE_STOPPING) { running = false; xrEndSession(ses); } else if (st == XR_SESSION_STATE_EXITING || st == XR_SESSION_STATE_LOSS_PENDING) quit = true; } else if (e.type == XR_TYPE_EVENT_DATA_INSTANCE_LOSS_PENDING) quit = true; e = {XR_TYPE_EVENT_DATA_BUFFER}; } }
  static V3 v3(XrVector3f v) { return {v.x, v.y, v.z}; } static Q4 q4(XrQuaternionf q) { return {q.x, q.y, q.z, q.w}; }
  void input(XrTime t) {
    XrActiveActionSet a{set, XR_NULL_PATH}; XrActionsSyncInfo s{XR_TYPE_ACTIONS_SYNC_INFO}; s.countActiveActionSets = 1; s.activeActionSets = &a; bool sync = xrSyncActions(ses, &s) == XR_SUCCESS; g.in.menu = false; if (sync) { XrActionStateGetInfo q{XR_TYPE_ACTION_STATE_GET_INFO}; q.action = aMenu; q.subactionPath = hand[0]; XrActionStateBoolean v{XR_TYPE_ACTION_STATE_BOOLEAN}; if (XR_SUCCEEDED(xrGetActionStateBoolean(ses, &q, &v))) g.in.menu = v.isActive && v.currentState; } for (int i = 0; i < 2; i++) { XHand& h = g.in.h[i]; XrSpaceLocation l{XR_TYPE_SPACE_LOCATION}; const XrSpaceLocationFlags F = XR_SPACE_LOCATION_POSITION_VALID_BIT | XR_SPACE_LOCATION_ORIENTATION_VALID_BIT; if (!sync || XR_FAILED(xrLocateSpace(aim[i], space, t, &l)) || (l.locationFlags & F) != F) { h.ok = false; continue; } h.ok = true; h.p = v3(l.pose.position); h.q = q4(l.pose.orientation).unit(); XrActionStateGetInfo q{XR_TYPE_ACTION_STATE_GET_INFO}; q.subactionPath = hand[i];
      auto f = [&](XrAction x) { q.action = x; XrActionStateFloat v{XR_TYPE_ACTION_STATE_FLOAT}; xrGetActionStateFloat(ses, &q, &v); return v.isActive ? v.currentState : 0.f; }; auto b = [&](XrAction x) { q.action = x; XrActionStateBoolean v{XR_TYPE_ACTION_STATE_BOOLEAN}; xrGetActionStateBoolean(ses, &q, &v); return v.isActive && v.currentState; }; h.trig = f(aTrig); h.grip = f(aGrip); q.action = aStick; XrActionStateVector2f v{XR_TYPE_ACTION_STATE_VECTOR2F}; xrGetActionStateVector2f(ses, &q, &v); h.x = v.isActive ? v.currentState.x : 0; h.y = v.isActive ? -v.currentState.y : 0; h.a = b(aA); h.b = b(aB); h.click = b(aClick); h.thumb = b(aTouch) || h.a || h.b; } }   // browsers count the stick downwards; so does the game
  void buzz() { for (auto& b : g.buzz) { XrHapticVibration v{XR_TYPE_HAPTIC_VIBRATION}; v.amplitude = clamp(b.amp, 0, 1); v.duration = (XrDuration)(b.sec * 1e9); v.frequency = XR_FREQUENCY_UNSPECIFIED; XrHapticActionInfo i{XR_TYPE_HAPTIC_ACTION_INFO}; i.action = aBuzz; i.subactionPath = hand[b.side]; xrApplyHapticFeedback(ses, &i, (XrHapticBaseHeader*)&v); } g.buzz.clear(); }
  void frame() {
    XrFrameState fs{XR_TYPE_FRAME_STATE}; if (!ok(xrWaitFrame(ses, nullptr, &fs), "wait")) { quit = true; return; } xrBeginFrame(ses, nullptr); if (fs.predictedDisplayPeriod > 0) period = fs.predictedDisplayPeriod * 1e-9f; float dt = lastT ? (fs.predictedDisplayTime - lastT) * 1e-9f : period; lastT = fs.predictedDisplayTime; dt = clamp(dt, .001f, .1f); fps += (1 / dt - fps) * .04; XrCompositionLayerProjection L{XR_TYPE_COMPOSITION_LAYER_PROJECTION}; XrCompositionLayerProjectionView pv[2] = {{XR_TYPE_COMPOSITION_LAYER_PROJECTION_VIEW}, {XR_TYPE_COMPOSITION_LAYER_PROJECTION_VIEW}}; const XrCompositionLayerBaseHeader* ls[1] = {(XrCompositionLayerBaseHeader*)&L}; int nl = 0;
    XrView vw[2] = {{XR_TYPE_VIEW}, {XR_TYPE_VIEW}}; XrViewState vs{XR_TYPE_VIEW_STATE}; XrViewLocateInfo li{XR_TYPE_VIEW_LOCATE_INFO}; li.viewConfigurationType = XR_VIEW_CONFIGURATION_TYPE_PRIMARY_STEREO; li.displayTime = fs.predictedDisplayTime; li.space = space; uint32_t nv = 0; bool seen = XR_SUCCEEDED(xrLocateViews(ses, &li, &vs, 2, &nv, vw)) && nv == 2 && (vs.viewStateFlags & XR_VIEW_STATE_ORIENTATION_VALID_BIT);
    if (seen) { bool was = ready; if (!ready) { auto t0 = std::chrono::steady_clock::now(); while (!(ready = g.warm()) && std::chrono::steady_clock::now() - t0 < std::chrono::milliseconds(9)) {} char m[40]; snprintf(m, 40, "Getting ready  %d%%", (int)(100.f * g.w.compiled / g.w.progs.size())); g.msg = ready ? "" : m; if (ready) g.calibrate(); }
      g.in.p = (v3(vw[0].pose.position) + v3(vw[1].pose.position)) * .5f; g.in.q = q4(vw[0].pose.orientation).unit(); g.in.fps = (float)fps; if (ask && gpuPath && frames % 12 == 0) { MCount c{(XrStructureType)1000232002, nullptr, 0, 0, 0, 0}; if (XR_SUCCEEDED(ask(ses, gpuPath, &c)) && (c.flags & 4)) g.in.gpu = c.f; } if (was) { input(fs.predictedDisplayTime); g.step(dt); buzz(); page(); } else { g.rigP = {}; g.q = {}; } }
    if (seen && fs.shouldRender) {
      int w = W, h = H; Eyes E; for (int e = 0; e < 2; e++) { auto& f = vw[e].fov; V3 p = v3(vw[e].pose.position); Q4 q = q4(vw[e].pose.orientation).unit(); E.proj[e] = M4::proj(std::tan(f.angleLeft), std::tan(f.angleRight), std::tan(f.angleDown), std::tan(f.angleUp), .06f, 9000); E.view[e] = g.eyeView(p, q); V3 a = g.eyeAt(p); E.cam[e][0] = a.x; E.cam[e][1] = a.y; E.cam[e][2] = a.z; E.cam[e][3] = 1; pv[e].pose = vw[e].pose; pv[e].fov = vw[e].fov; pv[e].subImage.swapchain = sc[mv ? 0 : e]; pv[e].subImage.imageRect = {{0, 0}, {w, h}}; pv[e].subImage.imageArrayIndex = mv ? e : 0; }
      g.w.frame(E); for (int i = 0; i < nsc; i++) { uint32_t k = 0; xrAcquireSwapchainImage(sc[i], nullptr, &k); XrSwapchainImageWaitInfo wi{XR_TYPE_SWAPCHAIN_IMAGE_WAIT_INFO}; wi.timeout = XR_INFINITE_DURATION; xrWaitSwapchainImage(sc[i], &wi); glBindFramebuffer(GL_FRAMEBUFFER, fbo[i][k]); glViewport(0, 0, w, h); glDisable(GL_SCISSOR_TEST); g.w.forget(); glDepthMask(GL_TRUE); V3 c = mix(g.w.g.uHor, V3{.02f, .05f, .06f}, ready ? 0 : 1); glClearColor(c.x, c.y, c.z, 1); glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT); if (ready) g.w.draw(mv ? -1 : i, g.head()); g.drawHud(mv ? -1 : i);
        if (!shot.empty() && frames == maxFrames - 2) grab(i, k, w, h); GLenum inv = GL_DEPTH_ATTACHMENT; glInvalidateFramebuffer(GL_FRAMEBUFFER, 1, &inv); xrReleaseSwapchainImage(sc[i], nullptr); } glFlush(); L.space = space; L.viewCount = 2; L.views = pv; nl = 1; }
    XrFrameEndInfo en{XR_TYPE_FRAME_END_INFO}; en.displayTime = fs.predictedDisplayTime; en.environmentBlendMode = XR_ENVIRONMENT_BLEND_MODE_OPAQUE; en.layerCount = nl; en.layers = ls; ok(xrEndFrame(ses, &en), "end"); frames++; }
  void grab(int i, int k, int w, int h) { for (int e = 0; e < (mv ? 2 : 1); e++) { GLuint f; glGenFramebuffers(1, &f); glBindFramebuffer(GL_READ_FRAMEBUFFER, f); if (mv) glFramebufferTextureLayer(GL_READ_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, img[i][k].image, 0, e); else glFramebufferTexture2D(GL_READ_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, img[i][k].image, 0); std::vector<uint8_t> v(w * h * 4); glReadPixels(0, 0, w, h, GL_RGBA, GL_UNSIGNED_BYTE, v.data()); char n[200]; snprintf(n, 200, "%s%d.ppm", shot.c_str(), mv ? e : i); if (FILE* o = fopen(n, "wb")) { fprintf(o, "P6 %d %d 255\n", w, h); for (int y = h - 1; y >= 0; y--) for (int x = 0; x < w; x++) fwrite(&v[(y * w + x) * 4], 1, 3, o); fclose(o); } glDeleteFramebuffers(1, &f); } }
#ifdef __ANDROID__
  void audio() { AAudioStreamBuilder* b; if (AAudio_createStreamBuilder(&b) != AAUDIO_OK) return; AAudioStreamBuilder_setFormat(b, AAUDIO_FORMAT_PCM_FLOAT); AAudioStreamBuilder_setChannelCount(b, 2); AAudioStreamBuilder_setPerformanceMode(b, AAUDIO_PERFORMANCE_MODE_LOW_LATENCY); AAudioStreamBuilder_setUsage(b, AAUDIO_USAGE_GAME); AAudioStreamBuilder_setDataCallback(b, [](AAudioStream* s, void* u, void* d, int32_t n) -> aaudio_data_callback_result_t { ((Sound*)u)->mix((float*)d, n, AAudioStream_getSampleRate(s)); return AAUDIO_CALLBACK_RESULT_CONTINUE; }, &g.snd); if (AAudioStreamBuilder_openStream(b, &au) == AAUDIO_OK) AAudioStream_requestStart(au); AAudioStreamBuilder_delete(b); }
#endif
  bool start() { if (!gl()) { LOG("no OpenGL ES"); return false; } LOG("%s, %s", glGetString(GL_RENDERER), glGetString(GL_VERSION)); return instance() && session(); }
};
#ifdef __ANDROID__
extern "C" __attribute__((visibility("default"))) void android_main(android_app* a) {
  JNIEnv* env; a->activity->vm->AttachCurrentThread(&env, nullptr); static App A; A.app = a; A.env = env; a->userData = &A; gAssets = a->activity->assetManager; if (a->activity->internalDataPath) { gCache = a->activity->internalDataPath; mkdir(gCache.c_str(), 0700); }
  a->onAppCmd = [](android_app* q, int32_t c) { App* A = (App*)q->userData; if (c == APP_CMD_RESUME) { A->resumed = true; if (A->au) AAudioStream_requestStart(A->au); } if (c == APP_CMD_PAUSE) { A->resumed = false; if (A->au) AAudioStream_requestPause(A->au); } };
  bool up = false, dead = false; while (!a->destroyRequested) { int ev; android_poll_source* s; while (ALooper_pollOnce(A.running || (!up && !dead && A.resumed) ? 0 : 100, nullptr, &ev, (void**)&s) >= 0) { if (s) s->process(a, s); if (a->destroyRequested) break; } if (dead || a->destroyRequested) continue; if (!up) { if (!A.resumed) continue; up = A.start() && A.g.load(); if (!up) { LOG("could not start"); dead = true; ANativeActivity_finish(a->activity); continue; } A.audio(); } A.events(); if (A.quit) { ANativeActivity_finish(a->activity); A.quit = false; dead = true; continue; } if (A.running) A.frame(); }
  if (A.au) AAudioStream_close(A.au); if (A.ses) xrDestroySession(A.ses); if (inst) xrDestroyInstance(inst); a->activity->vm->DetachCurrentThread(); _exit(0);
}
#else
int main(int c, char** v) { static App A; gDir = v[1]; if (getenv("CACHE")) gCache = getenv("CACHE"); A.maxFrames = c > 2 ? atoi(v[2]) : 60; A.shot = c > 3 ? v[3] : ""; if (!A.start() || !A.g.load()) return 1; for (int i = 0; i < 4000 && !A.quit; i++) { A.events(); if (A.running) { A.frame(); if (A.ready && A.frames >= A.maxFrames) { printf("done: %d frames, state %d, at %.1f %.1f %.1f, GL %x\n", A.frames, A.st, A.g.p.pos.x, A.g.p.pos.y, A.g.p.pos.z, glGetError()); return 0; } if (!A.ready && A.frames >= A.maxFrames - 3) A.maxFrames++; } } return 2; }
#endif
