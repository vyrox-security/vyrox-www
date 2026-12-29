"""Synthesise the music bed and the sound effects, then mix them under the voice.

Everything here is generated from numpy with a fixed seed, so there is no third-party audio
and no licence question, and two builds give the same samples. The bed is a slow four-chord
pad with a soft pulse, ducked about 9 dB whenever the voice speaks. The effects are quiet on
purpose: a noise-sweep whoosh on chapter changes, a pop on a few keywords and a key click
when something is pressed on screen.

The code is the same as in my tapeout launch video, where I tuned the levels by ear.
"""

from __future__ import annotations

import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

SR = 48000
BPM = 96
BEAT = 60 / BPM
rng = np.random.default_rng(0x5EED)

# A minor, calm and forward: Am9, Fmaj9, Cadd9, G6. Two bars each.
CHORDS = [
    [110.00, 220.00, 261.63, 329.63, 392.00, 493.88],
    [87.31, 174.61, 220.00, 261.63, 329.63, 392.00],
    [65.41, 130.81, 196.00, 293.66, 329.63, 392.00],
    [98.00, 196.00, 246.94, 293.66, 329.63, 440.00],
]


def db(x: float) -> float:
    return 10 ** (x / 20)


def tone(freq: float, n: int, harmonics: int = 10, tilt: float = 1.6, detune: float = 0.0) -> np.ndarray:
    """A band-limited, warm saw-like tone: additive harmonics falling off as 1/k^tilt."""
    t = np.arange(n) / SR
    f = freq * 2 ** (detune / 1200)
    out = np.zeros(n)
    for k in range(1, harmonics + 1):
        if k * f > SR / 2.5:
            break
        out += np.sin(2 * np.pi * k * f * t + k * 0.7) / k**tilt
    return out


def music(duration: float) -> np.ndarray:
    """Stereo pad + sub + soft pulse, as long as the video."""
    n = int(duration * SR)
    seg = int(8 * BEAT * SR)  # two bars per chord
    fade = int(1.4 * SR)
    left, right = np.zeros(n + seg + fade), np.zeros(n + seg + fade)  # room for the last tail
    for i, start in enumerate(range(0, n, seg)):
        chord = CHORDS[i % len(CHORDS)]
        m = seg + fade
        env = np.ones(m)
        env[:fade] = np.sin(np.linspace(0, np.pi / 2, fade)) ** 2  # equal-power crossfade in
        env[-fade:] = np.cos(np.linspace(0, np.pi / 2, fade)) ** 2
        for j, f in enumerate(chord):
            gain = 0.55 if j == 0 else 0.22  # the root carries the low end; upper notes stay soft
            harm = 3 if j == 0 else 9
            # Slight opposite detune per side gives width without any reverb.
            left[start : start + m] += gain * env * tone(f, m, harm, detune=+4)
            right[start : start + m] += gain * env * tone(f, m, harm, detune=-4)
    left, right = left[:n], right[:n]

    # A soft kick on every beat and a pad that breathes with it, for forward motion.
    t = np.arange(n) / SR
    phase = (t % BEAT) / BEAT
    pump = 1 - 0.18 * np.exp(-phase * 6)
    left *= pump
    right *= pump
    kick_n = int(0.18 * SR)
    kt = np.arange(kick_n) / SR
    kick = np.sin(2 * np.pi * np.cumsum(48 + 90 * np.exp(-kt * 40)) / SR) * np.exp(-kt * 22)
    hat_n = int(0.03 * SR)
    hat = np.diff(rng.standard_normal(hat_n + 1)) * np.exp(-np.arange(hat_n) / SR * 160)
    for b in np.arange(0, duration, BEAT):
        i = int(b * SR)
        k = min(kick_n, n - i)
        left[i : i + k] += 0.55 * kick[:k]
        right[i : i + k] += 0.55 * kick[:k]
        j = int((b + BEAT / 2) * SR)  # off-beat tick, panned a little right
        h = min(hat_n, n - j)
        if h > 0:
            left[j : j + h] += 0.025 * hat[:h]
            right[j : j + h] += 0.04 * hat[:h]

    out = np.stack([left, right], axis=1)
    out /= np.abs(out).max()
    fade_in, fade_out = int(0.25 * SR), int(2.2 * SR)
    out[:fade_in] *= np.linspace(0, 1, fade_in)[:, None]
    out[-fade_out:] *= np.linspace(1, 0, fade_out)[:, None] ** 2
    return out


