#!/usr/bin/env python3
"""More metal and more glass, for the real buildings: plate-* (boots on cast iron and aluminium walls), irontap-* (a glove on metal), ironslam-* (all of you against it), ironrattle-* (rails and steps shaken), ironcreak-* (metal taking your weight), loop-ironrub (a glove dragged along metal), webiron-* and webpane-* (a web that hits metal or glass), panebuzz-* (a pane shivering in its frame as you rush past), panecreak-* (a pane you lean on), panesqueak-* (a glove that stops on glass). usage: metal.py <package/public/sounds of the npm package game-sound-effects> <folder to write to> <foley-glass-slide of the npm package @fastmotion/sfx, as .wav>

All from real recordings, CC0 1.0: Kenney's "Impact Sounds" and "RPG Audio", and chains and clangs from OpenGameArt. Only the hum of a hollow wall under them, and the tones of the pane, are worked out."""
import subprocess, sys, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, resample
src, out = sys.argv[1:3]; R = 48000; rng = np.random.default_rng(5)
def rec(n, rate=1.):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'quiet', '-i', f'{src}/{n}.mp3', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True).stdout, 'f4').astype(float)
    i = np.argmax(np.abs(x) > .04 * np.abs(x).max()); x = x[max(0, i - 24):]; x = x / np.abs(x).max(); return resample(x, int(len(x) / rate)) if rate != 1 else x
def cut(x, lo=None, hi=None, o=2):
    if lo: x = sosfilt(butter(o, lo, 'high', fs=R, output='sos'), x)
    if hi: x = sosfilt(butter(o, hi, 'low', fs=R, output='sos'), x)
    return x
def add(y, x, at, g): k = int(at * R); m = min(len(x), len(y) - k); y[k:k + m] += x[:m] / np.abs(x[:m]).max() * g
def fade(x, ms): n = len(x); return x * np.exp(-np.arange(n) / (ms / 1000 * R))
def hollow(n, base, loss, spread=1.):      # the low tones of a hollow iron wall, bolted down: short, and never quite in tune
    t = np.arange(n) / R; y = np.zeros(n)
    for k in (1, 1.58, 2.24, 2.92, 3.76, 5.1, 6.9): f = base * k * rng.uniform(.96, 1.04); y += np.exp(-t * (loss + f * .02)) * np.sin(2 * np.pi * f * t + rng.uniform(0, 1)) / k ** spread
    return y * np.minimum(1, t / .0012)
def pane(n, ms, loss=.035):
    t = np.arange(n) / R; y = np.zeros(n); a, b = rng.uniform(.95, 1.1), rng.uniform(.85, 1.); px, py = rng.uniform(.25, .75, 2)
    for i in range(1, 22):
        for j in range(1, 22):
            f = 12.23 * ((i / a) ** 2 + (j / b) ** 2) * rng.uniform(.985, 1.015)
            if 38 < f < 6000: y += np.sin(np.pi * i * px) * np.sin(np.pi * j * py) * np.exp(-(f * ms / 1000) ** 2) / (1 + (f / 900) ** .7) * np.exp(-t * (np.pi * f * loss + 22 + f * .012)) * np.sin(2 * np.pi * f * t + rng.uniform(0, .4))
    return y
