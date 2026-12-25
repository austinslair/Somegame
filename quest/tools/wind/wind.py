#!/usr/bin/env python3
"""Makes the sounds of the wind out of noise: tools/clicks/loop-breeze.wav (air in a street), loop-leaves.wav (a tree in it), paper-1..4.wav (a sheet that flaps). usage: wind.py <tools/clicks>. needs numpy and scipy"""
import sys, wave
import numpy as np
from scipy import signal as sg
rng = np.random.default_rng(8); D = sys.argv[1]
def save(n, x, r, peak): x = x / np.abs(x).max() * peak; w = wave.open(f'{D}/{n}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(r); w.writeframes((x * 32767).astype('<i2').tobytes()); w.close()
def loop(x, f): n = len(x) - f; k = np.linspace(0, 1, f); y = x[:n].copy(); y[:f] = y[:f] * np.sqrt(k) + x[n:] * np.sqrt(1 - k); return y
def slow(n, r, hz, lo, hi): m = int(n / r * hz) + 4; p = rng.random(m); y = np.interp(np.arange(n) / r * hz, np.arange(m), p); y = sg.sosfiltfilt(sg.butter(1, min(hz, r / 4), 'low', fs=r, output='sos'), y); return lo + (hi - lo) * np.clip((y - .2) / .6, 0, 1)
R = 24000; f = R; n = R * 10 + f; w = rng.standard_normal(n); band = lambda x, a, b, r, o=2: sg.sosfilt(sg.butter(o, [a, b], 'band', fs=r, output='sos'), x)
# air: a broad low rush, and three soft bands that come and go where it squeezes past corners
x = band(w, 70, 420, R) * slow(n, R, .5, .55, 1) * 1.6
for a, b, g in ((260, 420, .9), (480, 760, .6), (900, 1500, .30)): x += band(rng.standard_normal(n), a, b, R) * slow(n, R, .7, .0, 1) ** 1.6 * g
x += band(rng.standard_normal(n), 1500, 5000, R, 1) * slow(n, R, .9, .02, .10); save('loop-breeze', loop(x, f), R, .75)
# leaves: thousands of small dry touches, thicker and thinner by turns
n = R * 7 + f; x = np.zeros(n); d = slow(n, R, .8, .15, 1); t = 0
while t < n - 2000:
    t += int(rng.exponential(R / (2600 * d[min(t, n - 1)] ** 1.5 + 200))) + 1; L = int(R * rng.uniform(.002, .014))
    if t + L >= n: break
    e = np.exp(-np.arange(L) / (L * .22)); g = rng.standard_normal(L); c = rng.uniform(0, .75); g[1:] = g[1:] - c * g[:-1]; x[t:t + L] += g * e * rng.lognormal(-1.2, .7)
x = sg.sosfilt(sg.butter(2, [900, 9000], 'band', fs=R, output='sos'), x); save('loop-leaves', loop(x, f), R, .7)
# paper: it snaps from one bend to the next, stiff and thin
R = 48000
for k in range(4):
    n = int(R * rng.uniform(.38, .6)); x = np.zeros(n); t = 0; flap = rng.uniform(13, 20)
    while t < n - 3000:
        s = max(0, np.sin(t / R * flap * 2 * np.pi + k)) ** 2; t += int(rng.exponential(R / (900 * s + 60))) + 1; L = int(R * rng.uniform(.001, .006))
        if t + L >= n: break
        g = rng.standard_normal(L) * np.exp(-np.arange(L) / (L * .25)); x[t:t + L] += g * rng.lognormal(-1, .9) * (.25 + s)
    b = sum(np.convolve(x, np.sin(2 * np.pi * fr * np.arange(480) / R) * np.exp(-np.arange(480) / 90), 'same') * g for fr, g in ((520, .10), (1150, .12), (2300, .10))); x = sg.sosfilt(sg.butter(2, [350, 11000], 'band', fs=R, output='sos'), x * .8 + b); x *= np.minimum(1, np.arange(n) / (R * .02)) * np.minimum(1, (n - np.arange(n)) / (R * .18)); save(f'paper-{k + 1}', x, R, .7)
