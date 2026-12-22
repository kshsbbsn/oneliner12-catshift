// One Image: A Cat Working the Night Shift at a Convenience Store
// Pure Node stdlib. Draws a 1024x1024 PNG (supersampled 2x, then downsampled)
// with a hand-written PNG encoder. No external images, fonts or libraries.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const W = 1024, H = 1024, SS = 2, SW = W * SS, SH = H * SS;
type RGBA = [number, number, number, number];
const buf = new Uint8ClampedArray(SW * SH * 4);
const C = (hex: string, a = 255): RGBA => [
  parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16), a,
];
function px(x: number, y: number, c: RGBA) {
  if (x < 0 || y < 0 || x >= SW || y >= SH) return;
  const i = (y * SW + x) * 4, a = c[3] / 255;
  buf[i] = c[0] * a + buf[i] * (1 - a);
  buf[i + 1] = c[1] * a + buf[i + 1] * (1 - a);
  buf[i + 2] = c[2] * a + buf[i + 2] * (1 - a);
  buf[i + 3] = 255;
}
// shape(): fill every supersampled pixel in bbox whose centre (in 1024-space) passes test
function shape(x0: number, y0: number, x1: number, y1: number,
               test: (x: number, y: number) => boolean, c: RGBA) {
  const sx0 = Math.max(0, Math.floor(x0 * SS)), sx1 = Math.min(SW - 1, Math.ceil(x1 * SS));
  const sy0 = Math.max(0, Math.floor(y0 * SS)), sy1 = Math.min(SH - 1, Math.ceil(y1 * SS));
  for (let y = sy0; y <= sy1; y++) for (let x = sx0; x <= sx1; x++)
    if (test((x + 0.5) / SS, (y + 0.5) / SS)) px(x, y, c);
}
const rect = (x: number, y: number, w: number, h: number, c: RGBA) =>
  shape(x, y, x + w, y + h, (a, b) => a >= x && a < x + w && b >= y && b < y + h, c);
function rrect(x: number, y: number, w: number, h: number, r: number, c: RGBA) {
  shape(x, y, x + w, y + h, (a, b) => {
    const dx = Math.max(x + r - a, 0, a - (x + w - r));
    const dy = Math.max(y + r - b, 0, b - (y + h - r));
    return dx * dx + dy * dy <= r * r && a >= x && a <= x + w && b >= y && b <= y + h;
  }, c);
}
const ellipse = (cx: number, cy: number, rx: number, ry: number, c: RGBA) =>
  shape(cx - rx, cy - ry, cx + rx, cy + ry,
    (a, b) => ((a - cx) / rx) ** 2 + ((b - cy) / ry) ** 2 <= 1, c);
const circle = (cx: number, cy: number, r: number, c: RGBA) => ellipse(cx, cy, r, r, c);
function poly(pts: [number, number][], c: RGBA) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  shape(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (a, b) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > b) !== (yj > b) && a < ((xj - xi) * (b - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }, c);
}
function line(x1: number, y1: number, x2: number, y2: number, w: number, c: RGBA) {
  const r = w / 2, dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1;
  shape(Math.min(x1, x2) - r, Math.min(y1, y2) - r, Math.max(x1, x2) + r, Math.max(y1, y2) + r,
    (a, b) => {
      const t = Math.max(0, Math.min(1, ((a - x1) * dx + (b - y1) * dy) / len2));
      const ex = a - (x1 + t * dx), ey = b - (y1 + t * dy);
      return ex * ex + ey * ey <= r * r;
    }, c);
}
// outlined ellipse / rounded rect: dark rim first, fill inset
const oEllipse = (cx: number, cy: number, rx: number, ry: number, fill: RGBA, rim = 7) => {
  ellipse(cx, cy, rx, ry, INK); ellipse(cx, cy, rx - rim, ry - rim, fill);
};
const oRrect = (x: number, y: number, w: number, h: number, r: number, fill: RGBA, rim = 6) => {
  rrect(x, y, w, h, r, INK); rrect(x + rim, y + rim, w - 2 * rim, h - 2 * rim, Math.max(2, r - rim), fill);
};

