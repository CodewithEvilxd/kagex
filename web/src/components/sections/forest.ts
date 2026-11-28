// Full-footer ASCII / pixel pine forest panorama in the light Sakuga VFX palette.
// Taller pines frame left/right horizons while an airy Bayer sky lets "Kagex" breathe cleanly.

export const CELL = 5;
const LEVELS = 6;
const TEXT = LEVELS;
const TEXT_EDGE = LEVELS + 1;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(x: number, y: number) {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

function noise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  return (
    hash(xi, yi) * (1 - u) * (1 - v) +
    hash(xi + 1, yi) * u * (1 - v) +
    hash(xi, yi + 1) * (1 - u) * v +
    hash(xi + 1, yi + 1) * u * v
  );
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

type Layer = { cols: number; rows: number; a: Float32Array };

function layer(cols: number, rows: number): Layer {
  return { cols, rows, a: new Float32Array(cols * rows) };
}

function fill(l: Layer, c: number, r: number, v: number) {
  if (c < 0 || r < 0 || c >= l.cols || r >= l.rows) return;
  const i = r * l.cols + c;
  if (v > l.a[i]) l.a[i] = v;
}

function pine(l: Layer, cx: number, base: number, h: number, w: number, v: number) {
  const top = base - h;
  for (let r = Math.floor(top); r <= base; r++) {
    const p = (r - top) / Math.max(1, h);
    const tier = (p * 5) % 1;
    const width = w * Math.pow(p, 0.85) * (0.58 + tier * 0.42);
    const jag = (noise(r * 0.8, cx) - 0.5) * 1.4;
    for (let c = Math.floor(cx - width - jag); c <= Math.ceil(cx + width + jag); c++) fill(l, c, r, v);
  }
}

export type Forest = { cols: number; rows: number; sky: Float32Array; text: Float32Array; far: Layer; near: Layer };

function lettering(cols: number, rows: number, ground: number, family: string) {
  const c = document.createElement("canvas");
  c.width = cols;
  c.height = rows;
  const g = c.getContext("2d", { willReadFrequently: true });
  const out = new Float32Array(cols * rows);
  if (!g) return out;
  const word = "Kagex";
  g.font = `900 96px ${family}`;
  const m = g.measureText(word);
  const ascent = m.actualBoundingBoxAscent || 68;
  const descent = m.actualBoundingBoxDescent || 18;
  const target = cols * (cols < 110 ? 0.64 : 0.46);
  const size = Math.min((96 * target) / Math.max(1, m.width), (96 * rows * 0.42) / (ascent + descent));
  g.font = `900 ${size}px ${family}`;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.fillStyle = "#fff";
  const y = Math.min(ground - 10 - (descent * size) / 96, rows * 0.72);
  g.fillText(word, cols / 2, y);
  const px = g.getImageData(0, 0, cols, rows).data;
  for (let i = 0; i < out.length; i++) out[i] = px[i * 4 + 3] / 255;
  return out;
}

export function buildForest(width: number, height: number, family = "sans-serif"): Forest {
  const cols = Math.max(24, Math.ceil(width / CELL));
  const rows = Math.max(24, Math.ceil(height / CELL));
  const pad = 14;
  const rand = rng(29);
  const sky = new Float32Array(cols * rows);
  const ground = Math.floor(rows * 0.87);

  for (let r = 0; r < rows; r++) {
    const v = r / rows;
    for (let c = 0; c < cols; c++) {
      const u = c / cols;
      const distEdge = Math.min(u, 1 - u);
      const upperClouds = (1 - smooth(0.05, 0.5, v)) * (noise(c * 0.035, r * 0.07) * 0.48);
      const horizonGlow = smooth(0.14, 0.9, v) * 0.76;
      const sideWarm = (1 - smooth(0, 0.34, distEdge)) * 0.25;
      sky[r * cols + c] = Math.max(0, Math.min(1, upperClouds + horizonGlow + sideWarm));
    }
  }

  const text = lettering(cols, rows, ground, family);

  const far = layer(cols, rows + pad);
  const farPositions = cols < 110 ? [0.05, 0.95] : [0.04, 0.11, 0.19, 0.27, 0.73, 0.81, 0.89, 0.96];
  for (const p of farPositions) {
    pine(far, p * cols, ground + 2, rows * (0.28 + rand() * 0.26), Math.max(2.2, cols * 0.03), 0.65);
  }

  const near = layer(cols, rows + pad);
  const nearPositions = cols < 110 ? [0.02, 0.98] : [0.025, 0.085, 0.155, 0.845, 0.915, 0.975];
  for (const p of nearPositions) {
    pine(near, p * cols, ground + 2, rows * (0.34 + rand() * 0.28), Math.max(2.5, cols * 0.035), 1);
  }
  for (let c = 0; c < cols; c++) {
    const hill = Math.floor(ground + Math.sin(c * 0.1) * 1.1);
    for (let r = hill; r < rows + pad; r++) fill(near, c, r, 1);
  }

  return { cols, rows, sky, text, far, near };
}

export function compose(f: Forest, farShift: number, nearShift: number, t: number, out: Uint8Array) {
  const { cols, rows, sky, text, far, near } = f;
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const drift = t * 0.32;

  for (let r = 0; r < rows; r++) {
    const fr = Math.min(far.rows - 1, Math.max(0, r + Math.round(farShift * 0.55)));
    const nr = Math.min(near.rows - 1, Math.max(0, r + Math.round(nearShift * 0.55)));
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (near.a[nr * cols + c] >= 1) {
        out[i] = TEXT_EDGE;
        continue;
      }

      const m = text[i];
      if (m > 0.34) {
        out[i] = m > 0.72 ? TEXT : TEXT_EDGE;
        continue;
      }

      if (far.a[fr * cols + c] > 0) {
        out[i] = 3;
        continue;
      }

      const wave = noise(c * 0.035 + drift, r * 0.07 - t * 0.1) * 0.25;
      const b = bayer[(r & 3) * 4 + (c & 3)] / 16 - 0.5;
      const v = Math.max(0, Math.min(1, sky[i] * 0.78 + wave));
      out[i] = Math.max(0, Math.min(LEVELS - 1, Math.round((v + b / LEVELS) * (LEVELS - 1))));
    }
  }
}

