# 原创配乐 (纯代码合成, 无版权问题): 太空感氛围 + 渐强 + 高潮 + 收尾
import numpy as np, wave, sys
SR = 44100; BPM = 96; BEAT = 60 / BPM; BAR = BEAT * 4
TOTAL = float(sys.argv[1]) if len(sys.argv) > 1 else 392.0
N = int(TOTAL * SR); L = np.zeros(N, np.float32); R = np.zeros(N, np.float32)
rng = np.random.default_rng(7)
def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)
def add(buf, t0, sig, pan=0.0, gain=1.0):
    i = int(t0 * SR); 
    if i >= N: return
    j = min(N, i + len(sig)); s = sig[: j - i] * gain
    l, r = (1 - max(0, pan)), (1 + min(0, pan))
    L[i:j] += s * l * 0.5 + 0 ; R[i:j] += s * r * 0.5
def env(n, a, d, s, r, sustain_len=None):
    t = np.arange(n) / SR; e = np.minimum(1, t / max(a, 1e-4)) * (s + (1 - s) * np.exp(-t / max(d, 1e-4)))
    rel = int(r * SR)
    if rel and n > rel: e[-rel:] *= np.linspace(1, 0, rel)
    return e
def pad(freq, dur, bright=1.0):
    n = int((dur + 0.6) * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for det in (-0.12, 0.0, 0.1):
        f = freq * 2 ** (det / 12)
        for h, a in ((1, 1.0), (2, 0.45 * bright), (3, 0.22 * bright), (4, 0.1 * bright)):
            s += a * np.sin(2 * np.pi * f * h * t + rng.random() * 6.28) / 3
    lfo = 0.85 + 0.15 * np.sin(2 * np.pi * 0.18 * t + rng.random() * 6)
    return s * lfo * env(n, 1.4, 5, 0.85, 0.6)
def pluck(freq, dur=0.5):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-t * 9) + 0.15 * np.sin(2 * np.pi * freq * 3 * t) * np.exp(-t * 14)
    return s * np.exp(-t * 6.5) * np.minimum(1, t / 0.004)
def bass(freq, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(2 * np.pi * freq * 2 * t)
    return np.tanh(s * 1.4) * env(n, 0.01, 1.2, 0.7, 0.08)
def kick():
    n = int(0.42 * SR); t = np.arange(n) / SR; f = 45 + 110 * np.exp(-t * 28)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7) * 1.1
def hat(open_=False):
    n = int((0.25 if open_ else 0.06) * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n); x = np.diff(x, prepend=0)
    return x * np.exp(-t * (18 if open_ else 70)) * 0.35
def snare():
    n = int(0.3 * SR); t = np.arange(n) / SR
    return (rng.standard_normal(n) * 0.6 + np.sin(2 * np.pi * 190 * t) * 0.5) * np.exp(-t * 16) * 0.8
def lead(freq, dur):
    n = int((dur + 0.3) * SR); t = np.arange(n) / SR
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.3)
    s = np.sin(2 * np.pi * freq * vib * t) + 0.5 * np.sin(2 * np.pi * freq * 2 * vib * t) + 0.25 * np.sin(2 * np.pi * freq * 3 * t)
    return s * env(n, 0.03, 3, 0.7, 0.25)
# 和弦: Am F C G (循环),每小节一个
CH = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [55, 60, 64]), (55, [55, 59, 62])]
MEL = [[69, 72, 76, 72, 71, 69, 67, 69], [72, 69, 65, 69, 72, 69, 65, 64], [67, 72, 76, 79, 76, 72, 71, 67], [74, 71, 67, 71, 74, 71, 67, 62]]
nbars = int(TOTAL / BAR) + 1
def section(b):   # 0 intro 1 build 2 groove 3 climax 4 calm 5 climax2 6 outro
    t = b * BAR
    if t < 24: return 0
    if t < 60: return 1
    if t < 150: return 2
    if t < 200: return 3
    if t < 250: return 4
    if t < 330: return 5
    return 6
for b in range(nbars):
    t0 = b * BAR; sec = section(b); root, tri = CH[b % 4]
    if t0 >= TOTAL: break
    g = {0: 0.5, 1: 0.6, 2: 0.75, 3: 0.9, 4: 0.6, 5: 1.0, 6: 0.55}[sec]
    for k, m in enumerate(tri): add(L, t0, pad(mtof(m + (12 if k == 2 and sec in (3, 5) else 0)), BAR, 1.2 if sec in (3, 5) else 0.7), pan=(k - 1) * 0.4, gain=0.34 * g)
    if sec >= 1:
        for q in range(8):   # 琶音
            if sec == 1 and q % 2: continue
            m = tri[q % 3] + 12 * (1 + (q // 3 % 2)); add(L, t0 + q * BEAT / 2, pluck(mtof(m), 0.6), pan=-0.3 + 0.6 * (q % 2), gain=0.22 * g)
    if sec >= 2:
        add(L, t0, bass(mtof(root - 12), BAR * 0.98), gain=0.55 * g)
        for q in range(4):
            if sec in (2, 3, 5) or q % 2 == 0: add(L, t0 + q * BEAT, kick(), gain=0.38 * g)
        for q in range(8): add(L, t0 + q * BEAT / 2 + (BEAT / 4 if False else 0), hat(q % 4 == 3), gain=0.1 * g * (0.5 if q % 2 else 1))
        if sec in (3, 5):
            add(L, t0 + BEAT, snare(), gain=0.35); add(L, t0 + 3 * BEAT, snare(), gain=0.35)
    if sec in (3, 5, 6):
        mel = MEL[b % 4]
        for q, m in enumerate(mel):
            if sec == 6 and q > 3: break
            add(L, t0 + q * BEAT / 2, lead(mtof(m + (0 if sec != 5 else 0)), BEAT * 0.9), pan=0.15, gain=0.2 * g)
    if sec == 4:
        for q in range(4): add(L, t0 + q * BEAT, pluck(mtof(tri[q % 3] + 24), 0.9), pan=0.3, gain=0.18)
    if sec == 1 or (sec == 2 and b % 8 == 7):   # 渐强的扫弦
        n = int(BAR * SR); t = np.arange(n) / SR; x = rng.standard_normal(n) * (t / BAR) ** 2 * 0.15
        add(L, t0, x, gain=0.5 * (0.5 if sec == 1 else 1))
# 混音缓冲: L 里是单声道累加 (R 同步)
mono = L.copy(); L[:] = 0; R[:] = 0
# 简易立体 + 混响 (指数衰减噪声卷积, FFT)
def reverb(x, sec=2.2, wet=0.28):
    n = int(sec * SR); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 3.0); ir[0] = 0
    size = 1 << int(np.ceil(np.log2(len(x) + n)))
    y = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[: len(x)]
    return x + wet * y / (np.max(np.abs(y)) + 1e-9) * np.max(np.abs(x))
wetL = reverb(mono); 
shift = int(0.013 * SR); wetR = np.roll(wetL, shift)
out = np.stack([wetL, wetR], 1)
# 淡入淡出 + 归一化
fi = int(3 * SR); fo = int(6 * SR); out[:fi] *= np.linspace(0, 1, fi)[:, None]; out[-fo:] *= np.linspace(1, 0, fo)[:, None]
out = out / np.max(np.abs(out)) * 0.85
pcm = (out * 32767).astype(np.int16)
with wave.open(sys.argv[2] if len(sys.argv) > 2 else 'public/music.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('ok', TOTAL)
