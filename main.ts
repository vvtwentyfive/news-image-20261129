// The World in One Image - Sunday 29 November 2026
// Original procedural news illustration. Node 22, standard library only.
// Draws a 1024x1024 PNG with a hand-rolled encoder + rasterizer + bitmap font.
// Deterministic: no randomness, no clock in the output bytes.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

type RGB = [number, number, number];
const PAPER: RGB = [247, 243, 232];
const INK: RGB = [20, 20, 20];
const NAVY: RGB = [18, 32, 64];
const RED: RGB = [196, 38, 44];
const BLUE: RGB = [28, 84, 168];
const SKY: RGB = [150, 198, 232];
const GOLD: RGB = [232, 168, 32];
const GREEN: RGB = [30, 132, 74];
const TEAL: RGB = [18, 128, 128];
const ORANGE: RGB = [228, 104, 36];
const GREY: RGB = [110, 110, 110];
const LIGHT: RGB = [255, 255, 255];
const CREAM: RGB = [255, 248, 220];
const SAND: RGB = [238, 220, 170];
const PURPLE: RGB = [96, 52, 140];

function setP(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) setP(i, j, c);
}
function strokeRect(x: number, y: number, w: number, h: number, c: RGB, t: number): void {
  fillRect(x, y, w, t, c); fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c); fillRect(x + w - t, y, t, h, c);
}
function circle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    const dx = x - cx, dy = y - cy;
    if (dx * dx + dy * dy <= r * r) setP(x, y, c);
  }
}
function ring(cx: number, cy: number, r: number, c: RGB, t: number): void {
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
    if (d <= r && d >= r - t) setP(x, y, c);
  }
}
function line(x0: number, y0: number, x1: number, y1: number, c: RGB, t: number): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(x0 + ((x1 - x0) * s) / steps);
    const y = Math.round(y0 + ((y1 - y0) * s) / steps);
    for (let dy = 0; dy < t; dy++) for (let dx = 0; dx < t; dx++) setP(x + dx, y + dy, c);
  }
}
function poly(pts: Array<[number, number]>, c: RGB): void {
  let minY = H, maxY = 0;
  for (const p of pts) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        xs.push(Math.round(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])));
      }
    }
    xs.sort((m, n) => m - n);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = xs[k]!; x <= xs[k + 1]!; x++) setP(x, y, c);
  }
}
function roundRect(x: number, y: number, w: number, h: number, r: number, c: RGB): void {
  fillRect(x + r, y, w - 2 * r, h, c);
  fillRect(x, y + r, w, h - 2 * r, c);
  circle(x + r, y + r, r, c); circle(x + w - r - 1, y + r, r, c);
  circle(x + r, y + h - r - 1, r, c); circle(x + w - r - 1, y + h - r - 1, r, c);
}

