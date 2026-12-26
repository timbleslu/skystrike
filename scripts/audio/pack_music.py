"""Turns the finished soundtrack into the game's MP3s in assets/music. Needs ffmpeg with rubberband, and numpy.

    python3 scripts/audio/pack_music.py <folder with combat.flac, patrol.flac, boss.flac, hangar.flac, victory.flac, defeat.flac>

A loop must be exactly as long as BARS says, start on its first beat and be at 48 kHz. js/music.js holds the same
lengths. The masters are not in the repository.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

RATE = 48000
BARS = {'hangar': (24, 96), 'patrol': (32, 144), 'combat': (32, 144), 'boss': (32, 144)}   # bars of 4 beats, beats per minute
STINGS = ['victory', 'defeat']
# patrol was recorded in A major. One semitone up it shares combat's notes, so the two can blend into each other.
SEMITONES = {'patrol': 1}
PAD = RATE // 10     # MP3 decoders add a little silence at the ends. Repeating the loop there keeps it out of the part that plays.
BLEND = RATE // 40


def read(path, *filters):
    raw = subprocess.run(['ffmpeg', '-v', 'error', *filters, '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-'],
                         input=path if isinstance(path, bytes) else None, capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').reshape(-1, 2)


def shifted(audio, semitones):
    """The loop at another pitch. Shifts three copies in a row and keeps the middle one, whose end is blended into its start."""
    n = len(audio)
    three = np.concatenate([audio] * 3).astype('<f4').tobytes()
    out = read(three, '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-i', '-',
               '-af', f'rubberband=pitch={2 ** (semitones / 12)}:pitchq=quality:channels=together')
    loop = out[n:2 * n].copy()
    mix = np.linspace(0, 1, BLEND, dtype='f4')[:, None]
    loop[-BLEND:] = loop[-BLEND:] * (1 - mix) + out[n - BLEND:n] * mix
    return loop


def main(source):
    target = Path(__file__).resolve().parents[2] / 'assets/music'
    target.mkdir(exist_ok=True)
    for name in [*BARS, *STINGS]:
        audio = read(None, '-i', str(source / f'{name}.flac'))
        if name in BARS:
            bars, bpm = BARS[name]
            length = round(bars * 4 * 60 / bpm * RATE)
            if len(audio) != length:
                sys.exit(f'{name}.flac is {len(audio)} samples long; {bars} bars at {bpm} BPM are {length}')
            if name in SEMITONES:
                audio = shifted(audio, SEMITONES[name])
            audio = np.concatenate([audio[-PAD:], audio, audio[:PAD]])
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-i', '-', '-map_metadata', '-1',
                        '-c:a', 'libmp3lame', '-q:a', '5', str(target / f'{name}.mp3')], input=audio.astype('<f4').tobytes(), check=True)
        print(f'{name}.mp3  {len(audio) / RATE:.3f} s  {(target / f"{name}.mp3").stat().st_size / 1024:.0f} KB')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