// ---- tiny 5x7 pixel font (only the glyphs this scene needs) ----
const FONT: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["#####", "...#.", "..#..", "...#.", "....#", "#...#", ".###."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
};
function text(s: string, cx: number, y: number, scale: number, c: RGBA) {
  const w = s.length * 6 * scale - scale;
  let x = cx - w / 2;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] || FONT[" "];
    for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++)
      if (g[r][col] === "#") rect(x + col * scale, y + r * scale, scale, scale, c);
    x += 6 * scale;
  }
}

// ---- palette ----
const INK = C("#23202e");
const WALL = C("#2e6f73"), WALL_D = C("#255a5e"), FLOOR = C("#3a3550");
const CREAM = C("#fff3d6"), ORANGE = C("#f59b3c"), ORANGE_D = C("#d97a24");
const PINK = C("#ff8fab"), TEAL = C("#17b8a6"), RED = C("#e63950");
const YELLOW = C("#ffd23f"), NIGHT = C("#16224d"), GLASS = C("#1d2f66");

// ============================ SCENE ============================
// wall + floor + ceiling light glow
rect(0, 0, W, H, WALL);
for (let i = 0; i < 9; i++) rect(i * 128, 0, 3, 800, C("#2a6569"));
rect(0, 796, W, 228, FLOOR);
rect(0, 796, W, 10, C("#2c2740"));
for (let i = 0; i < 6; i++) line(i * 210 - 60, 1024, i * 170 + 120, 806, 4, C("#463f63"));
ellipse(512, 60, 560, 190, C("#ffe9a8", 46));           // fluorescent glow
rrect(262, 26, 500, 26, 13, C("#e8f6f3"));              // light tube
rrect(262, 26, 500, 26, 13, C("#ffffff", 90));

// ---- left: night window with moon + OPEN neon ----
oRrect(36, 96, 300, 430, 18, GLASS, 10);
rect(178, 106, 12, 410, INK); rect(46, 300, 280, 12, INK);
circle(268, 176, 34, C("#ffeeb0")); circle(252, 164, 30, GLASS);   // crescent moon
for (const [sx, sy, sr] of [[90, 150, 5], [140, 220, 4], [110, 420, 4], [280, 260, 4], [90, 480, 5], [240, 450, 4]] as const)
  circle(sx, sy, sr, C("#ffffff", 220));
poly([[46, 526], [326, 526], [326, 470], [250, 430], [170, 468], [96, 436], [46, 472]], C("#101a3d")); // rooftops
for (const [wx, wy] of [[120, 486], [210, 492], [286, 500]] as const) rect(wx, wy, 14, 18, YELLOW);
ellipse(186, 356, 128, 62, C("#ff5d8f", 70));           // neon glow
oRrect(84, 318, 204, 76, 16, C("#2a1030"), 5);
text("OPEN", 186, 336, 6, C("#ff7aa8"));
// (the OPEN 24H sign on the counter front carries that message)

// ---- right: snack shelves ----
oRrect(700, 96, 288, 470, 16, C("#f4ead2"), 9);
const packCols = ["#e63950", "#ffd23f", "#17b8a6", "#ff8fab", "#4d96ff", "#ff9f45", "#9b5de5", "#00c49a"];
for (let shelf = 0; shelf < 3; shelf++) {
  const sy = 128 + shelf * 148;
  for (let i = 0; i < 4; i++) {
    const px0 = 722 + i * 66, col = C(packCols[(shelf * 4 + i) % packCols.length]);
    // crinkly chip bag: trapezoid body, sealed top/bottom edges
    poly([[px0 + 4, sy], [px0 + 50, sy], [px0 + 56, sy + 96], [px0 - 2, sy + 96]], INK);
    poly([[px0 + 8, sy + 5], [px0 + 46, sy + 5], [px0 + 51, sy + 91], [px0 + 3, sy + 91]], col);
    rect(px0 + 6, sy + 5, 42, 9, C("#000000", 60));      // top seal
    rect(px0 + 4, sy + 82, 46, 9, C("#000000", 60));     // bottom seal
    rect(px0 + 10, sy + 24, 34, 24, C("#ffffff", 210));  // label
    circle(px0 + 27, sy + 64, 12, C("#ffffff", 180));
  }
  rect(712, sy + 104, 264, 14, C("#8a6d4b"));           // shelf board
}
// (shelf sits behind the till, so no label down here)