// ---- 5x7 bitmap font (rows top to bottom, '#' = ink) ----
const FONT: Record<string, string[]> = {
  "A": [".###.","#...#","#...#","#####","#...#","#...#","#...#"],
  "B": ["####.","#...#","#...#","####.","#...#","#...#","####."],
  "C": [".####","#....","#....","#....","#....","#....",".####"],
  "D": ["###..","#..#.","#...#","#...#","#...#","#..#.","###.."],
  "E": ["#####","#....","#....","####.","#....","#....","#####"],
  "F": ["#####","#....","#....","####.","#....","#....","#...."],
  "G": [".####","#....","#....","#.###","#...#","#...#",".###."],
  "H": ["#...#","#...#","#...#","#####","#...#","#...#","#...#"],
  "I": ["#####","..#..","..#..","..#..","..#..","..#..","#####"],
  "J": ["..###","....#","....#","....#","....#","#...#",".###."],
  "K": ["#...#","#..#.","#.#..","##...","#.#..","#..#.","#...#"],
  "L": ["#....","#....","#....","#....","#....","#....","#####"],
  "M": ["#...#","##.##","#.#.#","#.#.#","#...#","#...#","#...#"],
  "N": ["#...#","##..#","#.#.#","#..##","#...#","#...#","#...#"],
  "O": [".###.","#...#","#...#","#...#","#...#","#...#",".###."],
  "P": ["####.","#...#","#...#","####.","#....","#....","#...."],
  "Q": [".###.","#...#","#...#","#...#","#.#.#","#..#.",".##.#"],
  "R": ["####.","#...#","#...#","####.","#.#..","#..#.","#...#"],
  "S": [".####","#....","#....",".###.","....#","....#","####."],
  "T": ["#####","..#..","..#..","..#..","..#..","..#..","..#.."],
  "U": ["#...#","#...#","#...#","#...#","#...#","#...#",".###."],
  "V": ["#...#","#...#","#...#","#...#","#...#",".#.#.","..#.."],
  "W": ["#...#","#...#","#...#","#.#.#","#.#.#","##.##","#...#"],
  "X": ["#...#",".#.#.","..#..","..#..","..#..",".#.#.","#...#"],
  "Y": ["#...#","#...#",".#.#.","..#..","..#..","..#..","..#.."],
  "Z": ["#####","....#","...#.","..#..",".#...","#....","#####"],
  "0": [".###.","#..##","#.#.#","##..#","#...#","#...#",".###."],
  "1": ["..#..",".##..","..#..","..#..","..#..","..#..","#####"],
  "2": [".###.","#...#","....#","...#.","..#..",".#...","#####"],
  "3": ["#####","...#.","..#..","...#.","....#","#...#",".###."],
  "4": ["...#.","..##.",".#.#.","#..#.","#####","...#.","...#."],
  "5": ["#####","#....","####.","....#","....#","#...#",".###."],
  "6": [".###.","#....","#....","####.","#...#","#...#",".###."],
  "7": ["#####","....#","...#.","..#..","..#..","..#..","..#.."],
  "8": [".###.","#...#","#...#",".###.","#...#","#...#",".###."],
  "9": [".###.","#...#","#...#",".####","....#","....#",".###."],
  " ": [".....",".....",".....",".....",".....",".....","....."],
  ".": [".....",".....",".....",".....",".....",".##..",".##.."],
  ",": [".....",".....",".....",".....",".##..",".##..",".#..."],
  ":": [".....",".##..",".##..",".....",".##..",".##..","....."],
  ";": [".....",".##..",".##..",".....",".##..",".##..",".#..."],
  "!": ["..#..","..#..","..#..","..#..","..#..",".....","..#.."],
  "?": [".###.","#...#","....#","...#.","..#..",".....","..#.."],
  "-": [".....",".....",".....","#####",".....",".....","....."],
  "+": [".....","..#..","..#..","#####","..#..","..#..","....."],
  "/": ["....#","...#.","...#.","..#..",".#...",".#...","#...."],
  "%": ["##..#","##.#.","...#.","..#..",".#...",".#.##","#..##"],
  "'": ["..#..","..#..",".#...",".....",".....",".....","....."],
  "(": ["...#.","..#..",".#...",".#...",".#...","..#..","...#."],
  ")": [".#...","..#..","...#.","...#.","...#.","..#..",".#..."],
  "&": [".##..","#..#.","#.#..",".#...","#.#.#","#..#.",".##.#"],
  "*": [".....",".#.#.","..#..","#####","..#..",".#.#.","....."],
  "$": ["..#..",".####","#.#..",".###.","..#.#","####.","..#.."],
};

function textW(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(x: number, y: number, s: string, scale: number, c: RGB): void {
  let cx = x;
  for (const chRaw of s.toUpperCase()) {
    const g = FONT[chRaw] ?? FONT["?"]!;
    for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) {
      if (g[r]![col] === "#") fillRect(cx + col * scale, y + r * scale, scale, scale, c);
    }
    cx += 6 * scale;
  }
}
function drawTextC(cx: number, y: number, s: string, scale: number, c: RGB): void {
  drawText(Math.round(cx - textW(s, scale) / 2), y, s, scale, c);
}
function drawTextR(rx: number, y: number, s: string, scale: number, c: RGB): void {
  drawText(rx - textW(s, scale), y, s, scale, c);
}

