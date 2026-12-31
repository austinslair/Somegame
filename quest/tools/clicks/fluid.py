# The sounds of the bench where web fluid is made, worked out from what makes them: air bubbles closing in a liquid ring like little bells, higher the smaller they are; a stirring bar rattling round on glass; a small pump. Writes loop-pour, loop-stir, loop-fill, loop-boil
import os, wave, numpy as np
R = 24000; rng = np.random.default_rng(11); HERE = os.path.dirname(os.path.abspath(__file__))
def out(name, x, peak):
    x = x / np.abs(x).max(); x = np.tanh(x * 1.3) / np.tanh(1.3) * peak; w = wave.open(os.path.join(HERE, f'loop-{name}.wav'), 'wb'); w.setparams((1, 2, R, 0, 'NONE', '')); w.writeframes((x * 32767).astype('<i2').tobytes()); w.close()
def bubbles(T, per, lo, hi, rise=.9):                                          # laid round a circle of T seconds, so the loop has no seam
    N = int(T * R); o = np.zeros(N)
    for _ in range(int(T * per)):
        r = np.exp(rng.uniform(np.log(lo), np.log(hi))); f = 3.26 / r; d = .13 * f + .0072 * f ** 1.5; n = int(min(.09, 6 / d) * R); t = np.arange(n) / R; x = np.exp(-d * t) * np.sin(2 * np.pi * f * (t + rise * rng.uniform(0, 1) * d * t * t * .1)) * np.minimum(1, t / .0004); a = rng.uniform(.1, 1) ** 2 * (r / hi) ** .75; np.add.at(o, (rng.integers(N) + np.arange(n)) % N, x * a)
    return o
def noise(T, lo, hi):
    N = int(T * R); X = np.fft.rfft(rng.normal(size=N)); f = np.fft.rfftfreq(N, 1 / R); return np.fft.irfft(X * (f / lo) ** 2 / (1 + (f / lo) ** 2) / (1 + (f / hi) ** 4) ** .5, N)
def cup(x, f0, q, g): N = len(x); f = np.fft.rfftfreq(N, 1 / R); return np.fft.irfft(np.fft.rfft(x) * (1 + g / (1 + ((f - f0) / (f0 / q)) ** 2)), N)      # the glass it falls into has a pitch of its own
T = 3.0; x = bubbles(T, 420, .0008, .0045) + .05 * noise(T, 900, 5000); out('pour', cup(x, 1150, 5, 1.6), .62)
T = 3.0; N = int(T * R); t = np.arange(N) / R; swing = .55 + .45 * np.sin(2 * np.pi * 2 * t)                        # stirred by hand: water that is dragged round, two turns a second, the steel now and then along the glass
o = np.zeros(N)
for k in range(7):
    n = int(.22 * R); u = np.arange(n) / R; x = sum(a * np.exp(-u / d) * np.sin(2 * np.pi * f * u) for f, a, d in ((2350, .5, .045), (4210, .3, .03), (6480, .15, .02))); np.add.at(o, (int((k + rng.uniform(.1, .9)) * N / 7) + np.arange(n)) % N, x * rng.uniform(.2, .6) * np.minimum(1, u / .001))
out('stir', noise(T, 240, 1500) * swing * .30 + .55 * bubbles(T, 55, .0016, .006) * swing + .10 * o, .5)
T = 2.0; N = int(T * R); t = np.arange(N) / R; beat = .5 + .5 * np.sin(2 * np.pi * 11 * t); out('fill', noise(T, 180, 900) * beat ** 2 * .10 + .20 * np.sin(2 * np.pi * 110 * t) * beat + .06 * np.sin(2 * np.pi * 330 * t) * beat + .30 * bubbles(T, 90, .0009, .003), .5)
T = 3.0; o = bubbles(T, 150, .0016, .0085, 2.) + .35 * bubbles(T, 700, .0004, .0012) + .05 * noise(T, 1500, 6000); out('boil', cup(o, 620, 3, 1.2), .55)      # big slow bubbles under a hiss of small ones
