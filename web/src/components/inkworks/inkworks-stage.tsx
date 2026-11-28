"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { cn } from "@/lib/utils";
import { clamp01, computeOutlinePx, createInkworksKit, D2R, INK_HEX, mod } from "./inkworks-kit";
import {
  buildKagexCutaway,
  type CalloutDef,
  CAMERA_PRESETS,
  type CameraPresetKey,
  type CutawayApi,
  type CutawayState,
  KAGEX_META,
  KAGEX_PHASES,
} from "./kagex-cutaway";

export type InkworksCalloutInfo = Omit<CalloutDef, "at">;

export type InkworksSnapshot = {
  theta: number;
  phiFocused: number;
  phase: number;
  rate: number;
  focus: number;
  playing: boolean;
  activeCallout: number | null;
  readouts: { label: string; text: string; cls?: "on" | "hot" }[];
};

export type InkworksStageHandle = {
  setPlaying: (playing: boolean) => void;
  stepPhase: (dir: 1 | -1) => void;
  jumpTo: (phiTarget: number, dir?: -1 | 0 | 1) => void;
  setFocus: (index: number) => void;
  setSlow: (divisor: number) => void;
  setInput: (val: number) => void;
  setLayer: (key: string, on: boolean) => void;
  setTheta: (theta: number) => void;
  setPreset: (preset: CameraPresetKey) => void;
  setBurst: (on: boolean) => void;
  triggerPurge: () => void;
  triggerAllow: () => void;
  triggerRunTask: () => void;
  triggerDiffUndo: () => void;
  focusCallout: (n: number | null) => void;
};

type CalloutDom = {
  n: number;
  el: HTMLButtonElement;
  num: HTMLSpanElement;
  line: SVGPolylineElement;
  dot: SVGCircleElement;
  ax: number;
  ay: number;
  ly: number;
};

function softwareGL(renderer: THREE.WebGLRenderer): boolean {
  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  return /swiftshader|llvmpipe|software|basic render/i.test(name);
}