// ---- Scene helpers (all original flat illustration) ----
function parliament(x: number, y: number, w: number, h: number): void {
  // sky + sun
  fillRect(x, y, w, h, SKY);
  circle(x + w - 44, y + 36, 22, GOLD);
  // pediment + roof
  poly([[x + 8, y + 58], [x + w / 2, y + 14], [x + w - 8, y + 58]], SAND);
  fillRect(x + 8, y + 58, w - 16, 10, NAVY);
  // columns
  for (let i = 0; i < 6; i++) {
    const cxp = x + 24 + i * ((w - 60) / 5);
    fillRect(Math.round(cxp), y + 72, 14, h - 104, LIGHT);
  }
  fillRect(x + 8, y + h - 32, w - 16, 12, SAND);
  fillRect(x + 4, y + h - 20, w - 8, 8, NAVY);
  // door + steps + ballot tick
  fillRect(x + w / 2 - 14, y + 92, 28, h - 124, NAVY);
  circle(x + w / 2, y + 84, 9, GOLD);
}
function ballotBox(x: number, y: number): void {
  roundRect(x, y, 74, 56, 6, NAVY);
  fillRect(x + 10, y + 8, 54, 6, LIGHT);
  fillRect(x + 22, y - 26, 30, 28, LIGHT);
  strokeRect(x + 22, y - 26, 30, 28, INK, 2);
  line(x + 27, y - 12, x + 33, y - 4, RED, 3);
  line(x + 33, y - 4, x + 47, y - 20, RED, 3);
  drawText(x + 12, y + 24, "VOTE", 2, LIGHT);
}
function barChart(x: number, y: number, rows: Array<[string, number, RGB]>): void {
  const maxV = 186;
  let cy = y;
  for (const [label, v, c] of rows) {
    drawText(x, cy, label, 3, INK);
    const bw = Math.round((v / maxV) * 120);
    fillRect(x + 84, cy, bw, 18, c);
    drawText(x + 88 + bw, cy, String(v), 3, INK);
    cy += 26;
  }
  const mx = x + 84 + Math.round((176 / maxV) * 120);
  line(mx, y - 4, mx, y + rows.length * 26, RED, 3);
  drawText(mx - 24, y + rows.length * 26 + 2, "176", 2, RED);
}
function drone(x: number, y: number, s: number): void {
  fillRect(x, y, 34 * s, 10 * s, INK);
  circle(x + 2 * s, y - 4 * s, 6 * s, GREY);
  circle(x + 32 * s, y - 4 * s, 6 * s, GREY);
  circle(x + 17 * s, y + 5 * s, 4 * s, RED);
  line(x + 4 * s, y + 10 * s, x - 2 * s, y + 18 * s, INK, 2 * s);
  line(x + 30 * s, y + 10 * s, x + 36 * s, y + 18 * s, INK, 2 * s);
}
function oilBarrel(x: number, y: number): void {
  roundRect(x, y, 62, 84, 8, NAVY);
  fillRect(x, y + 18, 62, 6, GOLD);
  fillRect(x, y + 56, 62, 6, GOLD);
  drawText(x + 8, y + 30, "OIL", 3, LIGHT);
  // pumpjack silhouette beside it
  line(x + 78, y + 84, x + 96, y + 30, INK, 5);
  line(x + 96, y + 30, x + 130, y + 42, INK, 5);
  line(x + 130, y + 42, x + 130, y + 62, INK, 4);
  fillRect(x + 118, y + 62, 24, 10, RED);
  fillRect(x + 70, y + 84, 70, 6, INK);
}
function medic(x: number, y: number): void {
  // shield + cross + figure in protective suit (abstract, no gore)
  poly([[x + 30, y], [x + 62, y + 10], [x + 62, y + 44], [x + 30, y + 66], [x, y + 44], [x, y + 10]], TEAL);
  fillRect(x + 25, y + 16, 12, 34, LIGHT);
  fillRect(x + 14, y + 27, 34, 12, LIGHT);
  // suited figure
  circle(x + 108, y + 14, 13, LIGHT);
  strokeRect(x + 95, y + 1, 26, 26, INK, 2);
  fillRect(x + 92, y + 28, 32, 40, GOLD);
  fillRect(x + 92, y + 68, 13, 22, GOLD);
  fillRect(x + 111, y + 68, 13, 22, GOLD);
  fillRect(x + 80, y + 32, 12, 30, GOLD);
  fillRect(x + 124, y + 32, 12, 30, GOLD);
}
function raceCar(x: number, y: number): void {
  // track
  fillRect(x - 6, y + 58, 190, 16, INK);
  for (let i = 0; i < 6; i++) fillRect(x + i * 32, y + 64, 18, 4, LIGHT);
  // car body (original generic open-wheel shape)
  poly([[x, y + 52], [x + 30, y + 30], [x + 90, y + 26], [x + 130, y + 40], [x + 168, y + 48], [x + 168, y + 58], [x, y + 58]], TEAL);
  fillRect(x + 150, y + 18, 10, 28, NAVY);
  fillRect(x + 138, y + 14, 34, 8, NAVY);
  fillRect(x + 4, y + 44, 22, 8, NAVY);
  circle(x + 40, y + 58, 15, INK); circle(x + 40, y + 58, 7, GREY);
  circle(x + 132, y + 58, 15, INK); circle(x + 132, y + 58, 7, GREY);
  circle(x + 78, y + 22, 10, GOLD);
  drawText(x + 58, y + 34, "1", 3, LIGHT);
  // chequer flag
  line(x + 168, y - 6, x + 168, y + 30, INK, 3);
  for (let r = 0; r < 3; r++) for (let cc = 0; cc < 4; cc++) {
    fillRect(x + 171 + cc * 7, y - 6 + r * 7, 7, 7, (r + cc) % 2 === 0 ? INK : LIGHT);
  }
}
function wave(x: number, y: number, w: number, c: RGB): void {
  for (let i = 0; i < w; i++) {
    const yy = y + Math.round(Math.sin(i / 14) * 5);
    fillRect(x + i, yy, 1, 10, c);
  }
}

