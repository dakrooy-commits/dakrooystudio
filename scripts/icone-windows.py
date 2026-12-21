"""Gera assets/icon.ico para o Windows a partir de assets/icon.png.
Tamanhos pequenos em bitmap (BMP): a barra de tarefas e os atalhos não leem PNG nesses tamanhos. Só o 256 vai em PNG."""
import io, struct
from PIL import Image

src = Image.open('assets/icon.png').convert('RGBA')
sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]
blobs = []
for n in sizes:
    im = src.resize((n, n), Image.LANCZOS)
    if n == 256:
        b = io.BytesIO(); im.save(b, 'PNG'); blobs.append(b.getvalue()); continue
    px = im.tobytes('raw', 'BGRA')
    rows = [px[y * n * 4:(y + 1) * n * 4] for y in range(n)][::-1]  # de baixo para cima
    mask_row = ((n + 31) // 32) * 4
    head = struct.pack('<IiiHHIIiiII', 40, n, n * 2, 1, 32, 0, n * n * 4 + mask_row * n, 0, 0, 0, 0)
    blobs.append(head + b''.join(rows) + b'\0' * mask_row * n)
out = struct.pack('<HHH', 0, 1, len(sizes))
off = 6 + 16 * len(sizes)
for n, b in zip(sizes, blobs):
    out += struct.pack('<BBBBHHII', n % 256, n % 256, 0, 0, 1, 32, len(b), off)
    off += len(b)
open('assets/icon.ico', 'wb').write(out + b''.join(blobs))
print('assets/icon.ico', len(out) + sum(map(len, blobs)), 'bytes')
