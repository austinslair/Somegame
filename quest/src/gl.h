#pragma once
#include <EGL/egl.h>
#include <GLES3/gl32.h>
#ifdef __ANDROID__
#include <android/log.h>
#define LOG(...) __android_log_print(ANDROID_LOG_INFO, "longline", __VA_ARGS__)
#else
#include <cstdio>
#define LOG(...) (std::printf(__VA_ARGS__), std::printf("\n"))
#endif
#ifndef GL_TEXTURE_MAX_ANISOTROPY_EXT
#define GL_TEXTURE_MAX_ANISOTROPY_EXT 0x84FE
#endif
