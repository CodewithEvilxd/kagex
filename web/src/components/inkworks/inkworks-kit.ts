import * as THREE from "three";

export const INK_HEX = "#1d1a4a";
export const INK_NUM = 0x1d1a4a;
export const PAPER_HEX = "#ffffff";

/** Semantic phase hues tuned for Kagex's indigo-lavender & sakuga cel palette. */
export const PHASE_HUES = {
  blue: "#2f7de1",
  ochre: "#d98e04",
  red: "#ff4d8d",
  violet: "#5a4fd8",
  emerald: "#12b886",
  grey: "#7b8494",
} as const;

export const D2R = Math.PI / 180;
export const mod = (a: number, n: number) => ((a % n) + n) % n;
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Three-step nearest-filtered ramp for flat hand-inked drawing cel shading. */
export function createToonRamp(): THREE.DataTexture {
  const data = new Uint8Array([
    162, 162, 162, 255,
    214, 214, 214, 255,
    255, 255, 255, 255,
  ]);
  const ramp = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  ramp.minFilter = THREE.NearestFilter;
  ramp.magFilter = THREE.NearestFilter;
  ramp.generateMipmaps = false;
  ramp.needsUpdate = true;
  return ramp;
}

/** Inverted-hull shader pushing backfaces outward by constant screen-space pixels. */
export function createSilhouetteMaterial(inkColor: number | string = INK_NUM, initialPx = 0.002): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(inkColor) },
      uPx: { value: initialPx },
    },
    vertexShader: /* glsl */ `
      uniform float uPx;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        mv.xyz += n * uPx * max(-mv.z, 0.1);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
    side: THREE.BackSide,
  });
}

export function computeOutlinePx(vFovDeg: number, viewportHeight: number, pxWidth = 1.45): number {
  return ((2 * Math.tan((vFovDeg * D2R) / 2)) / Math.max(1, viewportHeight)) * pxWidth;
}

export type StreamHandle = {
  points: THREE.Points;
  curve: THREE.CatmullRomCurve3;
  mat: THREE.PointsMaterial;
  advance: (deltaFrac: number) => void;
};

export type InkworksKit = {
  THREE: typeof THREE;
  ramp: THREE.DataTexture;
  lineMat: THREE.LineBasicMaterial;
  subtleLineMat: THREE.LineBasicMaterial;
  ghostLine: THREE.LineDashedMaterial;
  ghostFill: THREE.MeshBasicMaterial;
  outlineMat: THREE.ShaderMaterial;
  M: {
    steel: THREE.MeshToonMaterial;
    alloy: THREE.MeshToonMaterial;
    dark: THREE.MeshToonMaterial;
    lavender: THREE.MeshToonMaterial;
    coral: THREE.MeshToonMaterial;
    indigo: THREE.MeshToonMaterial;
    ceramic: THREE.MeshToonMaterial;
    rubber: THREE.MeshToonMaterial;
    glass: THREE.MeshToonMaterial;
    glassPink: THREE.MeshToonMaterial;
  };
  toon: (hex: string | number, extra?: THREE.MeshToonMaterialParameters) => THREE.MeshToonMaterial;
  part: (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    opts?: { edges?: number | false; outline?: boolean },
  ) => THREE.Group;
  ghost: (geo: THREE.BufferGeometry, threshold?: number) => THREE.Group;
  ghostRings: (curve: THREE.CatmullRomCurve3, radius: number, count?: number) => THREE.Group;
  datumGrid: (w: number, d: number, step?: number, y?: number) => THREE.Group;
  springGeometry: (radius?: number, turns?: number, wire?: number) => THREE.BufferGeometry;
  hexRotorGeometry: (radius: number, depth: number, sides?: number, hole?: number) => THREE.BufferGeometry;
  markLine: (len: number, r0: number, color?: number) => THREE.Line;
  inkRing: (radius: number, y?: number, mat?: THREE.LineBasicMaterial, segs?: number) => THREE.LineLoop;
  xCyl: (r: number, len: number, seg?: number, open?: boolean) => THREE.BufferGeometry;
  plaque: (
    title: string,
    sub?: string,
    opts?: { w?: number; h?: number; bg?: string; ink?: string; border?: string; accent?: string },
  ) => THREE.Mesh;
  shadowDisc: (w: number, d: number, y?: number) => THREE.Mesh;
  flash: (size?: number, tint?: "crimson" | "emerald") => THREE.Sprite;
  stream: (
    points: THREE.Vector3[],
    color: string | number,
    opts?: { count?: number; size?: number; parent?: THREE.Object3D | null },
  ) => StreamHandle;
  track: <T extends { dispose: () => void }>(item: T) => T;
  dispose: () => void;
};

function createDotTexture(): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 32;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(16, 16, 13, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFlashTexture(tint: "crimson" | "emerald" = "crimson"): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const x = cv.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  if (tint === "emerald") {
    g.addColorStop(0, "rgba(244,255,250,1)");
    g.addColorStop(0.28, "rgba(18,184,134,0.95)");
    g.addColorStop(0.64, "rgba(90,79,216,0.34)");
    g.addColorStop(1, "rgba(18,184,134,0)");
    x.strokeStyle = "rgba(18,184,134,0.95)";
  } else {
    g.addColorStop(0, "rgba(255,252,240,1)");
    g.addColorStop(0.26, "rgba(255,95,168,0.95)");
    g.addColorStop(0.62, "rgba(90,79,216,0.36)");
    g.addColorStop(1, "rgba(90,79,216,0)");
    x.strokeStyle = "rgba(255,77,141,0.95)";
  }
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  x.lineWidth = 3.5;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const r = k % 2 ? 32 : 58;
    x.beginPath();
    x.moveTo(64, 64);
    x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    x.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Creates shared Inkworks cel-shaded materials, edge lines, silhouette shader, springs, and particles. */
export function createInkworksKit(): InkworksKit {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const ramp = track(createToonRamp());
  const outlineMat = track(createSilhouetteMaterial(INK_NUM, 0.002));
  const lineMat = track(new THREE.LineBasicMaterial({ color: INK_NUM, transparent: true, opacity: 0.9 }));
  const subtleLineMat = track(new THREE.LineBasicMaterial({ color: 0x8f8df7, transparent: true, opacity: 0.35 }));
  const ghostLine = track(
    new THREE.LineDashedMaterial({
      color: INK_NUM,
      transparent: true,
      opacity: 0.4,
      dashSize: 0.1,
      gapSize: 0.075,
    }),
  );
  const ghostFill = track(
    new THREE.MeshBasicMaterial({
      color: 0x8f8df7,
      transparent: true,
      opacity: 0.04,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const toon = (hex: string | number, extra: THREE.MeshToonMaterialParameters = {}) =>
    track(
      new THREE.MeshToonMaterial({
        color: hex,
        gradientMap: ramp,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
        ...extra,
      }),
    );

  const M = {
    steel: toon("#c8c6e4"),
    alloy: toon("#f3f2fd"),
    dark: toon("#8882b8"),
    lavender: toon("#b8b3ff"),
    coral: toon("#ff75b5"),
    indigo: toon("#5a4fd8"),
    ceramic: toon("#ffffff"),
    rubber: toon("#9590bd"),
    glass: toon("#8f8df7", { transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: false }),
    glassPink: toon("#ff5fa8", { transparent: true, opacity: 0.2, depthWrite: false, polygonOffset: false }),
  };

  let flashTexCrimson: THREE.CanvasTexture | null = null;
  let flashTexEmerald: THREE.CanvasTexture | null = null;
  let dotTex: THREE.CanvasTexture | null = null;
  const tmp = new THREE.Vector3();

  function part(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    { edges = 30, outline = true }: { edges?: number | false; outline?: boolean } = {},
  ): THREE.Group {
    track(geo);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, mat));
    if (edges !== false) {
      const edgeGeo = track(new THREE.EdgesGeometry(geo, edges));
      g.add(new THREE.LineSegments(edgeGeo, lineMat));
    }
    if (outline) {
      g.add(new THREE.Mesh(geo, outlineMat));
    }
    return g;
  }

  function ghost(geo: THREE.BufferGeometry, threshold = 30): THREE.Group {
    track(geo);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, ghostFill));
    const edgeGeo = track(new THREE.EdgesGeometry(geo, threshold));
    const lines = new THREE.LineSegments(edgeGeo, ghostLine);
    lines.computeLineDistances();
    g.add(lines);
    return g;
  }

  function ghostRings(curve: THREE.CatmullRomCurve3, radius: number, count = 5): THREE.Group {
    const g = new THREE.Group();
    const frames = curve.computeFrenetFrames(24, false);
    for (let i = 0; i < count; i++) {
      const k = Math.round((i / Math.max(1, count - 1)) * 24);
      const c = curve.getPointAt(k / 24);
      const n = frames.normals[k];
      const b = frames.binormals[k];
      const ring: THREE.Vector3[] = [];
      for (let j = 0; j <= 24; j++) {
        const a = (j / 24) * Math.PI * 2;
        ring.push(c.clone().addScaledVector(n, Math.cos(a) * radius).addScaledVector(b, Math.sin(a) * radius));
      }
      const geo = track(new THREE.BufferGeometry().setFromPoints(ring));
      const line = new THREE.Line(geo, ghostLine);
      line.computeLineDistances();
      g.add(line);
    }
    return g;
  }

  /** Architectural CAD datum floor grid under the 3D cutaway rig. */
  function datumGrid(w: number, d: number, step = 0.65, y = -0.78): THREE.Group {
    const g = new THREE.Group();
    const pts: THREE.Vector3[] = [];
    for (let x = -w / 2; x <= w / 2 + 1e-4; x += step) {
      pts.push(new THREE.Vector3(x, y, -d / 2), new THREE.Vector3(x, y, d / 2));
    }
    for (let z = -d / 2; z <= d / 2 + 1e-4; z += step) {
      pts.push(new THREE.Vector3(-w / 2, y, z), new THREE.Vector3(w / 2, y, z));
    }
    g.add(new THREE.LineSegments(track(new THREE.BufferGeometry().setFromPoints(pts)), subtleLineMat));
    return g;
  }

  /** Coil spring of unit height along +Y (scale.y to compress smoothly). */
  function springGeometry(radius = 0.08, turns = 5, wire = 0.012): THREE.BufferGeometry {
    const pts: THREE.Vector3[] = [];
    const n = turns * 18;
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, k / n, Math.sin(a) * radius));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, wire, 6);
  }

  /** Polygonal rotor extrusion (centered at Z=0, axis along Z). */
  function hexRotorGeometry(radius: number, depth: number, sides = 8, hole = 0.1): THREE.BufferGeometry {
    const s = new THREE.Shape();
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const x = radius * Math.cos(a);
      const y = radius * Math.sin(a);
      if (k === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    if (hole > 0) {
      const h = new THREE.Path();
      h.absarc(0, 0, hole, 0, Math.PI * 2, true);
      s.holes.push(h);
    }
    const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
    geo.translate(0, 0, -depth / 2);
    return geo;
  }

  function markLine(len: number, r0: number, color = 0xff5fa8): THREE.Line {
    const geo = track(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, r0, 0),
        new THREE.Vector3(0, r0 + len, 0),
      ]),
    );
    const mat = track(new THREE.LineBasicMaterial({ color }));
    return new THREE.Line(geo, mat);
  }

  function inkRing(
    radius: number,
    y = 0,
    mat: THREE.LineBasicMaterial = lineMat,
    segs = 48,
  ): THREE.LineLoop {
    const pts = Array.from({ length: segs }, (_, k) => {
      const a = (k / segs) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius);
    });
    return new THREE.LineLoop(track(new THREE.BufferGeometry().setFromPoints(pts)), mat);
  }

  const xCyl = (r: number, len: number, seg = 32, open = false) =>
    new THREE.CylinderGeometry(r, r, len, seg, 1, open).rotateZ(Math.PI / 2);

  /** Crisp 2D-to-3D etched silkscreen nameplate mesh mounted on chassis faces. */
  function plaque(
    title: string,
    sub?: string,
    {
      w = 0.52,
      h = 0.18,
      bg = "#ffffff",
      ink = INK_HEX,
      border = INK_HEX,
      accent = PHASE_HUES.blue,
    }: { w?: number; h?: number; bg?: string; ink?: string; border?: string; accent?: string } = {},
  ): THREE.Mesh {
    const cv = document.createElement("canvas");
    cv.width = 256;
    cv.height = Math.max(64, Math.round((256 * h) / w));
    const ctx = cv.getContext("2d")!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, cv.width - 8, cv.height - 8);
    ctx.fillStyle = accent;
    ctx.fillRect(10, 10, 12, cv.height - 20);
    ctx.fillStyle = ink;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    if (sub) {
      ctx.font = "800 32px ui-monospace, Menlo, monospace";
      ctx.fillText(title, 34, cv.height * 0.36);
      ctx.font = "700 21px ui-monospace, Menlo, monospace";
      ctx.globalAlpha = 0.72;
      ctx.fillText(sub, 34, cv.height * 0.72);
    } else {
      ctx.font = "800 34px ui-monospace, Menlo, monospace";
      ctx.fillText(title, 34, cv.height * 0.52);
    }
    const tex = track(new THREE.CanvasTexture(cv));
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = track(new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    const geo = track(new THREE.PlaneGeometry(w, h));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 3;
    return mesh;
  }

  /** Subtle architectural ground contact shadow anchoring the chassis on the CAD datum grid. */
  function shadowDisc(w: number, d: number, y = -0.778): THREE.Mesh {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const ctx = cv.getContext("2d")!;
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, "rgba(29,26,74,0.16)");
    g.addColorStop(0.55, "rgba(90,79,216,0.08)");
    g.addColorStop(1, "rgba(29,26,74,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = track(new THREE.CanvasTexture(cv));
    const mat = track(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    const geo = track(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = y;
    mesh.renderOrder = 1;
    return mesh;
  }

  function flash(size = 0.001, tint: "crimson" | "emerald" = "crimson"): THREE.Sprite {
    const tex =
      tint === "emerald"
        ? (flashTexEmerald ??= track(createFlashTexture("emerald")))
        : (flashTexCrimson ??= track(createFlashTexture("crimson")));
    const mat = track(
      new THREE.SpriteMaterial({
        map: tex,
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      }),
    );
    const sp = new THREE.Sprite(mat);
    sp.scale.setScalar(size);
    sp.renderOrder = 6;
    return sp;
  }

  function stream(
    points: THREE.Vector3[],
    color: string | number,
    { count = 26, size = 5.5, parent = null }: { count?: number; size?: number; parent?: THREE.Object3D | null } = {},
  ): StreamHandle {
    if (!dotTex) dotTex = track(createDotTexture());
    const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
    const geo = track(
      new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3)),
    );
    const mat = track(
      new THREE.PointsMaterial({
        color,
        size,
        sizeAttenuation: false,
        map: dotTex,
        alphaTest: 0.01,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    const pts = new THREE.Points(geo, mat);
    pts.renderOrder = 4;
    if (parent) parent.add(pts);
    const t = Array.from({ length: count }, (_, k) => (k + Math.random() * 0.65) / count);
    const s: StreamHandle = {
      points: pts,
      curve,
      mat,
      advance(deltaFrac: number) {
        const pos = geo.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k < count; k++) {
          t[k] = mod(t[k] + deltaFrac, 1);
          curve.getPointAt(t[k], tmp);
          pos.setXYZ(k, tmp.x, tmp.y, tmp.z);
        }
        pos.needsUpdate = true;
      },
    };
    s.advance(0);
    return s;
  }

  return {
    THREE,
    ramp,
    lineMat,
    subtleLineMat,
    ghostLine,
    ghostFill,
    outlineMat,
    M,
    toon,
    part,
    ghost,
    ghostRings,
    datumGrid,
    springGeometry,
    hexRotorGeometry,
    markLine,
    inkRing,
    xCyl,
    plaque,
    shadowDisc,
    flash,
    stream,
    track,
    dispose: () => {
      for (let i = disposables.length - 1; i >= 0; i--) {
        disposables[i].dispose();
      }
      disposables.length = 0;
    },
  };
}
