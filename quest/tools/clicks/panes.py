#!/usr/bin/env python3
"""A window pane in its frame, struck by a boot, a palm, or a whole body: pane-*, panetap-*, paneslam-*; and iron-*, a boot on the bars of a fire escape. usage: panes.py <folder of recordings> <folder to write to>

The strike comes from real recordings of glass and metal by Kenney ("Impact Sounds", CC0 1.0). What rings after it is worked out: a sheet of 5 mm glass, held along its edges by old putty and wood, has its own few hundred tones, all of them dying fast, the high ones first. Then the sash knocks in its frame."""
import sys, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, resample
src, out = sys.argv[1:3]; R = 48000; rng = np.random.default_rng(77)
def rec(n, rate=1.): r, x = wavfile.read(f'{src}/{n}.wav'); x = x / 32768.; return resample(x, int(len(x) / rate)) if rate != 1 else x
def cut(x, lo=None, hi=None, o=2):
    if lo: x = sosfilt(butter(o, lo, 'high', fs=R, output='sos'), x)
    if hi: x = sosfilt(butter(o, hi, 'low', fs=R, output='sos'), x)
    return x
def pane(a, b, h, ms, soft, n, loss=.035):      # the tones of an a by b metre sheet, set going by a push that lasts ms
    t = np.arange(n) / R; y = np.zeros(n); px, py = rng.uniform(.25, .75, 2)
    for i in range(1, 26):
        for j in range(1, 26):
            f = .453 * 5400 * h * ((i / a) ** 2 + (j / b) ** 2) * rng.uniform(.985, 1.015)
            if f < 38 or f > 7000: continue
            push = np.exp(-(f * ms / 1000 * soft) ** 2); g = np.sin(np.pi * i * px) * np.sin(np.pi * j * py) * np.sin(np.pi * i * .37) * push / (1 + (f / 900) ** .7); d = np.pi * f * loss + 22 + f * .012; y += g * np.exp(-t * d) * np.sin(2 * np.pi * f * t + rng.uniform(0, .4))
    return y / np.abs(y).max()
def add(y, x, at, g): k = int(at * R); m = min(len(x), len(y) - k); y[k:k + m] += x[:m] * g
def rattle(y, at, n, g):      # the sash against its stops: small dry knocks, closer and closer
    t = at
    for _ in range(n): x = cut(rec(f'heavy{rng.integers(5)}', rng.uniform(1.5, 2.3)), 500, 6500)[:int(.03 * R)]; x = x / np.abs(x).max() * np.exp(-np.arange(len(x)) / (.006 * R)); add(y, x, t, g * rng.uniform(.4, 1)); t += rng.uniform(.012, .030); g *= .72
def save(name, y, peak):
    y = cut(y, 45, 13000); y = y + 1.6 * cut(y, 420, None) + 1.2 * cut(y, 1300, None); k = min(len(y), 48); y[-2400:] *= np.linspace(1, 0, 2400) ** 2; y = np.tanh(y / np.abs(y).max() * 1.15); y = y / np.abs(y).max() * peak; wavfile.write(f'{out}/{name}.wav', R, (y * 32767).astype(np.int16)); X = np.abs(np.fft.rfft(y)) ** 2; F = np.fft.rfftfreq(len(y), 1 / R); e = np.cumsum(y * y); print(f'{name:12s} {len(y)/R:.2f}s, half its power under {F[np.searchsorted(np.cumsum(X), X.sum()/2)]:.0f} Hz, over 2 kHz {X[F>2000].sum()/X.sum():.3f}, 90% in {np.searchsorted(e, e[-1]*.9)/R*1000:.0f} ms')
for i in range(6):      # heel, then the ball of the foot
    y = np.zeros(int(.42 * R)); a, b = rng.uniform(.95, 1.1), rng.uniform(.85, 1.0); add(y, pane(a, b, .005, .95, 1.0, len(y)), 0, 1); gl = cut(rec(f'medium{i % 5}', rng.uniform(.60, .74)), 120, 5200); add(y, gl / np.abs(gl).max(), 0, .42); hi = rec(f'light{i % 5}', rng.uniform(.8, .95)); add(y, hi / np.abs(hi).max(), 0, .34); sole = cut(rec(f'footstep_concrete{i % 5}', 1.0), 250, 7000); add(y, sole / np.abs(sole).max(), 0, .30); t = rng.uniform(.055, .075); add(y, pane(a, b, .005, 1.3, 1.0, len(y)), t, .42); rattle(y, .018, 4, .16); save(f'pane-{i+1}', y, .80)
