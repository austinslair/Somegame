#!/usr/bin/env python3
"""Solid metal: plate-* (a boot on it), irontap-* (a glove on it), ironslam-* (all of you against it), iron-* (a boot or a hand on the bars of a ladder or a fire escape); and webpane-*, a web that hits a window. usage: metal.py <package/public/sounds of the npm package game-sound-effects> <folder to write to>

All from real recordings by Kenney ("Impact Sounds", CC0 1.0). Thick metal does not jingle: it is one hit, low and short, with a hard knock in the middle and hardly anything above 2 kHz. So only takes that are a single hit are used here (impactMetal_heavy, and 1, 2 and 4 of impactMetal_medium), and none of the light metal, chains or clangs, which sound like a fence."""
import subprocess, sys, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, resample
src, out = sys.argv[1:3]; R = 48000; rng = np.random.default_rng(5)
def rec(n, rate=1.):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'quiet', '-i', f'{src}/impact-sounds/{n}.mp3', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True).stdout, 'f4').astype(float)
    i = np.argmax(np.abs(x) > .04 * np.abs(x).max()); x = x[max(0, i - 24):]; return resample(x, int(len(x) / rate))
def cut(x, lo=None, hi=None, o=2):
    if lo: x = sosfilt(butter(o, lo, 'high', fs=R, output='sos'), x)
    if hi: x = sosfilt(butter(o, hi, 'low', fs=R, output='sos'), x)
    return x
def add(y, x, at, g): k = int(at * R); m = min(len(x), len(y) - k); y[k:k + m] += x[:m] / np.abs(x[:m]).max() * g
def dying(x, ms): return x * np.exp(-np.maximum(0, np.arange(len(x)) / R * 1000 - 4) / ms)
def pane(n, ms, loss=.035):
    t = np.arange(n) / R; y = np.zeros(n); a, b = rng.uniform(.95, 1.1), rng.uniform(.85, 1.); px, py = rng.uniform(.25, .75, 2)
    for i in range(1, 22):
        for j in range(1, 22):
            f = 12.23 * ((i / a) ** 2 + (j / b) ** 2) * rng.uniform(.985, 1.015)
            if 38 < f < 6000: y += np.sin(np.pi * i * px) * np.sin(np.pi * j * py) * np.exp(-(f * ms / 1000) ** 2) / (1 + (f / 900) ** .7) * np.exp(-t * (np.pi * f * loss + 22 + f * .012)) * np.sin(2 * np.pi * f * t + rng.uniform(0, .4))
    return y
def save(name, y, peak, hi=3400, body=.9):      # body: the headset's little speakers hardly play what is under 200 Hz, so what is just above it is raised
    y = cut(y, 60, hi); y = .45 * y + body * cut(y, 230, None); m = len(y) // 4; y[-m:] *= np.linspace(1, 0, m) ** 2; y = np.tanh(y / np.abs(y).max() * 1.2); wavfile.write(f'{out}/{name}.wav', R, (y / np.abs(y).max() * peak * 32767).astype(np.int16))
one = (1, 2, 4)
for i in range(6):      # a boot
    y = np.zeros(int(.26 * R)); add(y, cut(rec(f'impactMetal_heavy_00{i % 5}', rng.uniform(.72, .86)), 90), 0, 1); add(y, dying(rec(f'impactMetal_medium_00{one[i % 3]}', rng.uniform(.50, .66)), 34), 0, .75); add(y, cut(rec(f'impactSoft_medium_00{i % 5}', 1.1), 150, 1800), 0, .35); save(f'plate-{i+1}', y, .80)
for i in range(5):      # a glove: softer, and without the knock of a heel
    y = np.zeros(int(.22 * R)); add(y, cut(rec(f'impactMetal_heavy_00{i}', rng.uniform(.9, 1.05)), 110), 0, .8); add(y, dying(rec(f'impactMetal_medium_00{one[i % 3]}', rng.uniform(.56, .70)), 24), 0, .50); add(y, cut(rec(f'impactSoft_medium_00{i}', 1.2), 120, 1500), 0, .75); save(f'irontap-{i+1}', y, .66, 2400)
for i in range(4):      # all of you: one deep blow
    y = np.zeros(int(.5 * R)); add(y, cut(rec(f'impactMetal_heavy_00{i}', rng.uniform(.46, .54)), 70), 0, 1); add(y, cut(rec(f'impactPunch_heavy_00{i}', rng.uniform(.9, 1.05)), 60, 900), 0, .7); add(y, dying(rec(f'impactMetal_medium_00{one[i % 3]}', rng.uniform(.36, .46)), 80), 0, .85); save(f'ironslam-{i+1}', y, .92, 2800)
for i in range(5):      # a bar as thick as a thumb, bolted at both ends: a tunk with a little tone to it
    y = np.zeros(int(.28 * R)); add(y, dying(rec(f'impactMetal_medium_00{one[i % 3]}', rng.uniform(.70, .84)), 38), 0, .8); add(y, cut(rec(f'impactMetal_heavy_00{i}', rng.uniform(.8, .95)), 90), 0, .9); add(y, cut(rec(f'impactSoft_medium_00{i}', 1.1), 150, 2000), 0, .4); save(f'iron-{i+1}', y, .72, 3400)
