#include <android_native_app_glue.h>
#include <android/log.h>
#include <jni.h>
#define XR_USE_PLATFORM_ANDROID
#include <openxr/openxr.h>
#include <openxr/openxr_platform.h>
extern "C" __attribute__((visibility("default"))) void android_main(android_app* a) {
  PFN_xrInitializeLoaderKHR init = nullptr; xrGetInstanceProcAddr(XR_NULL_HANDLE, "xrInitializeLoaderKHR", (PFN_xrVoidFunction*)&init);
  __android_log_print(ANDROID_LOG_INFO, "longline", "loader %p app %p", (void*)init, (void*)a);
}