// ---- Compose the front page ----
fillRect(0, 0, W, H, PAPER);
strokeRect(6, 6, W - 12, H - 12, INK, 4);

// Masthead
fillRect(10, 10, W - 20, 128, NAVY);
drawTextC(W / 2, 22, "THE WORLD IN ONE IMAGE", 6, LIGHT);
fillRect(140, 72, W - 280, 4, GOLD);
drawTextC(W / 2, 86, "SUNDAY 29 NOVEMBER 2026", 5, GOLD);

// Lead panel: Spain election
const leadY = 148, leadH = 322;
fillRect(10, leadY, W - 20, leadH, CREAM);
strokeRect(10, leadY, W - 20, leadH, INK, 3);
fillRect(10, leadY, W - 20, 32, RED);
drawText(22, leadY + 5, "LEAD STORY - POLITICS - MADRID, SPAIN", 3, LIGHT);
parliament(26, leadY + 44, 300, 168);
ballotBox(120, leadY + 232);
drawText(26, leadY + 296, "350 SEATS - 176 TO WIN", 3, NAVY);
drawText(356, leadY + 44, "SPAIN SWINGS", 7, INK);
drawText(356, leadY + 100, "RIGHT", 7, RED);
drawText(356, leadY + 156, "SANCHEZ CONCEDES", 4, NAVY);
drawText(356, leadY + 188, "8 YEARS END - SINCE 2018", 3, INK);
barChart(356, leadY + 218, [["PP", 132, BLUE], ["VOX", 52, GREEN], ["PSOE", 116, RED]]);
drawText(620, leadY + 218, "BLOC 186", 4, INK);
drawText(620, leadY + 252, "TURNOUT", 3, GREY);
drawText(620, leadY + 274, "79.6% HIGH", 3, GREY);
drawText(620, leadY + 296, "SINCE 1982", 3, GREY);

