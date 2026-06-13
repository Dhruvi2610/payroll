// Generates a simple 256x256 PNG icon using pure Node.js (no external deps)
// Run: node electron/generate-icon.js
'use strict';
const fs   = require('fs');
const path = require('path');
const zlib = require('zlib');

const SIZE = 256;

// Build raw RGBA pixel data
const pixels = Buffer.alloc(SIZE * SIZE * 4);

for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const i = (y * SIZE + x) * 4;
    const cx = SIZE / 2, cy = SIZE / 2, r = SIZE / 2;
    const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);

    if (dist > r) {
      // Transparent outside circle
      pixels[i] = pixels[i+1] = pixels[i+2] = pixels[i+3] = 0;
    } else {
      // Gradient: indigo top → purple bottom
      const t = y / SIZE;
      pixels[i]   = Math.round(79  + (124 - 79)  * t); // R
      pixels[i+1] = Math.round(70  + (58  - 70)  * t); // G
      pixels[i+2] = Math.round(229 + (237 - 229) * t); // B
      pixels[i+3] = 255;                                // A

      // White circle ring near edge
      if (dist > r - 8 && dist <= r) {
        pixels[i] = pixels[i+1] = pixels[i+2] = 255;
      }

      // Draw a simple "₹" shape as white pixels in the center
      const lx = x - cx, ly = y - cy;
      // Horizontal bars
      if (Math.abs(ly + 30) < 6 && Math.abs(lx) < 50) { pixels[i]=pixels[i+1]=pixels[i+2]=255; }
      if (Math.abs(ly + 10) < 6 && Math.abs(lx) < 50) { pixels[i]=pixels[i+1]=pixels[i+2]=255; }
      // Vertical bar
      if (Math.abs(lx + 20) < 6 && ly > -50 && ly < 50) { pixels[i]=pixels[i+1]=pixels[i+2]=255; }
      // Diagonal
      if (Math.abs(lx - ly - 10) < 6 && ly > -10 && ly < 50) { pixels[i]=pixels[i+1]=pixels[i+2]=255; }
    }
  }
}

// Build PNG file manually
function crc32(buf) {
  let crc = 0xFFFFFFFF;
  const table = [];
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c;
  }
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const typeB = Buffer.from(type, 'ascii');
  const crcB  = Buffer.alloc(4);
  crcB.writeUInt32BE(crc32(Buffer.concat([typeB, data])));
  return Buffer.concat([len, typeB, data, crcB]);
}

// IHDR
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0); ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA

// IDAT — filter byte 0 (None) before each row
const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0; // filter type None
  pixels.copy(raw, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
}
const compressed = zlib.deflateSync(raw, { level: 6 });

const png = Buffer.concat([
  Buffer.from('89504e470d0a1a0a', 'hex'), // PNG signature
  chunk('IHDR', ihdr),
  chunk('IDAT', compressed),
  chunk('IEND', Buffer.alloc(0)),
]);

const outPath = path.join(__dirname, 'icon.png');
fs.writeFileSync(outPath, png);
console.log('Icon written to', outPath, `(${png.length} bytes)`);
