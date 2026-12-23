// Where the exported world comes from: inside the APK on a headset, a folder everywhere else.
#pragma once
#include <string>
#include <vector>
#include <cstdint>
std::vector<uint8_t> readFile(const char* name);   // empty if it is not there
std::string cacheDir();                             // somewhere to keep compiled shaders, or ""
