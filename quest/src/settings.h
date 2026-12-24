// What the settings hold and how they are laid out (settings.cpp)
#pragma once
struct P2; const std::vector<P2>& visor();      // the edge of the display in your mask, in degrees, all the way round (hud.cpp)
struct Item { enum K { TAB, SWITCH, SLIDE, PICK, PUSH, SWATCH, TELL, SHUT } k; int id; float x0, y0, x1, y1; std::string name, val; float f = 0; bool on = false; };