def svf_bandpass(x: np.ndarray, cutoff: np.ndarray, q: float = 1.2) -> np.ndarray:
    """State-variable band-pass with a per-sample cutoff (a plain loop: the inputs are short)."""
    low = band = 0.0
    out = np.empty_like(x)
    damp = 1 / q
    for i in range(len(x)):
        f = 2 * np.sin(np.pi * cutoff[i] / SR)
        high = x[i] - low - damp * band
        band += f * high
        low += f * band
        out[i] = band
    return out


def whoosh(dur: float = 0.55) -> np.ndarray:
    n = int(dur * SR)
    x = np.linspace(0, 1, n)
    cutoff = 350 * (5200 / 350) ** np.sin(np.pi * x * 0.85)  # sweep up, then most of the way down
    body = svf_bandpass(rng.standard_normal(n), cutoff)
    env = np.sin(np.pi * x**0.7) ** 2
    mono = body * env
    pan = x  # drifts left to right as it passes
    out = np.stack([mono * np.cos(pan * np.pi / 2 * 0.6 + 0.3), mono * np.sin(pan * np.pi / 2 * 0.6 + 0.6)], axis=1)
    return out / np.abs(out).max()


def pop(dur: float = 0.09) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    freq = 520 + 700 * np.exp(-t * 55)
    mono = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t * 45)
    mono[: int(0.002 * SR)] *= np.linspace(0, 1, int(0.002 * SR))  # no hard edge at the start
    return np.repeat((mono / np.abs(mono).max())[:, None], 2, axis=1)


def click(dur: float = 0.04) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    snap = np.diff(rng.standard_normal(n + 1)) * np.exp(-t * 900)
    body = np.sin(2 * np.pi * 160 * t) * np.exp(-t * 120) * 0.6
    mono = snap * 0.5 + body
    return np.repeat((mono / np.abs(mono).max())[:, None], 2, axis=1)


SFX = {"whoosh": (whoosh, -23.0), "pop": (pop, -26.0), "click": (click, -24.0)}


TARGET_LUFS = -16.0  # web video norm; voice-led, so not louder than this
CEILING_DB = -1.5  # sample-peak ceiling, leaving room for AAC's overshoot


def lufs(stereo: np.ndarray) -> float:
    """Integrated loudness from ffmpeg's EBU R128 meter (no Python loudness dependency)."""
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "m.wav"
        sf.write(path, stereo.astype(np.float32), SR, subtype="FLOAT")
        log = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128",
                              "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(log.rsplit("Summary:", 1)[-1].split("I:", 1)[1].split("LUFS", 1)[0])


def limit(x: np.ndarray, ceiling: float) -> np.ndarray:
    """A lookahead peak limiter on 2.5 ms blocks: each block's gain is low enough for itself
    and both neighbours, and recovers over ~60 ms. It only turns gain down, never reshapes the
    wave, so loud syllables stay clean instead of clipping."""
    block = int(0.0025 * SR)
    nb = -(-len(x) // block)
    padded = np.zeros((nb * block, x.shape[1]))
    padded[: len(x)] = x
    need = np.minimum(1.0, ceiling / np.maximum(np.abs(padded).reshape(nb, block, -1).max(axis=(1, 2)), 1e-9))
    need = np.minimum(need, np.minimum(np.r_[need[1:], 1.0], np.r_[1.0, need[:-1]]))
    rel, level, gain = np.exp(-0.0025 / 0.06), 1.0, np.empty(nb)
    for i, g in enumerate(need):
        level = g if g < level else rel * level + (1 - rel) * g
        gain[i] = level
    curve = np.interp(np.arange(len(x)), np.arange(nb) * block + block / 2, gain)
    return np.clip(x * curve[:, None], -ceiling, ceiling)  # the clip is a safety net; the curve already holds it


def load_voice(path: Path) -> np.ndarray:
    """The voice at 48 kHz mono. ffmpeg does the resampling properly; numpy would alias."""
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / "v48.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(path), "-ar", str(SR), "-ac", "1",
                        "-c:a", "pcm_f32le", str(out)], check=True)
        voice, _ = sf.read(out, dtype="float64")
    return voice