for i in range(5):      # a gloved palm, laid on
    y = np.zeros(int(.34 * R)); add(y, pane(rng.uniform(.95, 1.1), rng.uniform(.85, 1.), .005, 1.5, .9, len(y)), 0, 1); gl = cut(rec(f'medium{i}', rng.uniform(.66, .8)), 200, 3800); add(y, gl / np.abs(gl).max(), 0, .22); hi = rec(f'light{i}', rng.uniform(.62, .75)); add(y, hi / np.abs(hi).max(), 0, .22); s = cut(rec(f'impactSoft_medium{i}', 1.2), 150, 3000); add(y, s / np.abs(s).max(), 0, .30); rattle(y, .022, 2, .07); save(f'panetap-{i+1}', y, .62)
for i in range(4):      # all of you
    y = np.zeros(int(.75 * R)); a, b = rng.uniform(1., 1.15), rng.uniform(.9, 1.05); add(y, pane(a, b, .005, 1.0, 1., len(y), .022), 0, 1); add(y, pane(a * .97, b, .005, 1.4, 1., len(y), .03), .034, .7); gl = cut(rec(f'heavy{i}', .7), 50, 4200); add(y, gl / np.abs(gl).max(), 0, .5); g2 = cut(rec(f'medium{i}', .55), 150, 6000); add(y, g2 / np.abs(g2).max(), .004, .5); hi = rec(f'light{i}', .7); add(y, hi / np.abs(hi).max(), .002, .4); rattle(y, .02, 9, .34); save(f'paneslam-{i+1}', y, .92)
for i in range(5):      # boot on iron bars: the clank, and the whole flight humming under it
    y = np.zeros(int(.5 * R)); m = cut(rec(f'impactMetal_light{i}', .72), 180, 7000); add(y, m / np.abs(m).max(), 0, .8); p = cut(rec(f'impactPlate_light{i}', .6), 90, 3500); add(y, p / np.abs(p).max(), .002, .7); s = cut(rec(f'footstep_concrete{i}', .9), 200, 5000); add(y, s / np.abs(s).max(), 0, .35); t = np.arange(len(y)) / R
    for f in (92, 151, 243, 388, 611): y += .10 * np.exp(-t * (9 + f * .02)) * np.sin(2 * np.pi * f * rng.uniform(.97, 1.03) * t)
    save(f'iron-{i+1}', y, .72)
# a glove dragged over glass, going round for ever: skin of noise, and the shudder of rubber that sticks and slips
n = int(1.6 * R); f = int(.2 * R); m = n + f; t = np.arange(m) / R; w = rng.normal(0, 1, m); hiss = cut(w, 900, 5200); sl = np.tile(cut(rec('foley-glass-slide', .55), 300, 4500), 9); k = rng.integers(0, 9000); sl = sl[k:k + m]; env = cut(np.abs(rng.normal(0, 1, m)), None, 7); env = env / env.mean(); wob = np.cumsum(2 * np.pi * (410 + 60 * cut(rng.normal(0, 1, m), None, 5) * 40) / R); q = sum(np.sin(wob * h) / h for h in (1, 2, 3, 5)); q *= np.clip(env - 1.15, 0, 1) * .9; y = hiss / np.abs(hiss).std() * .10 * env + sl / np.abs(sl).max() * .28 + q * .10; z = y[:n].copy(); g = np.linspace(0, 1, f); z[:f] = y[:f] * np.sqrt(g) + y[n:n + f] * np.sqrt(1 - g); z = resample(z, n // 2); z = z / np.abs(z).max() * .8; wavfile.write(f'{out}/loop-glassrub.wav', R // 2, (z * 32767).astype(np.int16)); print('loop', len(z) / 24000)
