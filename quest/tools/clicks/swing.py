# Two sounds for swinging, worked out: loop-strain, a thick web under load (its strands slip past each other in tiny jerks, and all of it hums), and loop-rush, air squeezed between you and a wall you fly along
import os, wave, numpy as np
R = 24000; rng = np.random.default_rng(23); HERE = os.path.dirname(os.path.abspath(__file__))
def out(name, x, peak): x = np.tanh(x / np.abs(x).max() * 1.4) / np.tanh(1.4) * peak; w = wave.open(os.path.join(HERE, f'loop-{name}.wav'), 'wb'); w.setparams((1, 2, R, 0, 'NONE', '')); w.writeframes((x * 32767).astype('<i2').tobytes()); w.close()
def noise(N, lo, hi): X = np.fft.rfft(rng.normal(size=N)); f = np.fft.rfftfreq(N, 1 / R) + 1e-6; x = np.fft.irfft(X * (f / lo) ** 2 / (1 + (f / lo) ** 2) / (1 + (f / hi) ** 4) ** .5, N); return x / x.std()
def slow(N, hz, lo, hi): X = np.fft.rfft(rng.normal(size=N)); f = np.fft.rfftfreq(N, 1 / R); x = np.fft.irfft(X * np.exp(-(f / hz) ** 2), N); x = (x - x.min()) / (x.max() - x.min()); return lo + (hi - lo) * x      # everything goes round without a seam
T = 6; N = T * R; t = np.arange(N) / R; o = np.zeros(N); pace = slow(N, 1.2, .15, 1); at = 0
while at < N:
    at += int(rng.exponential(R / (18 + 75 * pace[min(at, N - 1)]))) + 1; n = int(.07 * R); u = np.arange(n) / R; a = rng.lognormal(-1.3, .8); f0 = rng.choice([210, 265, 330, 470, 640]) * rng.uniform(.96, 1.04)
    x = np.exp(-u / .012) * np.sin(2 * np.pi * f0 * u) + .5 * np.exp(-u / .006) * np.sin(2 * np.pi * f0 * 2.7 * u) + .25 * np.exp(-u / .002) * rng.normal(size=n); np.add.at(o, (at + np.arange(n)) % N, x * a * np.minimum(1, u / .0006))
hum = sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in ((82, .5, 0), (123, .35, 1), (164, .22, 2), (246, .12, .5))) * slow(N, 2.5, .55, 1); out('strain', o * 1.3 + hum * .5 + .12 * noise(N, 300, 1400) * pace, .6)
T = 5; N = T * R; out('rush', noise(N, 260, 1900) * slow(N, 9, .35, 1) + .45 * noise(N, 1400, 5200) * slow(N, 16, .1, 1) ** 1.5, .6)
