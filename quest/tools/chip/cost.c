// What each shader costs the headset's graphics chip: they go through the open compiler for that family of chips (Mesa's freedreno), which tells how many instructions, pictures looked up and registers each takes.
// usage: cost <folder with 0.vert 0.frag ..>     see README.md for how to run it without such a chip
#include <EGL/egl.h>
#include <EGL/eglext.h>
#include <GLES3/gl32.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
static int now; static void GL_APIENTRY say(GLenum a, GLenum b, GLuint c, GLenum d, GLsizei n, const GLchar* m, const void* u) { if (strstr(m, " inst")) printf("%d %s\n", now, m); }
static char* text(const char* n) { FILE* f = fopen(n, "r"); if (!f) return 0; fseek(f, 0, SEEK_END); long l = ftell(f); rewind(f); char* t = calloc(l + 1, 1); l = fread(t, 1, l, f); fclose(f); return t; }
int main(int c, char** v) {
  EGLDisplay d = eglGetPlatformDisplay(EGL_PLATFORM_SURFACELESS_MESA, EGL_DEFAULT_DISPLAY, 0); if (!eglInitialize(d, 0, 0)) { puts("no EGL"); return 1; } eglBindAPI(EGL_OPENGL_ES_API); EGLint A[] = {EGL_CONTEXT_MAJOR_VERSION, 3, EGL_CONTEXT_MINOR_VERSION, 2, EGL_CONTEXT_OPENGL_DEBUG, 1, EGL_NONE}; EGLContext x = eglCreateContext(d, 0, 0, A); if (!x || !eglMakeCurrent(d, 0, 0, x)) { puts("no context"); return 1; } fprintf(stderr, "%s\n", glGetString(GL_RENDERER)); glEnable(GL_DEBUG_OUTPUT); glEnable(GL_DEBUG_OUTPUT_SYNCHRONOUS); glDebugMessageCallback(say, 0); glDebugMessageControl(GL_DONT_CARE, GL_DONT_CARE, GL_DONT_CARE, 0, 0, GL_TRUE);
  for (now = 0; now < 400; now++) { GLuint p = glCreateProgram(); int k; for (k = 0; k < 2; k++) { char n[300]; snprintf(n, 300, "%s/%d.%s", v[1], now, k ? "frag" : "vert"); char* t = text(n); if (!t) break; GLuint s = glCreateShader(k ? GL_FRAGMENT_SHADER : GL_VERTEX_SHADER); glShaderSource(s, 1, (const char**)&t, 0); glCompileShader(s); GLint ok; glGetShaderiv(s, GL_COMPILE_STATUS, &ok); if (!ok) { char l[300]; glGetShaderInfoLog(s, 300, 0, l); printf("%d does not compile: %s\n", now, l); } glAttachShader(p, s); free(t); } if (k < 2) continue; fprintf(stderr, "SHDR %d\n", now); glLinkProgram(p); glUseProgram(p); }
  return 0;
}