def save(name, y, peak, lo=55, bright=1.):      # bright: as an ear a step away hears it, not a microphone laid on it
    y = cut(y, lo, 13500); y = y + bright * (1.5 * cut(y, 480) + 1.7 * cut(y, 1500) + 1.2 * cut(y, 3000)); m = min(2400, len(y) // 4); y[-m:] *= np.linspace(1, 0, m) ** 2; y = np.tanh(y / np.abs(y).max() * 1.12); y = y / np.abs(y).max() * peak; wavfile.write(f'{out}/{name}.wav', R, (y * 32767).astype(np.int16)); X = np.abs(np.fft.rfft(y)) ** 2; F = np.fft.rfftfreq(len(y), 1 / R); e = np.cumsum(y * y); q = np.sort(X)[::-1]; print(f'{name:13s} {len(y)/R:.2f}s, half its power under {F[np.searchsorted(np.cumsum(X), X.sum()/2)]:5.0f} Hz, over 2 kHz {X[F>2000].sum()/X.sum():.2f}, 90% in {np.searchsorted(e, e[-1]*.9)/R*1000:4.0f} ms, purest tone {q[:3].sum()/X.sum():.2f}')
I = 'impact-sounds/'; G = 'opengameart/'; P = 'rpg-audio/'
for i in range(6):      # heel and toe on a hollow iron wall
    y = np.zeros(int(.46 * R)); add(y, cut(rec(f'{I}impactPlate_medium_00{i % 5}', rng.uniform(.66, .82)), 70, 5200), 0, 1); add(y, cut(rec(f'{I}impactMetal_medium_00{(i + 2) % 5}', rng.uniform(.6, .75)), 200, 6500), .001, .34); add(y, hollow(len(y), rng.uniform(96, 124), 13), 0, .34); add(y, cut(rec(f'{I}footstep_concrete_00{i % 5}', 1.), 250, 7000), 0, .34); add(y, cut(rec(f'{I}impactPlate_light_00{i % 5}', rng.uniform(.8, .95)), 150, 6000), rng.uniform(.05, .075), .36); save(f'plate-{i+1}', y, .76)
for i in range(6):      # a glove laid on metal
    y = np.zeros(int(.34 * R)); add(y, cut(rec(f'{I}impactPlate_light_00{i % 5}', rng.uniform(.7, .9)), 90, 3600), 0, 1); add(y, cut(rec(f'{I}impactSoft_medium_00{i % 5}', 1.15), 120, 2600), 0, .55); add(y, fade(cut(rec(f'{I}impactMetal_light_00{(i + 1) % 5}', rng.uniform(.75, .95)), 300, 7000), 60), .001, .24); add(y, hollow(len(y), rng.uniform(140, 200), 22), 0, .18); save(f'irontap-{i+1}', y, .62)
for i in range(4):      # all of you against it: the boom, the clang, and everything loose jumping
    y = np.zeros(int(1.25 * R)); add(y, cut(rec(f'{I}impactPlate_heavy_00{i}', rng.uniform(.5, .62)), 45, 4600), 0, 1); add(y, cut(rec(f'{I}impactMetal_heavy_00{i}', rng.uniform(.58, .7)), 120, 6500), .001, .62); add(y, fade(cut(rec(f'{G}clang-{i % 3 + 1}', rng.uniform(.52, .64)), 140, 5200), 260), .002, .34); add(y, hollow(len(y), rng.uniform(62, 80), 7), 0, .42); add(y, fade(cut(rec(f'{G}chain-{i + 1}', .8), 500, 8000), 220), .05, .16); save(f'ironslam-{i+1}', y, .92, 40)
for i in range(4):      # rails, bolts and steps, shaken
    y = np.zeros(int(.7 * R)); add(y, fade(cut(rec(f'{G}chain-{i + 1}', rng.uniform(.42, .55)), 200, 4200), 260), 0, .45); t = .004
    for k in range(7): add(y, fade(cut(rec(f'{I}impactMetal_light_00{rng.integers(5)}', rng.uniform(.62, 1.05)), 260, 7500), 34), t, .8 * .74 ** k * rng.uniform(.6, 1)); t += rng.uniform(.028, .07)
    save(f'ironrattle-{i+1}', cut(y, None, 4200), .62, 160, .0)
for i in range(4):      # iron taking your weight
    x = cut(rec(f'{P}creak{i % 2 + 1}', (.52, .60, .72, .78)[i]), 160, 5000); n = len(x) + int(.15 * R); y = np.zeros(n); add(y, x, 0, .8); z = np.zeros(n)
    for f, q in ((311, 9), (538, 10), (873, 11), (1410, 12), (2230, 13)): f *= rng.uniform(.93, 1.07); w = sosfilt(butter(1, [f * (1 - .5 / q), f * (1 + .5 / q)], 'band', fs=R, output='sos'), np.r_[x, np.zeros(n - len(x))]); z += w / np.abs(w).max() * (400 / f) ** .4
    add(y, z, 0, 1); save(f'ironcreak-{i+1}', y, .55, 120, .5)
for i in range(3):      # a web slaps metal: wet and thin, then the wall answers
    y = np.zeros(int(.5 * R)); add(y, cut(rec(f'{I}impactSoft_medium_00{i}', 1.5), 300, 6000), 0, .8); add(y, cut(rec(f'{I}impactPlate_light_00{i}', rng.uniform(.95, 1.1)), 200, 6500), .002, .75); add(y, fade(cut(rec(f'{G}clang-{i + 1}', rng.uniform(.85, 1.)), 350, 6000), 110), .003, .26); save(f'webiron-{i+1}', y, .62)
for i in range(3):      # and glass
    y = np.zeros(int(.42 * R)); add(y, cut(rec(f'{I}impactSoft_medium_00{i + 1}', 1.5), 300, 6000), 0, .6); add(y, pane(len(y), 1.0), 0, 1); add(y, cut(rec(f'{I}impactGlass_light_00{i}', rng.uniform(.72, .85)), 200, 7000), .001, .34); save(f'webpane-{i+1}', y, .62)
for i in range(4):      # old putty: the sash shivers against its stops, quick, then slower and softer
    y = np.zeros(int(.8 * R)); t = 0; gap = rng.uniform(.016, .021); k = 0
    while t < .55: s = np.sin(np.pi * min(1, (t + .05) / .5)); add(y, fade(cut(rec(f'{I}impactGlass_medium_00{rng.integers(5)}', rng.uniform(.8, 1.2)), 260, 5200), 9), t, s * rng.uniform(.5, 1)); add(y, fade(cut(rec(f'{I}impactWood_light_00{rng.integers(5)}', rng.uniform(1.1, 1.5)), 200, 4000), 7), t + .003, s * rng.uniform(.2, .5)); t += gap * rng.uniform(.8, 1.25); gap *= 1.035
    save(f'panebuzz-{i+1}', y, .55, 140, .6)
for i in range(3):      # you lean on a window: the frame ticks and the glass gives
    x = cut(rec(f'{P}creak{i + 1}', rng.uniform(1.15, 1.4)), 350, 5200); y = np.zeros(len(x) + int(.3 * R)); add(y, x, 0, .5); t = 0
    for k in range(4): t += rng.uniform(.03, .13); add(y, fade(cut(rec(f'{I}impactGlass_light_00{rng.integers(5)}', rng.uniform(.55, .8)), 300, 5500), 26), t, rng.uniform(.4, 1))
    save(f'panecreak-{i+1}', y, .50, 150, .2)
q, sl = wavfile.read(sys.argv[3]); sl = sl.astype(float); sl = sl.mean(1) if sl.ndim > 1 else sl; sl = resample(sl, int(len(sl) * R / q)); sl /= np.abs(sl).max(); loud = np.convolve(sl ** 2, np.ones(2400) / 2400, 'same')
for i in range(4):      # a glove that catches on clean glass: a short piece of a real slide, where it is loudest, and the pane under it
    L = rng.uniform(.13, .22); w = loud.copy(); w[-int(.3 * R):] = 0; k = max(0, int(np.argmax(w * rng.uniform(.6, 1, len(w)))) - int(L * R * .5)); x = sl[k:k + int(L * R)]; x = resample(x, int(len(x) / rng.uniform(.72, .95))); x = cut(x, 350, 7000) * np.sin(np.pi * np.linspace(0, 1, len(x))) ** .5; y = np.zeros(len(x) + int(.12 * R)); add(y, x, 0, .8); add(y, pane(int(.1 * R), 1.4), len(x) / R * .9, .35); save(f'panesqueak-{i+1}', cut(y, None, 5200), .45, 200, 0)
# a glove dragged along painted iron, going round for ever: grit, a scrape of real metal, and the wall humming with it
n = int(1.8 * R); f = int(.25 * R); m = n + f; w = rng.normal(0, 1, m); env = cut(np.abs(rng.normal(0, 1, m)), None, 9); env /= env.mean(); y = cut(w, 500, 4200) / 1.0; y = y / y.std() * .16 * env; k = 0
while k < m: x = cut(rec(f'{P}drawKnife{rng.integers(1, 4)}', rng.uniform(.42, .6)), 240, 3800); x *= np.hanning(len(x)); x = x[:m - k]; y[k:k + len(x)] += x / max(np.abs(x).max(), .2) * .30; k += int(len(cut(x)) * .45) + 2400
h = np.zeros(m)
for q in (118, 187, 263, 402, 655): z = sosfilt(butter(1, [q * .97, q * 1.03], 'band', fs=R, output='sos'), w * env); h += z / z.std() / (1 + q / 300)
y += h * .035; z = y[:n].copy(); g = np.linspace(0, 1, f); z[:f] = y[:f] * np.sqrt(g) + y[n:] * np.sqrt(1 - g); z = resample(z, n // 2); z = z / np.abs(z).max() * .8; wavfile.write(f'{out}/loop-ironrub.wav', R // 2, (z * 32767).astype(np.int16)); print('loop-ironrub', len(z) / 24000)
