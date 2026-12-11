'use strict';
// Encoder PNG kecil untuk membuat ikon tray (bulan sabit) tanpa file eksternal.
const zlib = require('zlib');

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Ikon bulan sabit + bintang dengan gradien emas-teal. */
function crescentIcon(size = 64) {
  const buf = Buffer.alloc(size * size * 4);
  const S = 4; // supersampling
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let a = 0;
      for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
        const px = (x + (sx + 0.5) / S) / size, py = (y + (sy + 0.5) / S) / size;
        const d1 = Math.hypot(px - 0.46, py - 0.5);
        const d2 = Math.hypot(px - 0.60, py - 0.42);
        let inside = d1 < 0.40 && d2 > 0.33;
        // bintang kecil
        const sxp = px - 0.74, syp = py - 0.36;
        const ang = Math.atan2(syp, sxp), r = Math.hypot(sxp, syp);
        const star = 0.075 * (0.55 + 0.45 * Math.cos(5 * ang));
        if (r < star) inside = true;
        if (inside) a++;
      }
      const alpha = a / (S * S);
      const t = y / size;
      const i = (y * size + x) * 4;
      buf[i] = Math.round(255 * (1 - t) + 120 * t);
      buf[i + 1] = Math.round(214 * (1 - t) + 230 * t);
      buf[i + 2] = Math.round(120 * (1 - t) + 210 * t);
      buf[i + 3] = Math.round(alpha * 255);
    }
  }
  return encodePNG(size, size, buf);
}

module.exports = { encodePNG, crescentIcon };
