#!/usr/bin/env python3
"""Generate original, small RGBA Plymouth throbber frames without dependencies."""
import argparse
import math
import struct
import zlib
from pathlib import Path

SIZE = 96
FRAMES = 32
SAMPLES = 3
TAU = 2 * math.pi

def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))

def png(rows):
    return (b"\x89PNG\r\n\x1a\n" +
            chunk(b"IHDR", struct.pack(">IIBBBBB", SIZE, SIZE, 8, 6, 0, 0, 0)) +
            chunk(b"IDAT", zlib.compress(b"".join(b"\0"+row for row in rows), 9)) +
            chunk(b"IEND", b""))

def frame(index):
    """Three soft, rotating, breathing capsules on a transparent background."""
    phase = TAU * index / FRAMES
    dots = []
    for i in range(3):
        angle = phase + i * TAU / 3
        pulse = .5 + .5 * math.sin(phase - i * TAU / 3)
        radius = 4.5 + 3.5 * pulse
        orbit = 24 + 4 * math.cos(phase*2+i*TAU/3)
        dots.append((SIZE/2 + math.cos(angle)*orbit, SIZE/2 + math.sin(angle)*orbit,
                     radius, 0.48 + 0.52 * pulse))
    rows = []
    for y in range(SIZE):
        row = bytearray()
        for x in range(SIZE):
            alpha = 0.0
            for sx in range(SAMPLES):
                for sy in range(SAMPLES):
                    px, py = x+(sx+.5)/SAMPLES, y+(sy+.5)/SAMPLES
                    alpha += max((opacity for cx,cy,r,opacity in dots
                                  if (px-cx)**2+(py-cy)**2 <= r*r), default=0.0)
            a = round(255*alpha/SAMPLES**2)
            row.extend((214,189,247,a) if a else (0,0,0,0))
        rows.append(bytes(row))
    return png(rows)

def generate(directory):
    directory.mkdir(parents=True, exist_ok=True)
    for index in range(FRAMES):
        (directory / f"throbber-{index+1:04d}.png").write_bytes(frame(index))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    generate(parser.parse_args().output)
