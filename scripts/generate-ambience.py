#!/usr/bin/env python3
"""Generate the short ambience one-shots the game schedules over silence.

There is no long ambience track: the runtime plays one of these events, waits a random
interval, and plays another. Each file is a single event with its own tail.

Requires a throwaway virtualenv with numpy, soundfile and lameenc:
    python3 -m venv /tmp/opencode/audio-tools
    /tmp/opencode/audio-tools/bin/pip install numpy soundfile lameenc
    /tmp/opencode/audio-tools/bin/python scripts/generate-ambience.py
"""
from __future__ import annotations

import pathlib

import lameenc
import numpy as np

RATE = 44100
RNG = np.random.default_rng(777)
OUT = pathlib.Path(__file__).resolve().parent.parent / 'web' / 'assets' / 'audio' / 'ambience'


def pan(signal: np.ndarray, where: float) -> np.ndarray:
    angle = (where + 1) * np.pi / 4
    return np.stack([signal * np.cos(angle), signal * np.sin(angle)], axis=1)


def reverb(signal: np.ndarray, rt60: float, mix: float) -> np.ndarray:
    """Add a decaying-noise tail; returns the signal with the tail included."""
    size = int(rt60 * RATE)
    t = np.arange(size) / RATE
    impulse = RNG.normal(0, 1, size) * np.exp(-6.9 * t / rt60)
    impulse[:int(0.015 * RATE)] = 0
    impulse /= (np.sqrt(np.sum(impulse ** 2)) or 1)
    length = signal.shape[0] + size
    wet = np.stack([np.fft.irfft(np.fft.rfft(signal[:, channel], length) * np.fft.rfft(impulse, length), n=length)
                    for channel in range(2)], axis=1)
    wet *= (np.sqrt(np.mean(signal ** 2)) / (np.sqrt(np.mean(wet[:signal.shape[0]] ** 2)) or 1))
    dry = np.zeros((length, 2))
    dry[:signal.shape[0]] = signal
    # Keep the tail inside the file so the scheduled event rings out instead of cutting.
    return dry * (1 - mix) + wet * mix


def bird(notes: int, base: float) -> np.ndarray:
    """One short phrase: a few frequency-swept notes on a single voice."""
    spacing = 0.13
    duration = 0.2 + notes * spacing
    signal = np.zeros(int(duration * RATE))
    cursor = 0.0
    for _ in range(notes):
        length = int(RNG.uniform(0.05, 0.11) * RATE)
        start = int(cursor * RATE)
        if start + length >= signal.size:
            break
        local = np.arange(length) / RATE
        f0 = base * RNG.uniform(0.9, 1.15)
        sweep = f0 + RNG.uniform(300, 900) * (local / local[-1])
        tone = np.sin(2 * np.pi * np.cumsum(sweep) / RATE)
        tone += 0.35 * np.sin(4 * np.pi * np.cumsum(sweep) / RATE)
        signal[start:start + length] += tone * np.hanning(length) ** 0.6 * np.exp(-6 * local)
        cursor += RNG.uniform(spacing * 0.6, spacing * 1.4)
    return reverb(pan(signal, RNG.uniform(-0.6, 0.6)), 0.5, 0.25)


def cricket(frequency: float) -> np.ndarray:
    duration = RNG.uniform(0.35, 0.6)
    length = int(duration * RATE)
    local = np.arange(length) / RATE
    pulse = (np.sin(2 * np.pi * 28 * local) > 0.2).astype(float)
    tone = np.sin(2 * np.pi * frequency * local) * np.hanning(length) ** 0.3 * pulse
    return pan(tone, RNG.uniform(-0.7, 0.7))


def leaves() -> np.ndarray:
    duration = RNG.uniform(0.4, 0.7)
    length = int(duration * RATE)
    spectrum = np.fft.rfft(RNG.normal(0, 1, length))
    frequencies = np.fft.rfftfreq(length, 1 / RATE)
    spectrum *= np.exp(-0.5 * ((frequencies - RNG.uniform(2000, 4200)) / 1400) ** 2)
    return pan(np.fft.irfft(spectrum, length) * np.hanning(length) ** 2 * 0.6, RNG.uniform(-0.8, 0.8))


def drip(frequency: float) -> np.ndarray:
    length = int(0.22 * RATE)
    local = np.arange(length) / RATE
    tone = np.sin(2 * np.pi * (frequency - frequency * 0.35 * local) * local) * np.exp(-16 * local)
    return reverb(pan(tone * 0.8, RNG.uniform(-0.6, 0.6)), 1.1, 0.45)


def encode(path: pathlib.Path, track: np.ndarray) -> None:
    peak = float(np.max(np.abs(track))) or 1
    track = track * (0.5 / peak)
    pcm = (np.clip(track, -1, 1) * 32767).astype('<i2')
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(96)
    encoder.set_in_sample_rate(RATE)
    encoder.set_channels(2)
    encoder.set_quality(2)
    path.write_bytes(encoder.encode(pcm.tobytes()) + encoder.flush())
    print(f'{path.name}: {track.shape[0] / RATE:.2f}s  {path.stat().st_size // 1024} KiB')


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    events = {
        'amb-bird-a': bird(RNG.integers(3, 5), 2400),
        'amb-bird-b': bird(RNG.integers(2, 4), 2900),
        'amb-bird-c': bird(RNG.integers(4, 6), 2100),
        'amb-cricket-a': cricket(4400),
        'amb-cricket-b': cricket(4800),
        'amb-leaves-a': leaves(),
        'amb-drip-a': drip(1900),
        'amb-drip-b': drip(1500),
        'amb-drip-c': drip(2250),
    }
    # Remove the retired long beds; the runtime no longer loops ambience tracks.
    for stale in ('ambience-road.mp3', 'ambience-cave.mp3'):
        (OUT / stale).unlink(missing_ok=True)
    for name, track in events.items():
        encode(OUT / f'{name}.mp3', track)


if __name__ == '__main__':
    main()
