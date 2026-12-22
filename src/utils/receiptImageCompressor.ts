/**
 * Pure-TypeScript zero-dependency PNG -> Grayscale Baseline JPEG compressor for React Native OTA.
 * Enables Hermes / Android / iOS to shrink multi-megapixel receipt photos rendered via
 * react-native-svg `toDataURL` (8-bit RGBA/RGB PNG) down to ~35-55 KB JPEG (< 75 KB base64)
 * without adding any native modules or Node stdlib dependencies.
 */

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/^data:[^;]+;base64,/, '').replace(/[^A-Za-z0-9+/=]/g, '');
  const lut = new Int16Array(128).fill(-1);
  for (let i = 0; i < 64; i++) lut[B64_CHARS.charCodeAt(i)] = i;
  const pad = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const outLen = ((clean.length * 3) >> 2) - pad;
  const out = new Uint8Array(Math.max(0, outLen));
  let o = 0;
  for (let i = 0; i + 3 < clean.length; i += 4) {
    const a = lut[clean.charCodeAt(i)] ?? 0;
    const b = lut[clean.charCodeAt(i + 1)] ?? 0;
    const c = lut[clean.charCodeAt(i + 2)];
    const d = lut[clean.charCodeAt(i + 3)];
    const triple = (a << 18) | (b << 12) | ((c > 0 ? c : 0) << 6) | (d > 0 ? d : 0);
    if (o < outLen) out[o++] = (triple >> 16) & 0xff;
    if (o < outLen) out[o++] = (triple >> 8) & 0xff;
    if (o < outLen) out[o++] = triple & 0xff;
  }
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < len;
    const has2 = i + 2 < len;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    parts.push(
      B64_CHARS[(n >> 18) & 63],
      B64_CHARS[(n >> 12) & 63],
      has1 ? B64_CHARS[(n >> 6) & 63] : '=',
      has2 ? B64_CHARS[n & 63] : '='
    );
  }
  return parts.join('');
}

// --- Minimal RFC-1951 DEFLATE Inflate (supports stored, fixed, and dynamic Huffman blocks) ---
const LEN_BASE = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31,
  35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258,
];
const LEN_EXTRA = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2,
  3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
];
const DIST_BASE = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193,
  257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577,
];
const DIST_EXTRA = [
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
  7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
];
const CLEN_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

interface HuffTable {
  counts: Int32Array;
  symbols: Int32Array;
}

function buildHuff(lengths: Uint8Array, numSymbols: number): HuffTable {
  const counts = new Int32Array(16);
  for (let i = 0; i < numSymbols; i++) counts[lengths[i]]++;
  counts[0] = 0;
  const offsets = new Int32Array(16);
  let sum = 0;
  for (let len = 1; len <= 15; len++) {
    offsets[len] = sum;
    sum += counts[len];
  }
  const symbols = new Int32Array(numSymbols);
  for (let sym = 0; sym < numSymbols; sym++) {
    const len = lengths[sym];
    if (len !== 0) symbols[offsets[len]++] = sym;
  }
  return { counts, symbols };
}

const FIXED_LIT = (() => {
  const l = new Uint8Array(288);
  for (let i = 0; i <= 143; i++) l[i] = 8;
  for (let i = 144; i <= 255; i++) l[i] = 9;
  for (let i = 256; i <= 279; i++) l[i] = 7;
  for (let i = 280; i <= 287; i++) l[i] = 8;
  return buildHuff(l, 288);
})();

const FIXED_DIST = (() => {
  const l = new Uint8Array(32).fill(5);
  return buildHuff(l, 32);
})();