// ---- wall clock: 3:00 ----
oEllipse(512, 150, 74, 74, CREAM, 9);
for (let i = 0; i < 12; i++) {
  const a = (i / 12) * Math.PI * 2;
  circle(512 + Math.sin(a) * 56, 150 - Math.cos(a) * 56, i % 3 === 0 ? 6 : 3.5, INK);
}
line(512, 150, 512, 102, 9, INK);                       // minute hand up
line(512, 150, 552, 150, 11, RED);                      // hour hand on 3
circle(512, 150, 9, INK);
oRrect(330, 118, 104, 46, 12, C("#20304f"), 4);
text("3 AM", 382, 129, 4, C("#ffe9a8"));

// ============================ THE CAT ============================
const CX = 470;                                          // cat centre x
// tail curling up far left of the body: thin, banded, orange tip (not a paw)
line(CX - 160, 730, CX - 268, 652, 38, INK);
line(CX - 160, 730, CX - 268, 652, 26, ORANGE);
line(CX - 268, 652, CX - 276, 548, 38, INK);
line(CX - 268, 652, CX - 276, 548, 26, ORANGE);
line(CX - 272, 618, CX - 274, 590, 28, ORANGE_D);
line(CX - 275, 566, CX - 276, 540, 28, ORANGE_D);
line(CX - 276, 548, CX - 246, 502, 36, INK);
line(CX - 276, 548, CX - 246, 502, 24, ORANGE);
// body (behind counter, so it runs down past the counter top)
oEllipse(CX, 640, 168, 205, ORANGE, 8);
ellipse(CX, 680, 104, 150, C("#ffe3b3"));               // belly patch
// staff vest: two teal panels + collar
poly([[CX - 160, 520], [CX - 30, 560], [CX - 44, 800], [CX - 150, 800], [CX - 168, 640]], TEAL);
poly([[CX + 160, 520], [CX + 30, 560], [CX + 44, 800], [CX + 150, 800], [CX + 168, 640]], TEAL);
line(CX - 158, 522, CX - 32, 562, 10, INK); line(CX + 158, 522, CX + 32, 562, 10, INK);
line(CX - 44, 800, CX - 34, 562, 8, INK); line(CX + 44, 800, CX + 34, 562, 8, INK);
rect(CX - 152, 700, 62, 14, YELLOW); rect(CX + 90, 700, 62, 14, YELLOW); // reflective stripes
// name tag on the left vest panel (the right paw is busy scanning)
oRrect(CX - 158, 580, 112, 54, 10, C("#ffffff"), 5);
circle(CX - 134, 607, 12, ORANGE);
poly([[CX - 142, 598], [CX - 138, 588], [CX - 130, 596]], ORANGE);
poly([[CX - 128, 596], [CX - 124, 588], [CX - 120, 598]], ORANGE);
text("MISO", CX - 88, 594, 3.6, INK);
// (right panel stays clear: the scanning arm crosses it)

