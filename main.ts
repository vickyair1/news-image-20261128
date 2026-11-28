// THE WORLD — Saturday 28 November 2026, in one image.
// A fresh, self-contained renderer (Node 22 stdlib only): it draws a broadsheet
// front page pixel by pixel with an embedded 5x7 bitmap font and writes a
// deterministic PNG. No network, no randomness, no time, no external files:
// running it twice writes byte-identical output.
//
// Usage: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---------------------------------------------------------------------------
// PNG encoder: 8-bit RGB, no interlace. CRC32 + zlib deflate from stdlib.
// ---------------------------------------------------------------------------

const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  Buffer.from(data).copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), Buffer.from(data)])), 8 + data.length);
  return out;
}

function encodePng(width: number, height: number, rgb: Uint8Array): Buffer {
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 3)] = 0; // filter: none
    raw.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), y * (1 + width * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Canvas: a plain RGB framebuffer with small shape helpers.
// ---------------------------------------------------------------------------

type RGB = [number, number, number];
const PAPER: RGB = [246, 241, 231];
const INK: RGB = [17, 17, 17];
const RED: RGB = [155, 28, 28];
const GREY: RGB = [96, 92, 84];
const RULE: RGB = [150, 144, 132];

class Canvas {
  readonly w: number;
  readonly h: number;
  private buf: Uint8Array;

  constructor(w: number, h: number, bg: RGB) {
    this.w = w;
    this.h = h;
    this.buf = new Uint8Array(w * h * 3);
    this.fill(bg);
  }

  fill(c: RGB): void {
    for (let i = 0; i < this.w * this.h; i++) {
      this.buf[i * 3] = c[0];
      this.buf[i * 3 + 1] = c[1];
      this.buf[i * 3 + 2] = c[2];
    }
  }

  px(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 3;
    this.buf[i] = c[0];
    this.buf[i + 1] = c[1];
    this.buf[i + 2] = c[2];
  }

  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.px(i, j, c);
  }

  hline(x: number, y: number, w: number, t: number, c: RGB): void {
    this.rect(x, y, w, t, c);
  }

  vline(x: number, y: number, h: number, t: number, c: RGB): void {
    this.rect(x, y, t, h, c);
  }

  line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let x = x0;
    let y = y0;
    for (;;) {
      this.px(x, y, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }

  circle(cx: number, cy: number, r: number, c: RGB): void {
    for (let y = -r; y <= r; y++) {
      const half = Math.floor(Math.sqrt(r * r - y * y));
      for (let x = -half; x <= half; x++) this.px(cx + x, cy + y, c);
    }
  }

  ring(cx: number, cy: number, r: number, t: number, c: RGB): void {
    for (let a = 0; a < 360; a++) {
      const rad = (a * Math.PI) / 180;
      for (let k = 0; k < t; k++) {
        this.px(Math.round(cx + (r + k) * Math.cos(rad)), Math.round(cy + (r + k) * Math.sin(rad)), c);
      }
    }
  }

  triangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
    const minX = Math.min(x0, x1, x2);
    const maxX = Math.max(x0, x1, x2);
    const minY = Math.min(y0, y1, y2);
    const maxY = Math.max(y0, y1, y2);
    const sign = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number =>
      (ax - cx) * (by - cy) - (bx - cx) * (ay - cy);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const d1 = sign(x, y, x0, y0, x1, y1);
        const d2 = sign(x, y, x1, y1, x2, y2);
        const d3 = sign(x, y, x2, y2, x0, y0);
        const neg = d1 < 0 || d2 < 0 || d3 < 0;
        const pos = d1 > 0 || d2 > 0 || d3 > 0;
        if (!(neg && pos)) this.px(x, y, c);
      }
    }
  }

  toPng(): Buffer {
    return encodePng(this.w, this.h, this.buf);
  }
}

// ---------------------------------------------------------------------------
// 5x7 bitmap font, drawn fresh for this page. Each glyph is 7 rows of 5 bits.
// Uppercase, lowercase, digits and the punctuation this page needs.
// ---------------------------------------------------------------------------

