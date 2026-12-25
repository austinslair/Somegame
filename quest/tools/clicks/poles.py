# The flagpoles' sounds. usage: python3 poles.py <folder with Kenney's "Impact Sounds">
# The strike is real metal; the ring after it is a tube 4 m long, 5 cm wide and 3 mm thick, bolted at one end: each way it can bend rings at its own pitch, high ones die first
import subprocess, sys, wave, os, numpy as np
R = 48000; rng = np.random.default_rng(7); D = sys.argv[1]
def rec(n, rate=1.0):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'quiet', '-i', f'{D}/{n}.mp3', '-ac', '1', '-ar', str(int(R / rate)), '-f', 'f32le', '-'], capture_output=True).stdout, 'f4').astype(float)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / R); x = np.fft.irfft(X * (f / 90) ** 2 / (1 + (f / 90) ** 2), len(x)); i = np.argmax(np.abs(x) > .05 * np.abs(x).max()); return x[max(0, i - 24):] / np.abs(x).max()
def lay(o, x, at, g): i = int(at * R); n = min(len(x), len(o) - i); o[i:i + n] += x[:n] * g
def tube(L, hard, where, damp, bend):
    t = np.arange(int(L * R)) / R; o = np.zeros_like(t)
    for n in range(4, 40):                                                     # bending: pitches go up with the square of (2n-1)
        f = 2.36 * (2 * n - 1) ** 2 * bend * (1 + rng.normal(0, .006)) / (1 + (n / 60) ** 2)
        if f > 11000: break
        a = abs(np.sin((n - .5) * np.pi * where)) * np.exp(-f / hard) * (f / 400) ** .25; T = damp * (.75 / (1 + (f / 1500) ** .9) + .03)
        for d in (1, 1 + rng.uniform(.0015, .005)): o += a * .5 * np.exp(-t / T) * np.sin(2 * np.pi * f * d * t + rng.uniform(0, .5))      # not perfectly round: every pitch is two, close together
    for f, g in ((1390, .35), (3920, .28), (7480, .15)): o += g * np.exp(-f / hard) * np.exp(-t / (.13 * damp)) * np.sin(2 * np.pi * f * (1 + rng.normal(0, .01)) * t)      # the wall of the tube itself
    return o * np.minimum(1, t / .0006)
def out(name, x, peak):
    n = len(x); x = x * np.minimum(1, (n - np.arange(n)) / (R * .12)); x = np.tanh(x / np.abs(x).max() * 1.25); x = x / np.abs(x).max() * peak; w = wave.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), name + '.wav'), 'wb'); w.setparams((1, 2, R, 0, 'NONE', '')); w.writeframes((x * 32767).astype('<i2').tobytes()); w.close()
def rings(o, k, g):                                                            # the flag's steel rings jump and settle
    t = .02
    for _ in range(k):
        t += rng.uniform(.018, .075); s = np.arange(int(.09 * R)) / R; f = rng.uniform(4200, 7600); lay(o, np.exp(-s / .014) * (np.sin(2 * np.pi * f * s) + .6 * np.sin(2 * np.pi * f * 1.53 * s)), t, g * rng.uniform(.3, 1) * np.exp(-t * 3))
for i in range(5):                                                             # hit by something hard
    o = np.zeros(int(1.5 * R)); lay(o, tube(1.5, 2600 + 500 * i, .42 + .11 * i, 1, 1 + .03 * (i - 2)), 0, .34); lay(o, rec(f'impactMetal_medium_00{i}', .93), 0, .85); lay(o, rec(f'impactMetal_light_00{i}', .72), .0008, .42); lay(o, rec(f'impactPlate_medium_00{i}'), 0, .30); rings(o, 5, .055); out(f'pole-{i + 1}', o, .85)
for i in range(4):                                                             # caught by a glove, or a boot: a dull thump, and the hand soaks up most of the ring
    o = np.zeros(int(.7 * R)); lay(o, tube(.7, 620, .5 + .1 * i, .36, 1 + .04 * (i - 1)), 0, .40); lay(o, rec(f'impactPlate_light_00{i}', .85), 0, .40); lay(o, rec(f'impactMetal_medium_00{i}', .7), 0, .22); rings(o, 4, .05); out(f'polesoft-{i + 1}', o, .7)