// ears (behind head)
for (const s of [-1, 1]) {
  poly([[CX + s * 62, 300], [CX + s * 168, 168], [CX + s * 188, 330]], INK);
  poly([[CX + s * 74, 292], [CX + s * 158, 196], [CX + s * 172, 318]], ORANGE);
  poly([[CX + s * 96, 288], [CX + s * 148, 222], [CX + s * 156, 306]], PINK);
}
// head
oEllipse(CX, 392, 186, 158, ORANGE, 8);
ellipse(CX, 452, 118, 88, C("#ffe3b3"));                // muzzle / cheeks
// tabby stripes on forehead + cheeks
for (const dx of [-56, 0, 56]) line(CX + dx, 252, CX + dx * 0.8, 300, 15, ORANGE_D);
for (const s of [-1, 1]) {
  line(CX + s * 168, 400, CX + s * 128, 412, 12, ORANGE_D);
  line(CX + s * 164, 448, CX + s * 126, 448, 12, ORANGE_D);
}
// sleepy half-mast eyes: dark almond + heavy lid line + eye bags
for (const s of [-1, 1]) {
  ellipse(CX + s * 74, 390, 30, 23, INK);
  circle(CX + s * 66, 396, 6, C("#ffffff"));
  // heavy sleepy lid covering the top half of the eye
  shape(CX + s * 74 - 34, 356, CX + s * 74 + 34, 388,
    (a, b) => ((a - (CX + s * 74)) / 32) ** 2 + ((b - 390) / 25) ** 2 <= 1 && b < 386, ORANGE);
  line(CX + s * 106, 384, CX + s * 42, 388, 8, INK);          // lid edge
  line(CX + s * 100, 426, CX + s * 48, 430, 6, C("#c46a1e", 170)); // eye bag
}
// nose + flat tired mouth (tiny fang)
poly([[CX - 17, 436], [CX + 17, 436], [CX, 458]], PINK);
line(CX, 458, CX, 472, 6, INK);
line(CX, 472, CX - 34, 480, 7, INK); line(CX, 472, CX + 34, 480, 7, INK);
poly([[CX + 16, 478], [CX + 30, 478], [CX + 22, 498]], C("#ffffff")); // fang
// whiskers
for (const s of [-1, 1]) for (const [dy, ey] of [[-14, -30], [4, 2], [22, 34]] as const)
  line(CX + s * 92, 448 + dy, CX + s * 196, 448 + ey, 5, C("#fff6e0", 235));
// blush
ellipse(CX - 128, 462, 26, 14, C("#ff9e7a", 150));
ellipse(CX + 128, 462, 26, 14, C("#ff9e7a", 150));
// tiny staff cap perched between the ears
poly([[CX - 78, 268], [CX + 78, 268], [CX + 58, 208], [CX - 58, 208]], TEAL);
line(CX - 78, 268, CX + 78, 268, 10, INK);
ellipse(CX, 272, 96, 17, C("#0e8a7c"));                 // brim
circle(CX, 238, 17, YELLOW); text("24", CX, 228, 2.6, INK);

// ============================ COUNTER ============================
// counter body across the bottom
oRrect(28, 742, 968, 262, 22, C("#f7f0dd"), 8);
rect(28, 742, 968, 58, C("#37415e"));                   // counter top / belt
rect(28, 742, 968, 10, C("#59648a"));
for (let i = 0; i < 12; i++) rect(70 + i * 78, 856, 46, 118, C("#eadfc4")); // front panels
rect(28, 838, 968, 8, C("#d8c9a3"));
// conveyor stripes
for (let i = 0; i < 9; i++) line(60 + i * 62, 796, 92 + i * 62, 750, 7, C("#4a5578"));

// ---- till / register right of the cat ----
oRrect(700, 560, 196, 190, 18, C("#dfe6f2"), 8);        // register body
oRrect(716, 584, 164, 84, 12, C("#20304f"), 5);         // screen
text("3.00", 798, 606, 6, C("#7dffb2"));
for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++)
  rrect(724 + i * 42, 682 + r * 22, 32, 15, 4, C(packCols[(r * 4 + i) % packCols.length]));
rect(700, 736, 196, 16, INK);
// receipt curling out of the top, absurdly long
poly([[726, 562], [766, 562], [756, 448], [724, 432], [712, 478]], C("#ffffff"));
line(724, 456, 748, 468, 5, C("#b9c2d4")); line(722, 494, 750, 504, 5, C("#b9c2d4"));
line(724, 530, 754, 538, 5, C("#b9c2d4"));

