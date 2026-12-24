// Gannet as you see them: the sculpted body, mask and hands from model/gannet.bin (made by tools/sculpt.py) and the suit they wear.
#pragma once
#include "world.h"
struct Suit { static void put(World& w, std::vector<uint8_t>& geo); };   // takes the place of the web game's body and gloves, and adds "mask" (your head, never drawn for yourself) and "doll" (body, mask and two hands of the figure in the yard)
