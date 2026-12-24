// What the settings hold and how they are laid out (settings.cpp)
#pragma once
struct Item { enum K { TAB, SWITCH, SLIDE, PICK, PUSH, SWATCH, TELL, SHUT } k; int id; float x0, y0, x1, y1; std::string name, val; float f = 0; bool on = false; };