/** Interactive Three.js Inkworks stage with smooth camera fly-to presets, 3D raycast clicking, and de-overlapped callouts. */
export function InkworksStage({
  mode = "embedded",
  showCallouts = true,
  showCasing = true,
  showFlow = true,
  autoOrbit = false,
  className,
  onReady,
  onSnapshot,
  onSelectFocus,
  onSelectCallout,
  onFirewallProbe,
  onWebGLFail,
}: {
  mode?: "embedded" | "sheet" | "figure";
  showCallouts?: boolean;
  showCasing?: boolean;
  showFlow?: boolean;
  autoOrbit?: boolean;
  className?: string;
  onReady?: (handle: InkworksStageHandle) => void;
  onSnapshot?: (snap: InkworksSnapshot) => void;
  onSelectFocus?: (idx: number) => void;
  onSelectCallout?: (info: InkworksCalloutInfo | null) => void;
  onFirewallProbe?: () => void;
  onWebGLFail?: () => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const leadersRef = useRef<SVGSVGElement>(null);
  const calloutsRef = useRef<HTMLDivElement>(null);
  const tagsLayerRef = useRef<HTMLDivElement>(null);

  const handleRef = useRef<InkworksStageHandle | null>(null);
  const callbacksRef = useRef({ onReady, onSnapshot, onSelectFocus, onSelectCallout, onFirewallProbe, onWebGLFail });
  const layersPropRef = useRef({ showCallouts, showCasing, showFlow, autoOrbit });

  useEffect(() => {
    callbacksRef.current = { onReady, onSnapshot, onSelectFocus, onSelectCallout, onFirewallProbe, onWebGLFail };
  }, [onReady, onSnapshot, onSelectFocus, onSelectCallout, onFirewallProbe, onWebGLFail]);

  useEffect(() => {
    layersPropRef.current = { showCallouts, showCasing, showFlow, autoOrbit };
  }, [showCallouts, showCasing, showFlow, autoOrbit]);

  useEffect(() => {
    const h = handleRef.current;
    if (!h) return;
    h.setLayer("callouts", showCallouts);
    h.setLayer("casing", showCasing);
    h.setLayer("flow", showFlow);
    h.setLayer("orbit", autoOrbit);
  }, [autoOrbit, showCallouts, showCasing, showFlow]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const leaders = leadersRef.current;
    const calloutsEl = calloutsRef.current;
    const tagsLayer = tagsLayerRef.current;
    if (!wrap || !canvas || !leaders || !calloutsEl || !tagsLayer) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      callbacksRef.current.onWebGLFail?.();
      return;
    }

    const software = softwareGL(renderer);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    renderer.setPixelRatio(software ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.autoRotateSpeed = 0.65;

    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a96aa, 1.55));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(4, 8, 6);
    scene.add(sun);

    const kit = createInkworksKit();
    const CYCLE = KAGEX_META.cycle;
    const N = KAGEX_META.instances.count;
    const BOUNDS = KAGEX_META.bounds;
    const EPS = CYCLE / 180;

    const state: CutawayState = {
      theta: KAGEX_META.start,
      phi: new Array(N).fill(0),
      playing: !(reduced || software),
      input: KAGEX_META.driver.input,
      rate: KAGEX_META.driver.start,
      slow: KAGEX_META.defaultSpeed,
      focus: 0,
      layers: {
        callouts: layersPropRef.current.showCallouts,
        casing: layersPropRef.current.showCasing,
        flow: layersPropRef.current.showFlow,
        orbit: layersPropRef.current.autoOrbit,
      },
      mech: {
        blockedRequests: 0,
        allowedRequests: 0,
        snapshotHits: 0,
        purgePulse: 0,
        allowPulse: 0,
        diffPulse: 0,
        ingressPulse: 0,
        activeCallout: null,
        burstMode: false,
      },
    };

    let tween: { from: number; to: number; t: number; dur: number } | null = null;
    let activePreset: CameraPresetKey = "iso";
    let camTween: {
      fromPos: THREE.Vector3;
      fromTgt: THREE.Vector3;
      toPos: THREE.Vector3;
      toTgt: THREE.Vector3;
      t: number;
      dur: number;
    } | null = null;

    const phaseOf = (phi: number) => {
      const p = mod(phi, CYCLE);
      let k = 0;
      for (let j = 0; j < BOUNDS.length; j++) if (p >= BOUNDS[j]) k = j;
      return k;
    };
    const phiOf = (i: number, th = state.theta) => mod(th - (KAGEX_META.instances.offset[i] ?? 0), CYCLE);
    const api: CutawayApi = { state, phaseOf, phiOf, bounds: () => BOUNDS, cycle: CYCLE };

    const model = buildKagexCutaway(kit, api);
    scene.add(model.root);

    const V = KAGEX_META.view;
    const TARGET = new THREE.Vector3(...V.target);
    const VIEW_DIR = new THREE.Vector3(...V.dir).normalize();
    controls.target.copy(TARGET);
    controls.minDistance = V.minDist;
    controls.maxDistance = V.maxDist;

    for (let i = 0; i < N; i++) state.phi[i] = phiOf(i);
    model.setLayer("casing", state.layers.casing);
    model.setLayer("flow", state.layers.flow);
    controls.autoRotate = state.layers.orbit;
    model.pose(state.theta, 0, state);

    // ---------- Callout DOM + SVG leaders ----------
    const SVGNS = "http://www.w3.org/2000/svg";
    const callouts: CalloutDom[] = model.callouts.map((c) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className =
        "pointer-events-auto absolute top-0 left-0 flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[6px] font-hand text-[12px] font-bold text-ink transition-opacity duration-200 hover:text-pri-deep";
      const num = document.createElement("span");
      num.className =
        "grid size-[18px] shrink-0 place-items-center rounded-full border-[1.4px] border-ink bg-bg font-mono text-[9.5px] font-bold leading-none text-ink transition-colors";
      num.textContent = String(c.n);
      const nameSpan = document.createElement("span");
      nameSpan.className = "rounded-[4px] bg-bg/92 px-1 py-0.5 leading-none";
      nameSpan.textContent = c.name;
      el.appendChild(num);
      el.appendChild(nameSpan);
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const next = state.mech.activeCallout === c.n ? null : c.n;
        stageHandle.focusCallout(next);
      });
      calloutsEl.appendChild(el);

      const line = document.createElementNS(SVGNS, "polyline");
      line.setAttribute("fill", "none");
      line.setAttribute("stroke", "rgba(29,26,74,0.58)");
      line.setAttribute("stroke-width", "1.1");
      leaders.appendChild(line);

      const dot = document.createElementNS(SVGNS, "circle");
      dot.setAttribute("r", "2.4");
      dot.setAttribute("fill", INK_HEX);
      leaders.appendChild(dot);

      return { n: c.n, el, num, line, dot, ax: 0, ay: 0, ly: 0 };
    });

    const tags: HTMLButtonElement[] = [];
    const tagLines: SVGLineElement[] = [];
    for (let i = 0; i < N; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = KAGEX_META.instances.ids[i];
      btn.className =
        "pointer-events-auto absolute top-0 left-0 cursor-pointer rounded-[5px] border-[1.5px] border-ink bg-bg px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-ink whitespace-nowrap -skew-x-10 transition-colors";
      btn.addEventListener("click", () => {
        stageHandle.setFocus(i);
        callbacksRef.current.onSelectFocus?.(i);
      });
      tagsLayer.appendChild(btn);
      tags.push(btn);

      const ln = document.createElementNS(SVGNS, "line");
      ln.setAttribute("stroke", "rgba(29,26,74,0.48)");
      ln.setAttribute("stroke-width", "1");
      ln.setAttribute("stroke-dasharray", "3 3");
      leaders.appendChild(ln);
      tagLines.push(ln);
    }

    const boxPts: THREE.Vector3[] = [];
    const [bmin, bmax] = V.box;
    for (const x of [bmin[0], bmax[0]]) {
      for (const y of [bmin[1], bmax[1]]) {
        for (const z of [bmin[2], bmax[2]]) boxPts.push(new THREE.Vector3(x, y, z));
      }
    }

    const cv3 = new THREE.Vector3();
    const tv = new THREE.Vector3();
    const toScreen = (v: THREE.Vector3, W: number, H: number): [number, number] => [
      (v.x * 0.5 + 0.5) * W,
      (-v.y * 0.5 + 0.5) * H,
    ];

    let vw = 0;
    let vh = 0;
    let fitDist = 11;
    let lastFit = fitDist;
    const free = { x: 0, y: 0, w: 0, h: 0 };

    function distForPreset(preset: CameraPresetKey): number {
      const vFov = camera.fov * D2R;
      const tanV = Math.tan(vFov / 2) * (free.h / Math.max(1, vh));
      const tanH = Math.tan(vFov / 2) * camera.aspect * (free.w / Math.max(1, vw));
      const base =
        preset !== "iso"
          ? CAMERA_PRESETS[preset].radius
          : vw < 540
            ? V.radiusCompact
            : mode === "figure"
              ? V.radiusFigure
              : CAMERA_PRESETS.iso.radius;
      const d = base / Math.max(0.05, Math.min(tanV, tanH));
      return Math.min(Math.max(d, controls.minDistance + 0.4), controls.maxDistance);
    }

    function layout() {
      if (!wrap) return;
      const r = wrap.getBoundingClientRect();
      vw = Math.max(1, r.width);
      vh = Math.max(1, r.height);
      renderer.setSize(vw, vh, false);
      camera.aspect = vw / vh;

      let fx = 10;
      let fy = 8;
      let fw = vw - 20;
      let fh = vh - 16;

      if (mode === "sheet" && window.innerWidth > 1024) {
        fx = Math.min(vw * 0.27, 360);
        const rx = Math.min(vw * 0.25, 340);
        fw = Math.max(260, vw - fx - rx);
        fy = 84;
        fh = Math.max(200, vh - 190 - fy);
      } else if (mode === "figure") {
        fx = 16;
        fw = Math.max(220, vw - 32);
        fy = 72;
        fh = Math.max(200, vh - 140);
      } else {
        fx = 10;
        fw = Math.max(200, vw - 20);
        fy = 12;
        fh = Math.max(180, vh - 20);
      }

      Object.assign(free, { x: fx, y: fy, w: fw, h: fh });
      const offX = fx + fw / 2 - vw / 2;
      const offY = fy + fh / 2 - vh / 2;
      camera.setViewOffset(vw, vh, -offX, -offY, vw, vh);
      camera.updateProjectionMatrix();

      fitDist = distForPreset(activePreset);
      kit.outlineMat.uniforms.uPx.value = computeOutlinePx(camera.fov, vh, 1.4);
    }

    function placeCalloutsAndTags() {
      if (!vw || !vh) return;
      const show = state.layers.callouts;
      calloutsEl!.style.opacity = show ? "1" : "0";
      leaders!.style.opacity = show ? "1" : "0";

      if (show) {
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const bp of boxPts) {
          cv3.copy(bp).project(camera);
          const [x, y] = toScreen(cv3, vw, vh);
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }

        const compact = vw < 620;
        const shown: { idx: number; item: CalloutDom }[] = [];
        callouts.forEach((item, idx) => {
          item.el.style.opacity = "0";
          item.line.style.opacity = "0";
          item.dot.style.opacity = "0";
          if (compact && !KAGEX_META.compactCallouts.includes(model.callouts[idx].n)) return;
          model.callouts[idx].at(cv3, state);
          cv3.project(camera);
          if (cv3.z >= 1) return;
          [item.ax, item.ay] = toScreen(cv3, vw, vh);
          shown.push({ idx, item });
        });

        shown.sort((a, b) => a.item.ax - b.item.ax);
        const half = Math.ceil(shown.length / 2);
        const sides = { L: shown.slice(0, half), R: shown.slice(half) };
        const gap = compact ? 22 : 25;
        const wL = Math.max(0, ...sides.L.map((s) => s.item.el.offsetWidth));
        const wR = Math.max(0, ...sides.R.map((s) => s.item.el.offsetWidth));
        const fL = compact ? 8 : free.x + 8;
        const fR = compact ? vw - 8 : free.x + free.w - 8;
        const reach = mode === "sheet" ? 18 : 30;
        const colL = Math.max(fL + wL + 4, minX - (compact ? 4 : reach));
        const colR = Math.min(fR - wR - 4, maxX + (compact ? 4 : reach));
        const yTop = free.y + (compact ? 26 : 24);
        const yBot = free.y + free.h - 10;

        for (const [sideKey, list] of Object.entries(sides)) {
          list.sort((a, b) => a.item.ay - b.item.ay);
          let yCursor = -Infinity;
          for (const entry of list) {
            entry.item.ly = Math.max(entry.item.ay, yCursor + gap, yTop);
            yCursor = entry.item.ly;
          }
          const over = yCursor - Math.min(yBot, Math.max(maxY, minY + list.length * gap) + 8);
          if (over > 0) for (const entry of list) entry.item.ly -= over;
          for (let k = list.length - 2; k >= 0; k--) {
            list[k].item.ly = Math.min(list[k].item.ly, list[k + 1].item.ly - gap);
          }
          for (const { item } of list) {
            const left = sideKey === "L";
            const colX = left ? colL : colR;
            const isSel = state.mech.activeCallout === item.n;
            item.el.style.flexDirection = left ? "row-reverse" : "row";
            item.el.style.transform = `translate(${(left ? colX - item.el.offsetWidth : colX).toFixed(1)}px, ${(item.ly - 9).toFixed(1)}px)`;
            item.num.style.backgroundColor = isSel ? "#5a4fd8" : "#ffffff";
            item.num.style.color = isSel ? "#ffffff" : INK_HEX;
            item.num.style.borderColor = isSel ? "#5a4fd8" : INK_HEX;
            item.line.setAttribute("stroke", isSel ? "#5a4fd8" : "rgba(29,26,74,0.58)");
            item.line.setAttribute("stroke-width", isSel ? "1.8" : "1.1");
            item.dot.setAttribute("fill", isSel ? "#5a4fd8" : INK_HEX);
            const elbow = left ? colX + 8 : colX - 8;
            item.line.setAttribute(
              "points",
              `${item.ax.toFixed(1)},${item.ay.toFixed(1)} ${elbow.toFixed(1)},${item.ly.toFixed(1)} ${colX.toFixed(1)},${item.ly.toFixed(1)}`,
            );
            item.dot.setAttribute("cx", item.ax.toFixed(1));
            item.dot.setAttribute("cy", item.ay.toFixed(1));
            item.el.style.opacity = "1";
            item.line.style.opacity = "1";
            item.dot.style.opacity = "1";
          }
        }
      }

      const narrowTags = vw < 460;
      tags.forEach((btn, idx) => {
        const sIdx = phaseOf(state.phi[idx]);
        const phaseColor = KAGEX_PHASES[sIdx]?.color ?? INK_HEX;
        const isFocus = idx === state.focus;
        const visibleTag = state.layers.callouts && (!narrowTags || isFocus);
        btn.style.display = visibleTag ? "" : "none";
        const ln = tagLines[idx];
        if (!visibleTag) {
          ln.style.opacity = "0";
          return;
        }
        btn.style.backgroundColor = isFocus ? phaseColor : "#ffffff";
        btn.style.borderColor = isFocus ? phaseColor : INK_HEX;
        btn.style.color = isFocus ? "#ffffff" : INK_HEX;

        model.tagAnchor(idx, cv3, "above").project(camera);
        const [tx, ty] = toScreen(cv3, vw, vh);
        model.tagAnchor(idx, tv, "point").project(camera);
        const [px, py] = toScreen(tv, vw, vh);
        const bw = Math.max(48, btn.offsetWidth);
        const bh = Math.max(18, btn.offsetHeight);
        const minL = free.x + 8;
        const maxL = Math.max(minL, free.x + free.w - bw - 8);
        const minT = free.y + 8;
        const maxT = Math.max(minT, free.y + free.h - bh - 8);
        const tagLeft = Math.min(Math.max(minL, tx - bw / 2), maxL);
        const tagTop = Math.min(Math.max(minT, ty - bh), maxT);
        btn.style.transform = `translate(${tagLeft.toFixed(1)}px, ${tagTop.toFixed(1)}px) skewX(-10deg)`;
        ln.setAttribute("x1", (tagLeft + bw / 2).toFixed(1));
        ln.setAttribute("y1", (tagTop + bh).toFixed(1));
        ln.setAttribute("x2", px.toFixed(1));
        ln.setAttribute("y2", py.toFixed(1));
        ln.style.opacity = "1";
      });
    }

    // ---------- 3D Raycast Interaction (click blade to focus, click firewall/vault to probe!) ----------
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let downPt: { x: number; y: number } | null = null;
    const onCanvasDown = (e: PointerEvent) => {
      downPt = { x: e.clientX, y: e.clientY };
    };
    const onCanvasUp = (e: PointerEvent) => {
      if (!downPt) return;
      const dist = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
      downPt = null;
      if (dist > 6) return;
      const r = canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hits = ray.intersectObjects(model.root.children, true);
      for (const hit of hits) {
        let obj: THREE.Object3D | null = hit.object;
        while (obj && obj !== model.root) {
          if (typeof obj.userData.podIndex === "number") {
            stageHandle.setFocus(obj.userData.podIndex);
            callbacksRef.current.onSelectFocus?.(obj.userData.podIndex);
            return;
          }
          if (obj.userData.triggerProbe) {
            stageHandle.triggerPurge();
            callbacksRef.current.onFirewallProbe?.();
            return;
          }
          obj = obj.parent;
        }
      }
    };
    canvas.addEventListener("pointerdown", onCanvasDown);
    canvas.addEventListener("pointerup", onCanvasUp);

    function jumpTo(phiTarget: number, dir: -1 | 0 | 1 = 0) {
      const cur = state.phi[state.focus];
      let d = mod(phiTarget - cur, CYCLE);
      if (dir < 0 && d > 0) d -= CYCLE;
      else if (dir === 0 && d > CYCLE / 2) d -= CYCLE;
      tween = {
        from: state.theta,
        to: state.theta + d,
        t: 0,
        dur: Math.min(0.42, 0.2 + (Math.abs(d) / CYCLE) * 0.3),
      };
      state.playing = false;
      emitSnapshot(true);
    }

    const stageHandle: InkworksStageHandle = {
      setPlaying(p) {
        tween = null;
        state.playing = p;
        emitSnapshot(true);
      },
      stepPhase(dir) {
        const phi = state.phi[state.focus];
        const k = phaseOf(phi);
        if (dir > 0) jumpTo(BOUNDS[(k + 1) % BOUNDS.length] + EPS, 1);
        else {
          const into = mod(phi - BOUNDS[k], CYCLE);
          const back = into > CYCLE / 24 ? k : (k - 1 + BOUNDS.length) % BOUNDS.length;
          jumpTo(BOUNDS[back] + EPS, -1);
        }
      },
      jumpTo,
      setFocus(i) {
        state.focus = mod(i, N);
        emitSnapshot(true);
      },
      setSlow(divisor) {
        state.slow = divisor;
        emitSnapshot(true);
      },
      setInput(val) {
        state.input = clamp01(val);
        emitSnapshot(true);
      },
      setLayer(key, on) {
        state.layers[key] = on;
        if (key === "casing" || key === "flow") model.setLayer(key, on);
        if (key === "orbit") controls.autoRotate = on;
        if (!visible) renderOnce();
      },
      setTheta(nextTheta) {
        tween = null;
        state.theta = nextTheta;
        for (let i = 0; i < N; i++) state.phi[i] = phiOf(i);
        model.pose(state.theta, 0, state);
        renderOnce();
        emitSnapshot(true);
      },
      setPreset(presetKey) {
        activePreset = presetKey;
        const spec = CAMERA_PRESETS[presetKey];
        const tgt = new THREE.Vector3(...spec.target);
        const dir = new THREE.Vector3(...spec.dir).normalize();
        const dist = distForPreset(presetKey);
        fitDist = dist;
        lastFit = dist;
        camTween = {
          fromPos: camera.position.clone(),
          fromTgt: controls.target.clone(),
          toPos: tgt.clone().addScaledVector(dir, dist),
          toTgt: tgt,
          t: 0,
          dur: reduced ? 0.01 : 0.65,
        };
      },
      setBurst(on) {
        state.mech.burstMode = on;
        state.input = on ? 0.92 : KAGEX_META.driver.input;
        emitSnapshot(true);
      },
      triggerPurge() {
        state.mech.purgePulse = 1;
        state.mech.allowPulse = 0;
        state.mech.blockedRequests += 1;
        stageHandle.setPreset("firewall");
        jumpTo(215, 0);
      },
      triggerAllow() {
        state.mech.allowPulse = 1;
        state.mech.purgePulse = 0;
        state.mech.allowedRequests += 1;
        stageHandle.setPreset("firewall");
        jumpTo(238, 0);
      },
      triggerRunTask() {
        state.mech.ingressPulse = 1;
        stageHandle.setPreset("blades");
        jumpTo(135, 0);
      },
      triggerDiffUndo() {
        state.mech.diffPulse = 1;
        state.mech.snapshotHits += 1;
        stageHandle.setPreset("iso");
        jumpTo(305, 0);
      },
      focusCallout(n) {
        state.mech.activeCallout = n;
        const found = n ? model.callouts.find((c) => c.n === n) ?? null : null;
        if (found) {
          stageHandle.setPreset(found.cam);
          jumpTo(found.theta, 0);
          const { n: num, name, badge, summary, cam, theta } = found;
          callbacksRef.current.onSelectCallout?.({ n: num, name, badge, summary, cam, theta });
        } else {
          stageHandle.setPreset("iso");
          callbacksRef.current.onSelectCallout?.(null);
        }
        emitSnapshot(true);
      },
    };
    handleRef.current = stageHandle;

    let lastSnapAt = 0;
    function emitSnapshot(force = false) {
      const now = performance.now();
      if (!force && now - lastSnapAt < 75) return;
      lastSnapAt = now;
      const phi = state.phi[state.focus];
      const phase = phaseOf(phi);
      const ctx = { phi, i: state.focus, s: state, phase, api };
      callbacksRef.current.onSnapshot?.({
        theta: state.theta,
        phiFocused: phi,
        phase,
        rate: state.rate,
        focus: state.focus,
        playing: state.playing,
        activeCallout: state.mech.activeCallout,
        readouts: model.readouts.map((r) => {
          const v = r.value(ctx);
          return typeof v === "string" ? { label: r.label, text: v } : { label: r.label, text: v.text, cls: v.cls };
        }),
      });
    }

    function renderOnce() {
      renderer.render(scene, camera);
      placeCalloutsAndTags();
    }

    layout();
    camera.position.copy(TARGET).addScaledVector(VIEW_DIR, fitDist * 1.45);
    lastFit = fitDist;

    let raf = 0;
    let prevTime = performance.now();
    let intro = 0;
    let visible = true;
    const tmpV = new THREE.Vector3();

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      state.rate += (KAGEX_META.driver.target(state.input) - state.rate) * (1 - Math.exp(-dt * KAGEX_META.driver.inertia));

      let forceSnap = false;
      if (tween) {
        tween.t += dt / tween.dur;
        const k = tween.t >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * tween.t);
        state.theta = tween.from + (tween.to - tween.from) * k;
        if (tween.t >= 1) {
          tween = null;
          forceSnap = true;
        }
      } else if (state.playing) {
        state.theta += (KAGEX_META.driver.degPerSec(state.rate) / state.slow) * dt;
      }

      if (camTween) {
        camTween.t += dt / camTween.dur;
        const k = camTween.t >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * camTween.t);
        camera.position.lerpVectors(camTween.fromPos, camTween.toPos, k);
        controls.target.lerpVectors(camTween.fromTgt, camTween.toTgt, k);
        if (camTween.t >= 1) camTween = null;
      }

      for (let i = 0; i < N; i++) state.phi[i] = phiOf(i);
      model.pose(state.theta, dt, state);

      if (intro < 1) {
        intro = Math.min(1, intro + dt / 1.15);
        const e = 1 - Math.pow(1 - intro, 3);
        tmpV.copy(camera.position).sub(controls.target).normalize();
        camera.position.copy(controls.target).addScaledVector(tmpV, fitDist * (1.45 - 0.45 * e));
      } else if (!camTween && Math.abs(fitDist - lastFit) > 0.02) {
        tmpV.copy(camera.position).sub(controls.target).multiplyScalar(fitDist / lastFit);
        camera.position.copy(controls.target).add(tmpV);
      }
      lastFit = fitDist;

      controls.update();
      renderOnce();
      emitSnapshot(forceSnap);
    };

    const start = () => {
      if (raf || !visible || document.hidden) return;
      prevTime = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const ro = new ResizeObserver(() => {
      layout();
      renderOnce();
    });
    ro.observe(wrap);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(wrap);

    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);

    renderOnce();
    emitSnapshot(true);
    callbacksRef.current.onReady?.(stageHandle);
    start();

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("pointerdown", onCanvasDown);
      canvas.removeEventListener("pointerup", onCanvasUp);
      controls.dispose();
      calloutsEl.replaceChildren();
      leaders.replaceChildren();
      tagsLayer.replaceChildren();
      kit.dispose();
      renderer.dispose();
    };
  }, [mode]);

  return (
    <div ref={wrapRef} className={cn("relative h-full w-full select-none", className)}>
      <canvas
        ref={canvasRef}
        aria-label="Interactive 3D cutaway of Kagex MK-IV microVM hypervisor engine"
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
      />
      <svg ref={leadersRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" />
      <div ref={tagsLayerRef} className="pointer-events-none absolute inset-0 overflow-hidden" />
      <div ref={calloutsRef} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" />
    </div>
  );
}
