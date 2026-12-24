// The picture of what runs on the phone: copied from Android's own texture into one with smaller copies of itself, so small text stays calm at arm's length
#pragma once
#include "world.h"
struct Page {
  static constexpr int W = 560, H = 1204; GLuint from = 0, to = 0, pr = 0, fb = 0; GLint uM = -1; GLenum kind = 0x8D65;      // GL_TEXTURE_EXTERNAL_OES
  bool make(bool outside = true) {
    if (!outside) kind = GL_TEXTURE_2D; glGenTextures(1, &from); glBindTexture(kind, from); for (GLenum p : {GL_TEXTURE_MIN_FILTER, GL_TEXTURE_MAG_FILTER}) glTexParameteri(kind, p, GL_LINEAR); for (GLenum p : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(kind, p, GL_CLAMP_TO_EDGE);
    glGenTextures(1, &to); glBindTexture(GL_TEXTURE_2D, to); glTexStorage2D(GL_TEXTURE_2D, 5, GL_RGBA8, W, H); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR); for (GLenum p : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D, p, GL_CLAMP_TO_EDGE); glTexParameterf(GL_TEXTURE_2D, 0x84FE, 4);      // sharper when seen from the side
    auto sh = [&](GLenum t, std::string s) { GLuint h = glCreateShader(t); const char* c = s.c_str(); glShaderSource(h, 1, &c, nullptr); glCompileShader(h); GLint ok = 0; glGetShaderiv(h, GL_COMPILE_STATUS, &ok); if (!ok) { char b[400] = ""; glGetShaderInfoLog(h, 400, nullptr, b); LOG("page: %s", b); } glAttachShader(pr, h); glDeleteShader(h); };
    pr = glCreateProgram(); sh(GL_VERTEX_SHADER, "#version 300 es\nuniform mat4 m;out vec2 u;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(p*2.-1.,0.,1.);u=(m*vec4(p,0.,1.)).xy;}");
    sh(GL_FRAGMENT_SHADER, std::string("#version 300 es\n") + (outside ? "#extension GL_OES_EGL_image_external_essl3:require\nprecision mediump float;uniform samplerExternalOES t;" : "precision mediump float;uniform sampler2D t;") + "in vec2 u;out vec4 c;void main(){c=vec4(texture(t,u).rgb,1.);}"); glLinkProgram(pr); GLint ok = 0; glGetProgramiv(pr, GL_LINK_STATUS, &ok); uM = glGetUniformLocation(pr, "m");
    glGenFramebuffers(1, &fb); glBindFramebuffer(GL_FRAMEBUFFER, fb); glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, to, 0); glClearColor(.06f, .06f, .06f, 1); glDisable(GL_SCISSOR_TEST); glClear(GL_COLOR_BUFFER_BIT); glBindFramebuffer(GL_FRAMEBUFFER, 0); return ok; }
  void draw(const float* m) {
    glBindFramebuffer(GL_FRAMEBUFFER, fb); glViewport(0, 0, W, H); glDisable(GL_SCISSOR_TEST); glDisable(GL_DEPTH_TEST); glDisable(GL_CULL_FACE); glDisable(GL_BLEND); glUseProgram(pr); glActiveTexture(GL_TEXTURE0); glBindTexture(kind, from); glUniformMatrix4fv(uM, 1, false, m); glBindVertexArray(0); glDrawArrays(GL_TRIANGLES, 0, 3); glBindTexture(GL_TEXTURE_2D, to); glGenerateMipmap(GL_TEXTURE_2D); glBindFramebuffer(GL_FRAMEBUFFER, 0); }
};
