#!/usr/bin/env python3
"""The real night sky: every star you can see without a telescope, for model/stars.bin. stars.py stars.6.json
The list comes with d3-celestial (npm, BSD licence, Olaf Frohn), which took it from the XHIP catalogue. Each star: which way (x, y, z in the sky's own directions), how bright, what colour; five 16 bit numbers."""
import json, math, os, struct, sys
out = []
for f in json.load(open(sys.argv[1]))['features']:
    a, d = (math.radians(v) for v in f['geometry']['coordinates']); m = float(f['properties']['mag'])
    try: c = float(f['properties']['bv'])
    except (TypeError, ValueError): c = .5
    if m > -5: out.append((m, struct.pack('<5h', *(round(32767 * v) for v in (math.cos(d) * math.cos(a), math.cos(d) * math.sin(a), math.sin(d))), round(m * 100), round(max(-.4, min(2, c)) * 100))))
out.sort(); open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'model', 'stars.bin'), 'wb').write(b''.join(b for _, b in out)); print(len(out), 'stars, brightest', out[0][0])
