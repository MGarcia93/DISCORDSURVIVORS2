#!/usr/bin/env python3
"""Deterministic asset generator for the principal game sounds.

Music comes from ACE-Step (see the raw WAVs passed with --music-dir); this script seals
each track into a seamless loop and encodes it. Ambience and effects are synthesised here.

Requires a throwaway virtualenv with numpy, soundfile and lameenc:
    python3 -m venv /tmp/opencode/audio-tools
    /tmp/opencode/audio-tools/bin/pip install numpy soundfile lameenc
    /tmp/opencode/audio-tools/bin/python scripts/generate-audio.py --all

Outputs are written under web/assets/audio/.
"""
from __future__ import annotations

import argparse
import pathlib
import wave

import lameenc
import numpy as np
import soundfile as sf

ROOT = pathlib.Path(__file__).resolve().parent.parent
AUDIO = ROOT / 'web' / 'assets' / 'audio'
RATE = 44100
RNG = np.random.default_rng(20261203)


def equal_power(t: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    return np.cos(t * np.pi / 2), np.sin(t * np.pi / 2)


def loop_seal(data: np.ndarray, seconds: float = 2.0) -> np.ndarray:
    """Start the loop with the tail so the seam continues from the last sample.

    At the loop point the file ends on sample L-1 and restarts on sample L of the
    source; the head then crossfades back into the original beginning by sample X.
    """
    overlap = min(int(seconds * RATE), len(data) // 4)
    if overlap <= 0:
        return data
    fall, rise = equal_power(np.linspace(0, 1, overlap, endpoint=False))
    shape = (-1,) if data.ndim == 1 else (-1, 1)
    rise, fall = rise.reshape(shape), fall.reshape(shape)
    result = data[:-overlap].copy()
    result[:overlap] = data[-overlap:] * fall + data[:overlap] * rise
    return result


def normalize(data: np.ndarray, peak: float) -> np.ndarray:
    current = float(np.max(np.abs(data))) if data.size else 0.0
    return data if current == 0 else data * (peak / current)


def trim_silence(data: np.ndarray, margin: float = 0.25) -> np.ndarray:
    envelope = np.abs(data).max(axis=1) if data.ndim > 1 else np.abs(data)
    threshold = envelope.max() * 0.01
    audible = np.flatnonzero(envelope > threshold)
    if audible.size == 0:
        return data
    start = max(0, audible[0] - int(margin * RATE))
    end = min(len(data), audible[-1] + int(margin * RATE))
    return data[start:end]


def write_mp3(path: pathlib.Path, data: np.ndarray, rate: int, bitrate: int) -> None:
    channels = 1 if data.ndim == 1 else data.shape[1]
    pcm = np.clip(data, -1.0, 1.0)
    pcm = (pcm * 32767.0).astype('<i2')
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(bitrate)
    encoder.set_in_sample_rate(rate)
    encoder.set_channels(channels)
    encoder.set_quality(2)
    payload = encoder.encode(pcm.tobytes()) + encoder.flush()
    path.write_bytes(payload)


def write_wav(path: pathlib.Path, data: np.ndarray, rate: int = RATE) -> None:
    pcm = (np.clip(data, -1.0, 1.0) * 32767.0).astype('<i2')
    with wave.open(str(path), 'wb') as handle:
        handle.setnchannels(1 if pcm.ndim == 1 else pcm.shape[1])
        handle.setsampwidth(2)
        handle.setframerate(rate)
        handle.writeframes(pcm.tobytes())


def music(raw_dir: pathlib.Path) -> None:
    destination = AUDIO / 'music'
    destination.mkdir(parents=True, exist_ok=True)
    for source in sorted(raw_dir.glob('*.wav')):
        data, rate = sf.read(source, dtype='float32', always_2d=True)
        data = trim_silence(data)
        data = loop_seal(data, 2.0)
        data = normalize(data, 0.891)  # -1 dBFS
        target = destination / f'{source.stem}.mp3'
        write_mp3(target, data, rate, 192)
        seam = float(np.max(np.abs(data[0] - data[-1])))
        print(f'{target.relative_to(ROOT)}  {len(data) / rate:5.1f}s  seam {seam:.4f}  {target.stat().st_size // 1024} KiB')


def band_noise(seconds: float, low: float, high: float) -> np.ndarray:
    """White noise shaped by a smooth random spectral mask in the given band."""
    count = int(seconds * RATE)
    spectrum = np.fft.rfft(RNG.normal(0, 1, count))
    frequencies = np.fft.rfftfreq(count, 1 / RATE)
    mask = np.exp(-0.5 * (np.log(np.maximum(frequencies, 1) / np.sqrt(low * high)) / np.log(high / low)) ** 2)
    shaped = np.fft.irfft(spectrum * mask, count)
    return shaped / (np.max(np.abs(shaped)) or 1)


def brown_noise(seconds: float) -> np.ndarray:
    steps = RNG.normal(0, 1, int(seconds * RATE))
    walk = np.cumsum(steps)
    walk -= np.linspace(walk[0], walk[-1], len(walk))
    return walk / (np.max(np.abs(walk)) or 1)


def narrow_band(seconds: float, center: float, width: float) -> np.ndarray:
    """A single resonant band of noise, the building block of wind that is not white noise."""
    count = int(seconds * RATE)
    spectrum = np.fft.rfft(RNG.normal(0, 1, count))
    frequencies = np.fft.rfftfreq(count, 1 / RATE)
    mask = np.exp(-0.5 * ((frequencies - center) / width) ** 2)
    shaped = np.fft.irfft(spectrum * mask, count)
    return shaped / (np.max(np.abs(shaped)) or 1)


def slow_drift(seconds: float, rate_hz: float, depth: float = 1.0) -> np.ndarray:
    """Irregular 0..1 control curve: gusts, not a sine LFO."""
    count = int(seconds * RATE)
    points = max(3, int(seconds * rate_hz) + 2)
    control = RNG.normal(0, 1, points)
    control = np.convolve(control, np.ones(3) / 3, mode='same')
    curve = np.interp(np.linspace(0, points - 1, count), np.arange(points), control)
    curve = 0.5 + 0.5 * np.tanh(curve * 1.2)
    return 1 - depth + depth * curve


def reverb(signal: np.ndarray, rt60: float, mix: float, pre_delay: float = 0.02) -> np.ndarray:
    """Convolution with a decaying-noise impulse: cheap, stable and convincing enough for place."""
    size = int(rt60 * RATE)
    t = np.arange(size) / RATE
    impulse = RNG.normal(0, 1, size) * np.exp(-6.9 * t / rt60)
    impulse[:int(pre_delay * RATE)] = 0
    root = np.sqrt(np.sum(impulse ** 2)) or 1
    impulse /= root
    length = len(signal) + size
    wet = np.fft.irfft(np.fft.rfft(signal, length) * np.fft.rfft(impulse, length))[:len(signal)]
    wet *= (np.sqrt(np.mean(signal ** 2)) / (np.sqrt(np.mean(wet ** 2)) or 1))
    return signal * (1 - mix) + wet * mix


def wide(shared: np.ndarray, seconds: float) -> np.ndarray:
    """Decorrelate between channels using the same band-limited material, never added white noise."""
    extra = band_noise(seconds, 120, 2200)[:len(shared)]
    extra *= np.sqrt(np.mean(shared ** 2)) / (np.sqrt(np.mean(extra ** 2)) or 1)
    return np.stack([shared * 0.82 + extra * 0.18, shared * 0.82 - extra * 0.18], axis=1)


def road_ambience(seconds: float = 40.0) -> np.ndarray:
    t = np.arange(int(seconds * RATE)) / RATE
    wind = np.zeros_like(t)
    # Tree wind: a few resonant bands drifting at different speeds, not one broadband hiss.
    for center, width, weight, rate in ((190, 55, 0.9, 0.045), (340, 90, 0.8, 0.07),
                                        (560, 130, 0.6, 0.11), (980, 220, 0.4, 0.16),
                                        (1600, 380, 0.22, 0.23)):
        wind += narrow_band(seconds, center, width) * slow_drift(seconds, rate) * weight
    wind *= 0.55 + 0.45 * slow_drift(seconds, 0.03)
    leaves = band_noise(seconds, 2600, 7200) * slow_drift(seconds, 0.21) * 0.05
    birds = np.zeros_like(t)
    for start in (3.1, 9.7, 16.4, 24.2, 31.8, 37.1):
        for offset, base in ((0.0, 2450), (0.19, 2820)):
            begin = int((start + offset) * RATE)
            length = int(0.14 * RATE)
            if begin + length >= birds.size:
                continue
            local = np.arange(length) / RATE
            frequency = base + 700 * np.sin(2 * np.pi * (6.5 + 3 * (offset > 0)) * local)
            birds[begin:begin + length] += np.sin(2 * np.pi * np.cumsum(frequency) / RATE) * np.hanning(length) * 0.05
    dry = np.tanh((wind * 0.75 + leaves + birds) * 1.2) * 0.55
    dry = reverb(dry, 0.9, 0.22)
    return wide(dry, seconds) * 0.7


def cave_ambience(seconds: float = 40.0) -> np.ndarray:
    t = np.arange(int(seconds * RATE)) / RATE
    rumble = brown_noise(seconds) * slow_drift(seconds, 0.05) * 0.42
    rumble += narrow_band(seconds, 62, 18) * slow_drift(seconds, 0.035) * 0.3
    air = band_noise(seconds, 260, 1500) * slow_drift(seconds, 0.04) * 0.07
    moan = narrow_band(seconds, 320, 90) * slow_drift(seconds, 0.06) * 0.12
    moan += narrow_band(seconds, 470, 120) * slow_drift(seconds, 0.045) * 0.08
    drips = np.zeros_like(t)
    for start in (2.3, 6.9, 12.1, 17.5, 21.2, 27.8, 33.4, 37.9):
        begin = int(start * RATE)
        length = int(0.35 * RATE)
        if begin + length >= drips.size:
            continue
        local = np.arange(length) / RATE
        drip = np.sin(2 * np.pi * (1650 - 900 * local) * local) * np.exp(-18 * local)
        drips[begin:begin + length] += drip * 0.18
    trickle = np.zeros_like(t)
    for start in np.sort(RNG.uniform(4, seconds - 2, 26)):
        begin = int(start * RATE)
        length = int(0.09 * RATE)
        if begin + length >= trickle.size:
            continue
        trickle[begin:begin + length] += band_noise(0.09, 900, 3200)[:length] * 0.05
    dry = np.tanh((rumble + air + moan + trickle) * 1.4) * 0.5 + drips
    dry = reverb(dry, 2.8, 0.42, 0.03)
    return wide(dry, seconds) * 0.7


def noise_burst(seconds: float, low: float, high: float, decay: float) -> np.ndarray:
    count = int(seconds * RATE)
    body = band_noise(seconds, low, high)[:count]
    t = np.arange(count) / RATE
    return body * np.exp(-decay * t)


def sfx() -> dict[str, np.ndarray]:
    def envelope(seconds: float, attack: float, decay: float) -> np.ndarray:
        t = np.arange(int(seconds * RATE)) / RATE
        rise = np.clip(t / max(attack, 1e-3), 0, 1)
        return rise * np.exp(-t * decay)

    swing = noise_burst(0.34, 700, 4200, 9.0) * 0.9
    swing = np.convolve(swing, np.hanning(24) / 12, mode='same')

    hit_t = np.arange(int(0.42 * RATE)) / RATE
    thump = np.sin(2 * np.pi * np.cumsum(78 - 46 * (hit_t / 0.42)) / RATE) * np.exp(-13 * hit_t)
    hit = np.tanh((thump * 1.1 + noise_burst(0.42, 300, 6000, 22.0) * 0.9) * 2.2) * 0.85

    miss = noise_burst(0.28, 250, 1200, 8.0) * 0.5

    heal_t = np.arange(int(1.35 * RATE)) / RATE
    heal = np.zeros_like(heal_t)
    for index, note in enumerate((523.25, 659.25, 783.99, 1046.5)):
        begin = int(index * 0.13 * RATE)
        local = np.arange(heal.size - begin) / RATE
        bell = np.sin(2 * np.pi * note * local) * np.exp(-2.6 * local) * 0.28
        bell += np.sin(2 * np.pi * note * 2 * local) * np.exp(-5.0 * local) * 0.08
        heal[begin:] += bell
    heal *= envelope(1.35, 0.02, 0.15)

    def tone(seconds: float, start: float, end: float, decay: float) -> np.ndarray:
        t = np.arange(int(seconds * RATE)) / RATE
        frequency = np.linspace(start, end, t.size)
        return np.sin(2 * np.pi * np.cumsum(frequency) / RATE) * np.exp(-decay * t) * envelope(seconds, 0.004, 0.0)

    confirm = np.zeros(int(0.16 * RATE))
    first = tone(0.16, 880, 880, 18)
    second = tone(0.16, 1320, 1320, 14)
    confirm[:first.size] += first * 0.5
    confirm[int(0.05 * RATE):int(0.05 * RATE) + second.size] += second[:confirm.size - int(0.05 * RATE)] * 0.45

    cancel = tone(0.2, 660, 415, 12) * 0.55

    open_t = np.arange(int(0.24 * RATE)) / RATE
    sweep = band_noise(0.24, 500, 4500)[:open_t.size] * np.exp(-7 * open_t)
    open_panel = sweep * 0.5 + np.sin(2 * np.pi * 520 * open_t) * np.exp(-16 * open_t) * 0.2

    error_t = np.arange(int(0.32 * RATE)) / RATE
    buzz = np.sign(np.sin(2 * np.pi * 138 * error_t)) * 0.35
    buzz *= 0.7 + 0.3 * np.sin(2 * np.pi * 31 * error_t)
    error = buzz * np.exp(-9 * error_t)

    bow_t = np.arange(int(0.5 * RATE)) / RATE
    string = (np.sin(2 * np.pi * 180 * bow_t) + 0.6 * np.sin(2 * np.pi * 320 * bow_t)) * np.exp(-11 * bow_t)
    whoosh = noise_burst(0.5, 900, 5200, 6.0) * 0.25
    bow = np.tanh((string * 0.8 + whoosh) * 1.6) * 0.7

    spell_t = np.arange(int(0.6 * RATE)) / RATE
    sweep = np.sin(2 * np.pi * np.cumsum(320 + 1500 * (spell_t / 0.6) ** 1.5) / RATE)
    spell = sweep * np.exp(-4.2 * spell_t) * 0.5
    spell += np.sin(2 * np.pi * 2100 * spell_t) * np.exp(-9 * spell_t) * 0.12
    spell += noise_burst(0.6, 1200, 7000, 7.0) * 0.22

    fist_t = np.arange(int(0.3 * RATE)) / RATE
    fist = np.sin(2 * np.pi * np.cumsum(95 - 40 * (fist_t / 0.3)) / RATE) * np.exp(-15 * fist_t)
    fist = np.tanh((fist * 1.2 + noise_burst(0.3, 150, 900, 26.0) * 0.5) * 2.0) * 0.75

    bite_t = np.arange(int(0.34 * RATE)) / RATE
    snap = np.zeros_like(bite_t)
    for offset, gain in ((0.0, 1.0), (0.055, 0.6)):
        begin = int(offset * RATE)
        length = int(0.05 * RATE)
        chunk = RNG.normal(0, 1, length) * np.hanning(length)
        snap[begin:begin + length] += chunk * gain
    crunch = np.sin(2 * np.pi * np.cumsum(120 - 60 * (bite_t / 0.34)) / RATE) * np.exp(-20 * bite_t)
    bite = np.tanh((snap * 0.7 + crunch * 0.5) * 2.4) * 0.75

    claw_t = np.arange(int(0.3 * RATE)) / RATE
    scratch = band_noise(0.3, 1800, 7000)[:claw_t.size] * np.exp(-18 * claw_t)
    claw = np.tanh(scratch * 2.6) * 0.7

    return {
        'sfx-swing': swing,
        'sfx-hit': hit,
        'sfx-miss': miss,
        'sfx-heal': heal,
        'ui-confirm': confirm,
        'ui-cancel': cancel,
        'ui-open': open_panel,
        'ui-error': error,
        'sfx-bow': bow,
        'sfx-spell': spell,
        'sfx-fist': fist,
        'sfx-bite': bite,
        'sfx-claw': claw,
    }


def ambience() -> None:
    destination = AUDIO / 'ambience'
    destination.mkdir(parents=True, exist_ok=True)
    for name, data in (('ambience-road', road_ambience()), ('ambience-cave', cave_ambience())):
        sealed = loop_seal(normalize(data, 0.5), 2.5)
        target = destination / f'{name}.mp3'
        write_mp3(target, sealed, RATE, 128)
        print(f'{target.relative_to(ROOT)}  {len(sealed) / RATE:5.1f}s  {target.stat().st_size // 1024} KiB')


def effects() -> None:
    destination = AUDIO / 'sfx'
    destination.mkdir(parents=True, exist_ok=True)
    for name, data in sfx().items():
        data = normalize(data, 0.84)
        target = destination / f'{name}.wav'
        write_wav(target, data)
        print(f'{target.relative_to(ROOT)}  {len(data) / RATE:5.2f}s  {target.stat().st_size // 1024} KiB')


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--all', action='store_true')
    parser.add_argument('--music-dir', type=pathlib.Path)
    parser.add_argument('--music', action='store_true')
    parser.add_argument('--ambience', action='store_true')
    parser.add_argument('--effects', action='store_true')
    args = parser.parse_args()
    if args.music or args.all:
        if not args.music_dir:
            parser.error('--music needs --music-dir with the raw ACE-Step WAVs')
        music(args.music_dir)
    if args.ambience or args.all:
        ambience()
    if args.effects or args.all:
        effects()


if __name__ == '__main__':
    main()