function inflateZlib(src: Uint8Array, expectedSize: number): Uint8Array {
  // Skip 2-byte zlib header (CMF, FLG)
  let bytePos = 2;
  let bitBuf = 0;
  let bitCnt = 0;

  const bits = (n: number): number => {
    while (bitCnt < n) {
      bitBuf |= (src[bytePos++] ?? 0) << bitCnt;
      bitCnt += 8;
    }
    const val = bitBuf & ((1 << n) - 1);
    bitBuf >>>= n;
    bitCnt -= n;
    return val;
  };

  const decode = (h: HuffTable): number => {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len <= 15; len++) {
      code |= bits(1);
      const count = h.counts[len];
      if (code - count < first) return h.symbols[index + (code - first)];
      index += count;
      first += count;
      first <<= 1;
      code <<= 1;
    }
    throw new Error('Invalid Huffman code');
  };

  let out = new Uint8Array(Math.max(expectedSize, 1024));
  let outPos = 0;
  const ensure = (need: number) => {
    if (outPos + need <= out.length) return;
    let nextLen = out.length * 2;
    while (nextLen < outPos + need) nextLen *= 2;
    const next = new Uint8Array(nextLen);
    next.set(out);
    out = next;
  };

  let bfinal = 0;
  while (!bfinal) {
    bfinal = bits(1);
    const btype = bits(2);
    if (btype === 0) {
      bitBuf = 0;
      bitCnt = 0;
      const len = (src[bytePos] ?? 0) | ((src[bytePos + 1] ?? 0) << 8);
      bytePos += 4;
      ensure(len);
      out.set(src.subarray(bytePos, bytePos + len), outPos);
      bytePos += len;
      outPos += len;
    } else if (btype === 1 || btype === 2) {
      let litHuff = FIXED_LIT;
      let distHuff = FIXED_DIST;
      if (btype === 2) {
        const hlit = bits(5) + 257;
        const hdist = bits(5) + 1;
        const hclen = bits(4) + 4;
        const clenLengths = new Uint8Array(19);
        for (let i = 0; i < hclen; i++) clenLengths[CLEN_ORDER[i]] = bits(3);
        const clenHuff = buildHuff(clenLengths, 19);
        const allLengths = new Uint8Array(hlit + hdist);
        let idx = 0;
        while (idx < hlit + hdist) {
          const sym = decode(clenHuff);
          if (sym < 16) {
            allLengths[idx++] = sym;
          } else if (sym === 16) {
            const rep = bits(2) + 3;
            const prev = allLengths[idx - 1] ?? 0;
            for (let r = 0; r < rep; r++) allLengths[idx++] = prev;
          } else if (sym === 17) {
            idx += bits(3) + 3;
          } else {
            idx += bits(7) + 11;
          }
        }
        litHuff = buildHuff(allLengths.subarray(0, hlit), hlit);
        distHuff = buildHuff(allLengths.subarray(hlit), hdist);
      }

      while (true) {
        const sym = decode(litHuff);
        if (sym === 256) break;
        if (sym < 256) {
          ensure(1);
          out[outPos++] = sym;
        } else {
          const lIdx = sym - 257;
          const length = LEN_BASE[lIdx] + bits(LEN_EXTRA[lIdx]);
          const dSym = decode(distHuff);
          const dist = DIST_BASE[dSym] + bits(DIST_EXTRA[dSym]);
          ensure(length);
          for (let k = 0; k < length; k++) {
            out[outPos] = out[outPos - dist];
            outPos++;
          }
        }
      }
    } else {
      throw new Error('Unsupported DEFLATE block');
    }
  }
  return out.subarray(0, outPos);
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