// ---- scanner pad + the cat's paw pressed on it ----
oRrect(566, 716, 150, 52, 14, C("#2b3350"), 6);
ellipse(641, 742, 52, 15, C("#ff3355", 120));           // red laser glow
ellipse(641, 742, 34, 9, C("#ff5d7a"));
// noodle cup being scanned, tall enough that its barcode shows under the paw
poly([[584, 622], [698, 622], [682, 726], [600, 726]], INK);
poly([[593, 631], [689, 631], [675, 718], [607, 718]], RED);
ellipse(641, 626, 54, 15, CREAM);
rect(600, 648, 82, 16, YELLOW);                          // label band
rect(618, 674, 46, 38, C("#ffffff"));
for (let i = 0; i < 7; i++) rect(622 + i * 6, 678, i % 2 ? 2 : 4, 30, INK); // barcode
// right arm reaching over, paw resting on the cup lid
line(CX + 138, 640, 612, 652, 62, INK);
line(CX + 138, 640, 612, 652, 47, ORANGE);
oEllipse(626, 630, 44, 30, ORANGE, 6);                  // paw on the lid
for (const dx of [-20, 0, 20]) line(626 + dx, 608, 626 + dx, 624, 6, ORANGE_D); // toe lines
// left arm holding a coffee cup (third one tonight)
line(CX - 146, 692, CX - 206, 720, 62, INK);
line(CX - 146, 692, CX - 206, 720, 47, ORANGE);
poly([[CX - 248, 656], [CX - 164, 656], [CX - 176, 762], [CX - 236, 762]], INK);
poly([[CX - 239, 665], [CX - 173, 665], [CX - 183, 754], [CX - 229, 754]], C("#ffffff"));
rect(CX - 234, 700, 56, 30, C("#b07a45"));               // sleeve
ellipse(CX - 206, 660, 40, 11, C("#5b3a22"));           // coffee surface
oEllipse(CX - 168, 716, 30, 36, ORANGE, 6);             // paw gripping the side
for (const dy of [-16, 2, 20]) line(CX - 186, 716 + dy, CX - 168, 716 + dy, 5, ORANGE_D);
// steam wisps
for (const dx of [-16, 12]) {
  line(CX - 206 + dx, 638, CX - 200 + dx, 612, 6, C("#ffffff", 150));
  line(CX - 200 + dx, 612, CX - 208 + dx, 586, 6, C("#ffffff", 105));
  line(CX - 208 + dx, 586, CX - 202 + dx, 562, 6, C("#ffffff", 70));
}
// coins + a dropped fish snack on the counter (the real payment)
for (const [gx, gy] of [[150, 772], [196, 782], [172, 758]] as const) {
  oEllipse(gx, gy, 24, 11, YELLOW, 4);
}
// store sign on the counter front: teal band, fish logo, OPEN 24H
oRrect(272, 872, 480, 104, 20, TEAL, 6);
ellipse(356, 924, 44, 26, C("#ffffff"));
poly([[392, 924], [428, 900], [428, 948]], C("#ffffff"));   // fish tail
circle(336, 916, 6, TEAL);
text("OPEN 24H", 580, 896, 7, C("#ffffff"));

// soft vignette
shape(0, 0, W, H, (a, b) => {
  const d = Math.hypot(a - 512, b - 512) / 724;
  return d > 0.86;
}, C("#10101c", 60));

// ============================ PNG OUT ============================
const raw = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0;
  for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) {
      const i = ((y * SS + dy) * SW + x * SS + dx) * 4;
      r += buf[i]; g += buf[i + 1]; b += buf[i + 2];
    }
    const o = y * (1 + W * 4) + 1 + x * 4, n = SS * SS;
    raw[o] = r / n; raw[o + 1] = g / n; raw[o + 2] = b / n; raw[o + 3] = 255;
  }
}
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (const byte of data) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 6;                               // 8-bit RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
const out = process.env.ENTRY_OUT || "/output/entry.png";
try {
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, png);
} catch {
  writeFileSync("./entry.png", png);
}
console.log(`wrote ${W}x${H} PNG, ${png.length} bytes`);