// 2x2 story grid
const gy = leadY + leadH + 8;
const gw = (W - 28) / 2, gh = 188;
function panel(px0: number, py0: number, tag: string, tagC: RGB): void {
  fillRect(px0, py0, gw, gh, LIGHT);
  strokeRect(px0, py0, gw, gh, INK, 3);
  fillRect(px0, py0, gw, 30, tagC);
  drawText(px0 + 10, py0 + 5, tag, 3, LIGHT);
}
panel(10, gy, "CONFLICT - UKRAINE", NAVY);
drone(40, gy + 48, 1); drone(140, gy + 42, 1); drone(240, gy + 50, 1);
drawText(22, gy + 84, "1,246 DRONES", 4, INK);
drawText(330, gy + 84, "OVERNIGHT", 3, GREY);
drawText(22, gy + 118, "RUSSIA SAYS DOWNED", 3, NAVY);
drawText(22, gy + 146, "10+ KILLED IN STRIKES", 3, RED);

panel(18 + gw, gy, "ECONOMY - ENERGY", ORANGE);
oilBarrel(18 + gw + 20, gy + 40);
drawText(18 + gw + 270, gy + 44, "27.16M", 4, ORANGE);
drawText(18 + gw + 270, gy + 74, "BARRELS", 3, GREY);
drawText(18 + gw + 270, gy + 96, "A DAY", 3, GREY);
drawText(18 + gw + 20, gy + 136, "OPEC+ HOLDS", 4, INK);
drawText(18 + gw + 20, gy + 162, "2027 QUOTAS TO JUNE", 3, NAVY);

const gy2 = gy + gh + 8;
panel(10, gy2, "HEALTH - DR CONGO", TEAL);
medic(24, gy2 + 38);
drawText(176, gy2 + 44, "EBOLA", 5, INK);
drawText(176, gy2 + 84, "6,025 DEATHS", 4, RED);
drawText(22, gy2 + 132, "12,254 CASES", 4, NAVY);
drawText(22, gy2 + 160, "8 PROVINCES - SINCE MAY", 3, GREY);

panel(18 + gw, gy2, "SPORT - QATAR GP", PURPLE);
raceCar(18 + gw + 22, gy2 + 42);
drawText(18 + gw + 290, gy2 + 44, "57 LAPS", 3, GREY);
drawText(18 + gw + 20, gy2 + 126, "ANTONELLI WINS", 4, INK);
drawText(18 + gw + 20, gy2 + 154, "10TH WIN - BY 31.4 SEC", 3, PURPLE);

// Ticker strip: more of the day
const ty = gy2 + gh + 8;
fillRect(10, ty, W - 20, 58, NAVY);
drawText(22, ty + 6, "ALSO ON 29 NOV:", 3, GOLD);
drawText(22, ty + 30, "EL NINO FLOODS: PERU + ECUADOR", 3, LIGHT);
drawTextR(W - 22, ty + 30, "HUNGER GAMES $83M", 3, LIGHT);
wave(640, ty + 8, 340, SKY);

// Footer
const fy = ty + 66;
fillRect(10, fy, W - 20, H - fy - 10, INK);
drawTextC(W / 2, fy + 6, "29 NOV 2026 - ONE DAY, ONE IMAGE", 3, GOLD);
drawTextC(W / 2, fy + 28, "SOURCES: REUTERS - THE TIMES - CBS - EURONEWS - BARRONS", 3, LIGHT);
drawTextC(W / 2, fy + 50, "ORIGINAL ILLUSTRATION - DRAWN IN CODE - NO PHOTOS", 3, SKY);

// ---- Hand-rolled PNG encoder ----
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), Buffer.from(data)]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", new Uint8Array(0)),
  ]);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
const png = encodePNG();
writeFileSync(join(outDir, "entry.png"), png);
console.log("entry.png " + png.length + " bytes " + W + "x" + H);