export function decodePngToGrayscale(pngBytes: Uint8Array): {
  width: number;
  height: number;
  gray: Uint8Array;
} {
  if (pngBytes.length < 33 || pngBytes[0] !== 0x89 || pngBytes[1] !== 0x50) {
    throw new Error('Invalid PNG header');
  }
  const readU32 = (off: number) =>
    ((pngBytes[off] << 24) |
      (pngBytes[off + 1] << 16) |
      (pngBytes[off + 2] << 8) |
      pngBytes[off + 3]) >>>
    0;

  let width = 0;
  let height = 0;
  let colorType = 6;
  const idatChunks: Uint8Array[] = [];
  let idatTotal = 0;
  let pos = 8;

  while (pos + 8 <= pngBytes.length) {
    const len = readU32(pos);
    const type =
      String.fromCharCode(
        pngBytes[pos + 4],
        pngBytes[pos + 5],
        pngBytes[pos + 6],
        pngBytes[pos + 7]
      );
    const dataStart = pos + 8;
    if (type === 'IHDR') {
      width = readU32(dataStart);
      height = readU32(dataStart + 4);
      const bitDepth = pngBytes[dataStart + 8];
      colorType = pngBytes[dataStart + 9];
      const interlace = pngBytes[dataStart + 12];
      if (bitDepth !== 8 || interlace !== 0 || ![0, 2, 4, 6].includes(colorType)) {
        throw new Error(`Unsupported PNG format: depth=${bitDepth} color=${colorType}`);
      }
    } else if (type === 'IDAT') {
      const slice = pngBytes.subarray(dataStart, dataStart + len);
      idatChunks.push(slice);
      idatTotal += slice.length;
    } else if (type === 'IEND') {
      break;
    }
    pos = dataStart + len + 4;
  }

  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : 1;
  const stride = width * bpp;
  const zlibData = new Uint8Array(idatTotal);
  let zOff = 0;
  for (const c of idatChunks) {
    zlibData.set(c, zOff);
    zOff += c.length;
  }

  const raw = inflateZlib(zlibData, height * (stride + 1));
  const prevRow = new Uint8Array(stride);
  const curRow = new Uint8Array(stride);
  const gray = new Uint8Array(width * height);

  let rPos = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[rPos++];
    for (let i = 0; i < stride; i++) {
      const x = raw[rPos++];
      const a = i >= bpp ? curRow[i - bpp] : 0;
      const b = prevRow[i];
      const c = i >= bpp ? prevRow[i - bpp] : 0;
      let val = x;
      if (filter === 1) val = (x + a) & 0xff;
      else if (filter === 2) val = (x + b) & 0xff;
      else if (filter === 3) val = (x + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) val = (x + paeth(a, b, c)) & 0xff;
      curRow[i] = val;
    }
    prevRow.set(curRow);

    const rowOut = y * width;
    if (bpp === 4) {
      for (let px = 0; px < width; px++) {
        const idx = px * 4;
        const alpha = curRow[idx + 3];
        const r = alpha === 255 ? curRow[idx] : ((curRow[idx] * alpha + 255 * (255 - alpha)) / 255) | 0;
        const g =
          alpha === 255 ? curRow[idx + 1] : ((curRow[idx + 1] * alpha + 255 * (255 - alpha)) / 255) | 0;
        const bl =
          alpha === 255 ? curRow[idx + 2] : ((curRow[idx + 2] * alpha + 255 * (255 - alpha)) / 255) | 0;
        gray[rowOut + px] = (77 * r + 150 * g + 29 * bl) >> 8;
      }
    } else if (bpp === 3) {
      for (let px = 0; px < width; px++) {
        const idx = px * 3;
        gray[rowOut + px] = (77 * curRow[idx] + 150 * curRow[idx + 1] + 29 * curRow[idx + 2]) >> 8;
      }
    } else {
      for (let px = 0; px < width; px++) {
        gray[rowOut + px] = curRow[px * bpp];
      }
    }
  }

  return { width, height, gray };
}

// --- Baseline Grayscale (1-component Y) JPEG Encoder (ITU-T T.81) ---
const STD_LUMA_QUANT = [
  16, 11, 10, 16, 24, 40, 51, 61,
  12, 12, 14, 19, 26, 58, 60, 55,
  14, 13, 16, 24, 40, 57, 69, 56,
  14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77,
  24, 35, 55, 64, 81, 104, 113, 92,
  49, 64, 78, 87, 103, 121, 120, 101,
  72, 92, 95, 98, 112, 100, 103, 99,
];

const ZIGZAG = [
  0, 1, 8, 16, 9, 2, 3, 10,
  17, 24, 32, 25, 18, 11, 4, 5,
  12, 19, 26, 33, 40, 48, 41, 34,
  27, 20, 13, 6, 7, 14, 21, 28,
  35, 42, 49, 56, 57, 50, 43, 36,
  29, 22, 15, 23, 30, 37, 44, 51,
  58, 59, 52, 45, 38, 31, 39, 46,
  53, 60, 61, 54, 47, 55, 62, 63,
];

