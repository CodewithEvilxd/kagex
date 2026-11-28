// Character-cell geometry and vector strokes for box-drawing glyphs. Drawing them as
// shapes keeps lines connected even when the font has no box-drawing characters.

export const CW = 8;
export const CH = 16;
export const BASELINE = 12;

// [0, x, y, w, h] rect · [1, cx, cy, r] disc
export type Prim = [0, number, number, number, number] | [1, number, number, number];

const R = (x: number, y: number, w: number, h: number): Prim => [0, x, y, w, h];

export const BOX: Record<number, Prim[]> = {
  0x2500: [R(0, 7.3, 8, 1.4)], // ─
  0x2502: [R(3.3, 0, 1.4, 16)], // │
  0x250c: [R(3.3, 7.3, 4.7, 1.4), R(3.3, 7.3, 1.4, 8.7)], // ┌
  0x2510: [R(0, 7.3, 4.7, 1.4), R(3.3, 7.3, 1.4, 8.7)], // ┐
  0x2514: [R(3.3, 7.3, 4.7, 1.4), R(3.3, 0, 1.4, 8.7)], // └
  0x2518: [R(0, 7.3, 4.7, 1.4), R(3.3, 0, 1.4, 8.7)], // ┘
  0x252c: [R(0, 7.3, 8, 1.4), R(3.3, 7.3, 1.4, 8.7)], // ┬
  0x2534: [R(0, 7.3, 8, 1.4), R(3.3, 0, 1.4, 8.7)], // ┴
  0x253c: [R(0, 7.3, 8, 1.4), R(3.3, 0, 1.4, 16)], // ┼
};