def envelope(x: np.ndarray, attack: float, release: float) -> np.ndarray:
    """A peak follower on 5 ms blocks, then upsampled: cheap and smooth enough for ducking."""
    block = int(0.005 * SR)
    peaks = np.abs(x[: len(x) // block * block]).reshape(-1, block).max(axis=1)
    a, r = np.exp(-0.005 / attack), np.exp(-0.005 / release)
    env, level = np.empty_like(peaks), 0.0
    for i, p in enumerate(peaks):
        level = a * level + (1 - a) * p if p > level else r * level + (1 - r) * p
        env[i] = level
    return np.interp(np.arange(len(x)), np.arange(len(env)) * block, env)


def mix(voice_wav: Path, cues: list[dict], duration: float, out: Path) -> dict:
    n = int(duration * SR)
    voice = np.zeros(n)
    v = load_voice(voice_wav)
    voice[: min(n, len(v))] = v[:n]
    voice *= db(-3.0) / np.abs(voice).max()  # speech peaks at -3 dBFS before the limiter

    bed = music(duration)
    talk = envelope(voice, attack=0.04, release=0.35)
    talk = np.clip(talk / (np.percentile(talk[talk > 1e-4], 60) + 1e-9), 0, 1)
    duck = 1 - (1 - db(-9.0)) * talk  # about -9 dB under the voice, back up in the gaps
    stereo = np.repeat(voice[:, None], 2, axis=1) + bed * db(-17.0) * duck[:, None]

    cache = {}
    for cue in cues:
        name = cue["sfx"]
        if name not in cache:
            cache[name] = SFX[name][0]()
        s = cache[name] * db(SFX[name][1] + cue.get("gain", 0.0))
        i = int(cue["t"] * SR)
        k = min(len(s), n - i)
        if k > 0:
            stereo[i : i + k] += s[:k]

    # Loudness: bring the mix to TARGET_LUFS, then hold peaks under the ceiling with a
    # lookahead limiter. One measured correction pass, because limiting costs a little level.
    for _ in range(2):
        stereo *= db(TARGET_LUFS - lufs(stereo))
        stereo = limit(stereo, db(CEILING_DB))
    sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
    return {"peak_dbfs": round(20 * np.log10(np.abs(stereo).max()), 2), "lufs": lufs(stereo), "sfx": len(cues)}


if __name__ == "__main__":
    # Self-check: every generator is finite, the right shape and normalised; the mix never clips.
    for name, (gen, _) in SFX.items():
        s = gen()
        assert s.ndim == 2 and s.shape[1] == 2 and np.isfinite(s).all() and abs(np.abs(s).max() - 1) < 1e-6, name
    m = music(6.0)
    assert m.shape == (6 * SR, 2) and np.isfinite(m).all()
    with tempfile.TemporaryDirectory() as tmp:
        sf.write(Path(tmp) / "v.wav", 0.9 * np.sin(np.linspace(0, 2000, 24000 * 3)), 24000)
        stats = mix(Path(tmp) / "v.wav", [{"t": 0.5, "sfx": "pop"}, {"t": 1.0, "sfx": "whoosh"}], 4.0, Path(tmp) / "m.wav")
        assert stats["peak_dbfs"] <= CEILING_DB + 0.01 and abs(stats["lufs"] - TARGET_LUFS) < 1.0, stats
    print("audio.py selftest ok", stats)