const STD_DC_LUMA_NRCODES = [0, 0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
const STD_DC_LUMA_VALUES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

const STD_AC_LUMA_NRCODES = [0, 0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d];
const STD_AC_LUMA_VALUES = [
  0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07,
  0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1, 0x08, 0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0,
  0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x25, 0x26, 0x27, 0x28,
  0x29, 0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49,
  0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69,
  0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89,
  0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7,
  0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5,
  0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2,
  0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8,
  0xf9, 0xfa,
];

function buildEncodeHuff(nrcodes: number[], values: number[]): Array<[number, number]> {
  const table: Array<[number, number]> = [];
  let pos = 0;
  let code = 0;
  for (let len = 1; len <= 16; len++) {
    for (let i = 0; i < nrcodes[len]; i++) {
      table[values[pos++]] = [code, len];
      code++;
    }
    code <<= 1;
  }
  return table;
}

const DC_HUFF = buildEncodeHuff(STD_DC_LUMA_NRCODES, STD_DC_LUMA_VALUES);
const AC_HUFF = buildEncodeHuff(STD_AC_LUMA_NRCODES, STD_AC_LUMA_VALUES);

const COS_TABLE = (() => {
  const t = new Float64Array(64);
  for (let u = 0; u < 8; u++) {
    const cu = u === 0 ? 1 / Math.SQRT2 : 1;
    for (let x = 0; x < 8; x++) {
      t[u * 8 + x] = 0.5 * cu * Math.cos(((2 * x + 1) * u * Math.PI) / 16);
    }
  }
  return t;
})();

export function encodeGrayscaleJpeg(
  gray: Uint8Array,
  width: number,
  height: number,
  quality = 72
): Uint8Array {
  const q = Math.max(10, Math.min(95, quality));
  const scale = q < 50 ? 5000 / q : 200 - q * 2;
  const quantZig = new Uint8Array(64);
  const invQuant = new Float64Array(64);
  for (let i = 0; i < 64; i++) {
    const qv = Math.max(1, Math.min(255, Math.floor((STD_LUMA_QUANT[i] * scale + 50) / 100)));
    quantZig[i] = qv;
  }
  // Map natural block index -> zigzag quantized divisor
  const quantNatural = new Float64Array(64);
  for (let z = 0; z < 64; z++) {
    quantNatural[ZIGZAG[z]] = quantZig[z];
    invQuant[ZIGZAG[z]] = 1 / quantZig[z];
  }

  const out: number[] = [];
  const pushU16 = (v: number) => {
    out.push((v >> 8) & 0xff, v & 0xff);
  };

  // SOI + APP0 (JFIF)
  out.push(0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00);

  // DQT (table 0, 8-bit, zigzag order)
  out.push(0xff, 0xdb, 0x00, 67, 0x00);
  // Note: STD_LUMA_QUANT is in natural order, write in zigzag order
  for (let z = 0; z < 64; z++) {
    out.push(Math.round(quantNatural[ZIGZAG[z]]));
  }
  // Wait: STD_LUMA_QUANT above is in natural 8x8 order, so quantZig[ZIGZAG[z]] is zigzag! Fix both cleanly:
  out.length -= 64;
  for (let z = 0; z < 64; z++) {
    const natIdx = ZIGZAG[z];
    const qv = Math.max(1, Math.min(255, Math.floor((STD_LUMA_QUANT[natIdx] * scale + 50) / 100)));
    out.push(qv);
    invQuant[natIdx] = 1 / qv;
  }

  // SOF0 (Baseline DCT, 1 component grayscale)
  out.push(0xff, 0xc0, 0x00, 11, 8);
  pushU16(height);
  pushU16(width);
  out.push(1, 1, 0x11, 0);

  // DHT (DC table 0 + AC table 0)
  const writeDht = (tcTh: number, nrcodes: number[], vals: number[]) => {
    out.push(0xff, 0xc4);
    pushU16(2 + 1 + 16 + vals.length);
    out.push(tcTh);
    for (let i = 1; i <= 16; i++) out.push(nrcodes[i]);
    for (let i = 0; i < vals.length; i++) out.push(vals[i]);
  };
  writeDht(0x00, STD_DC_LUMA_NRCODES, STD_DC_LUMA_VALUES);
  writeDht(0x10, STD_AC_LUMA_NRCODES, STD_AC_LUMA_VALUES);

  // SOS
  out.push(0xff, 0xda, 0x00, 8, 1, 1, 0x00, 0x00, 63, 0x00);

  let bitBuf = 0;
  let bitCnt = 0;
  const writeBits = (code: number, len: number) => {
    bitBuf = (bitBuf << len) | (code & ((1 << len) - 1));
    bitCnt += len;
    while (bitCnt >= 8) {
      bitCnt -= 8;
      const b = (bitBuf >> bitCnt) & 0xff;
      out.push(b);
      if (b === 0xff) out.push(0x00);
    }
  };

  const bitLen = (absVal: number): number => {
    let n = 0;
    let v = absVal;
    while (v > 0) {
      v >>= 1;
      n++;
    }
    return n;
  };

  const block = new Float64Array(64);
  const tmp = new Float64Array(64);
  const zz = new Int32Array(64);
  let prevDc = 0;

  for (let by = 0; by < height; by += 8) {
    for (let bx = 0; bx < width; bx += 8) {
      for (let r = 0; r < 8; r++) {
        const sy = Math.min(by + r, height - 1) * width;
        for (let c = 0; c < 8; c++) {
          const sx = Math.min(bx + c, width - 1);
          block[r * 8 + c] = gray[sy + sx] - 128;
        }
      }

      // Separable 2D FDCT: tmp = C * block^T (rows), then dct = C * tmp (cols)
      for (let r = 0; r < 8; r++) {
        const rOff = r * 8;
        for (let u = 0; u < 8; u++) {
          const uOff = u * 8;
          let s = 0;
          for (let x = 0; x < 8; x++) s += COS_TABLE[uOff + x] * block[rOff + x];
          tmp[rOff + u] = s;
        }
      }
      for (let u = 0; u < 8; u++) {
        for (let v = 0; v < 8; v++) {
          const vOff = v * 8;
          let s = 0;
          for (let y = 0; y < 8; y++) s += COS_TABLE[vOff + y] * tmp[y * 8 + u];
          const natIdx = v * 8 + u;
          block[natIdx] = s * invQuant[natIdx];
        }
      }

      for (let z = 0; z < 64; z++) {
        zz[z] = Math.round(block[ZIGZAG[z]]);
      }

      // DC coefficient
      const diff = zz[0] - prevDc;
      prevDc = zz[0];
      if (diff === 0) {
        const [hc, hl] = DC_HUFF[0];
        writeBits(hc, hl);
      } else {
        const absD = Math.abs(diff);
        const cat = bitLen(absD);
        const [hc, hl] = DC_HUFF[cat];
        writeBits(hc, hl);
        writeBits(diff > 0 ? diff : diff - 1 + (1 << cat), cat);
      }

      // AC coefficients
      let end0 = 63;
      while (end0 > 0 && zz[end0] === 0) end0--;
      if (end0 === 0) {
        const [hc, hl] = AC_HUFF[0x00];
        writeBits(hc, hl);
      } else {
        let i = 1;
        while (i <= end0) {
          let zeroRun = 0;
          while (i <= end0 && zz[i] === 0) {
            zeroRun++;
            i++;
          }
          while (zeroRun >= 16) {
            const [hc, hl] = AC_HUFF[0xf0];
            writeBits(hc, hl);
            zeroRun -= 16;
          }
          const ac = zz[i++];
          const absA = Math.abs(ac);
          const cat = bitLen(absA);
          const [hc, hl] = AC_HUFF[(zeroRun << 4) | cat];
          writeBits(hc, hl);
          writeBits(ac > 0 ? ac : ac - 1 + (1 << cat), cat);
        }
        if (end0 < 63) {
          const [hc, hl] = AC_HUFF[0x00];
          writeBits(hc, hl);
        }
      }
    }
  }

  if (bitCnt > 0) {
    writeBits((1 << (8 - bitCnt)) - 1, 8 - bitCnt);
  }

  // EOI
  out.push(0xff, 0xd9);
  return new Uint8Array(out);
}

export function computeReceiptTargetSize(
  srcWidth?: number | null,
  srcHeight?: number | null,
  maxDim = 640
): { width: number; height: number } {
  const w = Number(srcWidth) || 0;
  const h = Number(srcHeight) || 0;
  if (w <= 0 || h <= 0) return { width: 480, height: 640 };
  if (w <= maxDim && h <= maxDim) {
    return { width: Math.max(16, Math.round(w)), height: Math.max(16, Math.round(h)) };
  }
  const ratio = Math.min(maxDim / w, maxDim / h);
  return {
    width: Math.max(16, Math.round(w * ratio)),
    height: Math.max(16, Math.round(h * ratio)),
  };
}

export function encodePngBase64ToGrayscaleJpegBase64(pngBase64: string, quality = 72): string {
  const pngBytes = base64ToBytes(pngBase64);
  const { width, height, gray } = decodePngToGrayscale(pngBytes);
  const jpegBytes = encodeGrayscaleJpeg(gray, width, height, quality);
  return bytesToBase64(jpegBytes);
}