export function glyphAtlas(dpr: number) {
  const s = CELL * dpr;
  const c = document.createElement("canvas");
  c.width = s * (LEVELS + 2);
  c.height = s;
  const g = c.getContext("2d")!;
  const px = (x: number, y: number, w: number, h: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(Math.round(x * dpr), Math.round(y * dpr), Math.max(1, Math.round(w * dpr)), Math.max(1, Math.round(h * dpr)));
  };
  const at = (i: number) => i * CELL;

  px(at(0), 0, CELL, CELL, "#ffffff");
  px(at(1), 0, CELL, CELL, "#faf9fe");
  px(at(1) + 2, 2, 1, 1, "#e9e7f8");

  px(at(2), 0, CELL, CELL, "#f4f3fc");
  px(at(2) + 2, 2, 1, 1, "#dcdaf0");

  px(at(3), 0, CELL, CELL, "#e8e5f9");
  px(at(3) + 1, 1, 1, 1, "#b8b3ff");

  px(at(4), 0, CELL, CELL, "#cfcbff");
  px(at(4) + 1, 1, 1, 1, "#8f8df7");

  px(at(5), 0, CELL, CELL, "#9a97fb");
  px(at(5) + 1, 1, 1.5, 1.5, "#ff5fa8");

  px(at(TEXT), 0, CELL, CELL, "#5a4fd8");
  px(at(TEXT) + 1, 1, 1, 1, "#ff5fa8");

  px(at(TEXT_EDGE), 0, CELL, CELL, "#1d1a4a");
  return c;
}