const FONT: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  a: ['00000', '00000', '01110', '00001', '01111', '10001', '01111'],
  b: ['10000', '10000', '11110', '10001', '10001', '10001', '11110'],
  c: ['00000', '00000', '01110', '10000', '10000', '10001', '01110'],
  d: ['00001', '00001', '01111', '10001', '10001', '10001', '01111'],
  e: ['00000', '00000', '01110', '10001', '11111', '10000', '01110'],
  f: ['00110', '01000', '01000', '11110', '01000', '01000', '01000'],
  g: ['00000', '00000', '01111', '10001', '10001', '01111', '00001'],
  h: ['10000', '10000', '11110', '10001', '10001', '10001', '10001'],
  i: ['00100', '00000', '01100', '00100', '00100', '00100', '01110'],
  j: ['00010', '00000', '00110', '00010', '00010', '10010', '01100'],
  k: ['10000', '10000', '10010', '10100', '11000', '10100', '10010'],
  l: ['01100', '00100', '00100', '00100', '00100', '00100', '01110'],
  m: ['00000', '00000', '11010', '10101', '10101', '10101', '10101'],
  n: ['00000', '00000', '11110', '10001', '10001', '10001', '10001'],
  o: ['00000', '00000', '01110', '10001', '10001', '10001', '01110'],
  p: ['00000', '00000', '11110', '10001', '10001', '11110', '10000'],
  q: ['00000', '00000', '01111', '10001', '10001', '01111', '00001'],
  r: ['00000', '00000', '10110', '11001', '10000', '10000', '10000'],
  s: ['00000', '00000', '01111', '10000', '01110', '00001', '11110'],
  t: ['01000', '01000', '11110', '01000', '01000', '01000', '00110'],
  u: ['00000', '00000', '10001', '10001', '10001', '10011', '01101'],
  v: ['00000', '00000', '10001', '10001', '10001', '01010', '00100'],
  w: ['00000', '00000', '10001', '10101', '10101', '10101', '01010'],
  x: ['00000', '00000', '10001', '01010', '00100', '01010', '10001'],
  y: ['00000', '00000', '10001', '10001', '01111', '00001', '01110'],
  z: ['00000', '00000', '11111', '00010', '00100', '01000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '00100', '01000'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  ';': ['00000', '01100', '01100', '00000', '01100', '00100', '01000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
  '"': ['01010', '01010', '01010', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '$': ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '\u2022': ['00000', '00000', '01100', '01100', '00000', '00000', '00000'],
};

const CHAR_W = 6; // 5 px glyph + 1 px tracking, before scale
const CHAR_H = 7;

function textWidth(text: string, scale: number): number {
  let w = 0;
  for (const ch of text) w += CHAR_W * scale;
  return w === 0 ? 0 : w - scale; // no trailing tracking
}

function drawText(cv: Canvas, text: string, x: number, y: number, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of text) {
    const glyph = FONT[ch] ?? FONT['?']!;
    for (let r = 0; r < 7; r++) {
      const row = glyph[r]!;
      for (let col = 0; col < 5; col++) {
        if (row[col] === '1') cv.rect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += CHAR_W * scale;
  }
}

function drawTextCentered(cv: Canvas, text: string, cx: number, y: number, scale: number, c: RGB): void {
  drawText(cv, text, cx - Math.floor(textWidth(text, scale) / 2), y, scale, c);
}

/** Greedy word wrap: lines of at most maxW px at the given scale. */
function wrap(text: string, maxW: number, scale: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const trial = cur === '' ? word : `${cur} ${word}`;
    if (textWidth(trial, scale) <= maxW || cur === '') {
      cur = trial;
    } else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

/** Draw wrapped text; returns the y just past the last line. */
function drawWrapped(cv: Canvas, text: string, x: number, y: number, maxW: number, scale: number, c: RGB, leading: number): number {
  const lines = wrap(text, maxW, scale);
  for (const line of lines) {
    drawText(cv, line, x, y, scale, c);
    y += CHAR_H * scale + leading;
  }
  return y;
}

function kicker(cv: Canvas, text: string, x: number, y: number, scale: number): void {
  drawText(cv, text, x, y, scale, RED);
}

// ---------------------------------------------------------------------------
// Small geometric icons: one per story, drawn from rectangles, lines and
// circles. No external art.
// ---------------------------------------------------------------------------

function iconBlast(cv: Canvas, x: number, y: number): void {
  // A schoolhouse with a starburst over its roof.
  cv.rect(x + 8, y + 34, 64, 34, INK);
  cv.triangle(x + 2, y + 36, x + 40, y + 12, x + 78, y + 36, INK);
  cv.rect(x + 34, y + 50, 12, 18, PAPER);
  const cx = x + 40;
  const cy = y + 6;
  for (let a = 0; a < 8; a++) {
    const rad = (a * Math.PI) / 4;
    cv.line(Math.round(cx + 8 * Math.cos(rad)), Math.round(cy + 8 * Math.sin(rad)), Math.round(cx + 16 * Math.cos(rad)), Math.round(cy + 16 * Math.sin(rad)), RED);
  }
  cv.circle(cx, cy, 4, RED);
}

function iconBallot(cv: Canvas, x: number, y: number): void {
  // A ballot box with a paper going in and a check mark.
  cv.rect(x + 6, y + 26, 56, 40, INK);
  cv.rect(x + 22, y + 14, 24, 16, PAPER);
  cv.rect(x + 22, y + 14, 24, 16, INK);
  cv.rect(x + 26, y + 18, 16, 8, PAPER);
  cv.line(x + 14, y + 48, x + 24, y + 58, RED);
  cv.line(x + 24, y + 58, x + 46, y + 34, RED);
}

function iconDrone(cv: Canvas, x: number, y: number): void {
  // A quadcopter drone: body, four arms, four rotors.
  cv.rect(x + 28, y + 28, 24, 14, INK);
  cv.line(x + 28, y + 32, x + 10, y + 18, INK);
  cv.line(x + 52, y + 32, x + 70, y + 18, INK);
  cv.line(x + 28, y + 38, x + 10, y + 52, INK);
  cv.line(x + 52, y + 38, x + 70, y + 52, INK);
  cv.circle(x + 8, y + 16, 6, RED);
  cv.circle(x + 72, y + 16, 6, RED);
  cv.circle(x + 8, y + 54, 6, RED);
  cv.circle(x + 72, y + 54, 6, RED);
}

function iconHouseCrack(cv: Canvas, x: number, y: number): void {
  // A house split by a crack.
  cv.rect(x + 10, y + 30, 60, 36, INK);
  cv.triangle(x + 4, y + 32, x + 40, y + 10, x + 76, y + 32, INK);
  cv.line(x + 40, y + 30, x + 34, y + 42, PAPER);
  cv.line(x + 34, y + 42, x + 44, y + 52, PAPER);
  cv.line(x + 44, y + 52, x + 36, y + 66, PAPER);
}

function iconCheck(cv: Canvas, x: number, y: number): void {
  // A ballot check in a ring.
  cv.ring(x + 40, y + 34, 28, 4, INK);
  cv.line(x + 22, y + 34, x + 34, y + 46, RED);
  cv.line(x + 34, y + 46, x + 60, y + 18, RED);
}

function iconCoins(cv: Canvas, x: number, y: number): void {
  // Three stacked coins.
  cv.rect(x + 14, y + 44, 52, 12, INK);
  cv.rect(x + 14, y + 30, 52, 12, INK);
  cv.rect(x + 14, y + 16, 52, 12, INK);
  cv.rect(x + 18, y + 18, 44, 8, PAPER);
  cv.rect(x + 18, y + 32, 44, 8, PAPER);
  cv.rect(x + 18, y + 46, 44, 8, PAPER);
}

function iconGavel(cv: Canvas, x: number, y: number): void {
  // A judge's gavel.
  cv.line(x + 12, y + 58, x + 58, y + 12, INK);
  cv.line(x + 14, y + 60, x + 60, y + 14, INK);
  cv.rect(x + 44, y + 4, 28, 14, INK);
  cv.rect(x + 8, y + 56, 28, 8, INK);
}

function iconHeli(cv: Canvas, x: number, y: number): void {
  // A helicopter: body, tail, rotor.
  cv.circle(x + 30, y + 40, 16, INK);
  cv.rect(x + 42, y + 34, 30, 10, INK);
  cv.line(x + 8, y + 20, x + 56, y + 20, INK);
  cv.line(x + 30, y + 20, x + 30, y + 26, INK);
  cv.line(x + 72, y + 34, x + 72, y + 44, RED);
}

// ---------------------------------------------------------------------------
// Layout: a broadsheet front page, 1024 x 1024.
// ---------------------------------------------------------------------------

const W = 1024;
const H = 1024;
const M = 32; // margin
const CW = W - 2 * M; // 960 content width

function storyBlock(
  cv: Canvas,
  x: number,
  y: number,
  w: number,
  kickerText: string,
  headline: string,
  deck: string,
  headScale: number,
  icon: ((cv: Canvas, x: number, y: number) => void) | null,
): number {
  let cy = y;
  kicker(cv, kickerText, x, cy, 2);
  cy += 14 + 8;
  cy = drawWrapped(cv, headline, x, cy, w, headScale, INK, 4);
  cy += 6;
  cy = drawWrapped(cv, deck, x, cy, w, 2, INK, 3);
  if (icon === null) return cy + 6;
  cy += 10;
  icon(cv, x, cy);
  cy += 72;
  return cy;
}

function drawPage(): Buffer {
  const cv = new Canvas(W, H, PAPER);

  // Masthead.
  cv.hline(M, 24, CW, 2, INK);
  drawTextCentered(cv, 'THE WORLD', W / 2, 36, 9, INK);
  drawText(cv, 'THE DAY IN ONE PAGE', M, 106, 2, GREY);
  const date = 'SATURDAY 28 NOVEMBER 2026';
  drawText(cv, date, W - M - textWidth(date, 2), 106, 2, GREY);
  cv.hline(M, 128, CW, 4, INK);
  cv.hline(M, 136, CW, 2, INK);

  // Lead row: Afghanistan (left, wide) and Taiwan (right).
  let y = 146;
  const leadY = y;
  const leadBottom = storyBlock(
    cv,
    M,
    leadY,
    580,
    'AFGHANISTAN',
    'SCHOOL BLAST KILLS SEVEN IN KUNAR',
    'An explosion at a depot storing mining explosives beside a middle school in Asadabad, Kunar, kills seven pupils and wounds up to 99. Officials blame negligence at the depot.',
    4,
    iconBlast,
  );
  const taiwanBottom = storyBlock(
    cv,
    656,
    leadY,
    336,
    'TAIWAN',
    'TAIWAN VOTES AS CHINA CIRCLES THE ISLAND',
    'The KMT holds Taipei and New Taipei in local elections. Voters also decide on restarting nuclear power as 33 Chinese warplanes and 8 warships circle the island.',
    3,
    iconBallot,
  );
  cv.vline(636, leadY, Math.max(leadBottom, taiwanBottom) - leadY, 2, RULE);
  y = Math.max(leadBottom, taiwanBottom) + 6;
  cv.hline(M, y, CW, 2, INK);
  y += 10;

  // Row 2: Ukraine, Myanmar, Australia.
  const colW = 304;
  const colX = [M, M + colW + 24, M + 2 * (colW + 24)];
  const r2 = [
    storyBlock(cv, colX[0]!, y, colW, 'UKRAINE', 'RUSSIA CLAIMS RECORD 1,246 DRONES DOWNED', 'Moscow claims a record night: 1,246 Ukrainian drones downed. Kyiv says 162 Russian drones came in and offers a Black Sea ceasefire.', 3, null),
    storyBlock(cv, colX[1]!, y, colW, 'MYANMAR', 'AIRSTRIKE HITS WEDDING, ABOUT 20 DEAD', 'Witnesses say a strike on a wedding venue killed about 20 people, including children, in a conflict area.', 3, null),
    storyBlock(cv, colX[2]!, y, colW, 'AUSTRALIA', 'VICTORIA SWINGS: LABOR OUT AFTER 12 YEARS', 'The Liberal-National coalition wins a landslide in the state election, ending 12 years of Labor rule. Jess Wilson is set to become premier.', 3, null),
  ];
  y = Math.max(...r2) + 6;
  cv.hline(M, y, CW, 2, INK);
  y += 10;

  // Row 3: Germany, Kenya, Peru.
  const r3 = [
    storyBlock(cv, colX[0]!, y, colW, 'GERMANY', 'RECORD 556BN-EURO BUDGET PASSES', 'The Bundestag approves the 2027 budget, 317 votes to 260, with 210 billion euros in new borrowing and 12 billion for Ukraine.', 3, null),
    storyBlock(cv, colX[1]!, y, colW, 'KENYA', 'CULT LEADER GUILTY OVER 123 DEATHS', 'Paul Mackenzie is found guilty of the manslaughter of 123 followers he told to fast to death in the Shakahola forest.', 3, null),
    storyBlock(cv, colX[2]!, y, colW, 'PERU', 'EIGHT DIE IN HELICOPTER CRASH', 'An air force helicopter crashes in the remote VRAEM valley during a mission to rescue a military patrol. The pilot is the sole survivor.', 3, null),
  ];
  y = Math.max(...r3) + 6;
  cv.hline(M, y, CW, 2, INK);
  y += 10;

  // Also-today strip.
  kicker(cv, 'ALSO TODAY', M, y, 2);
  y += 14 + 6;
  y = drawWrapped(
    cv,
    'Spain votes on Sunday in a snap election. \u2022 Gaza: an Israeli strike kills two MSF staff. \u2022 The US disables a ship in the Iran blockade.',
    M,
    y,
    CW,
    2,
    INK,
    4,
  );
  y += 8;
  cv.hline(M, y, CW, 2, INK);
  y += 12;
  drawTextCentered(cv, 'All stories happened or were first reported on Saturday 28 November 2026.', W / 2, y, 2, GREY);

  return cv.toPng();
}

function main(): void {
  const png = drawPage();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'entry.png'), png);
  console.log(`wrote entry.png: ${png.length} bytes`);
}

main();
