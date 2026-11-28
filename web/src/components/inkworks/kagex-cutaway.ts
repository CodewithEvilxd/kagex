import type * as THREE from "three";
import { clamp01, D2R, mod, PHASE_HUES, smooth, type InkworksKit, type StreamHandle } from "./inkworks-kit";

export type PhaseSpec = {
  name: string;
  nick: string;
  list: string;
  short: string;
  key: string;
  color: string;
  text: string;
};

export type ReadoutResult = string | { text: string; cls?: "on" | "hot" };

export type CutawayState = {
  theta: number;
  phi: number[];
  playing: boolean;
  input: number;
  rate: number;
  slow: number;
  focus: number;
  layers: Record<string, boolean>;
  mech: {
    blockedRequests: number;
    allowedRequests: number;
    snapshotHits: number;
    purgePulse: number;
    allowPulse: number;
    diffPulse: number;
    ingressPulse: number;
    activeCallout: number | null;
    burstMode: boolean;
  };
};

export type CutawayApi = {
  state: CutawayState;
  phaseOf: (phi: number) => number;
  phiOf: (i: number, theta?: number) => number;
  bounds: () => number[];
  cycle: number;
};

export type CalloutDef = {
  n: number;
  name: string;
  cam: CameraPresetKey;
  theta: number;
  badge: string;
  summary: string;
  at: (v: THREE.Vector3, state: CutawayState) => THREE.Vector3;
};

export type ReadoutDef = {
  label: string;
  value: (ctx: { phi: number; i: number; s: CutawayState; phase: number; api: CutawayApi }) => ReadoutResult;
};

export type CameraPresetKey = "iso" | "ingress" | "blades" | "firewall";

export const CAMERA_PRESETS: Record<
  CameraPresetKey,
  { label: string; target: [number, number, number]; dir: [number, number, number]; radius: number }
> = {
  iso: {
    label: "Full Rig",
    target: [0, 1.08, 0],
    dir: [4.9, 3.25, 6.8],
    radius: 3.48,
  },
  ingress: {
    label: "MCP Ingress",
    target: [-0.25, 1.82, 0],
    dir: [3.2, 2.55, 5.4],
    radius: 2.78,
  },
  blades: {
    label: "VM Blades",
    target: [0, 1.0, 0.1],
    dir: [2.2, 1.5, 6.6],
    radius: 2.85,
  },
  firewall: {
    label: "Firewall & Secrets",
    target: [0.05, 0.52, 0.15],
    dir: [3.4, 2.0, 5.6],
    radius: 3.05,
  },
};

const BLADE_X = [-1.52, 0, 1.52] as const;
const BLADE_OFFSET = [0, 120, 240] as const;
const POD_NAMES = ["sbx_7f3", "sbx_2c9", "sbx_e41"] as const;
const CLIENT_X = [-1.62, -0.54, 0.54, 1.62] as const;
const CLIENT_CHIPS: { code: string; proto: string }[] = [
  { code: "AGY", proto: "MCP" },
  { code: "CUR", proto: "MCP" },
  { code: "CLD", proto: "MCP" },
  { code: "CDX", proto: "SDK" },
];

export const KAGEX_CALLOUT_META: Omit<CalloutDef, "at">[] = [
  {
    n: 1,
    name: "Agent MCP Mux",
    cam: "ingress",
    theta: 42,
    badge: "MCP · 11 tools",
    summary: "Antigravity, Cursor, Claude & Codex talk over stdio MCP or REST SDK with bearer auth.",
  },
  {
    n: 2,
    name: "sandboxd Rotor",
    cam: "ingress",
    theta: 56,
    badge: "Unix / Loopback",
    summary: "Host control daemon validates calls and schedules pre-warmed microVMs without cloud hops.",
  },
  {
    n: 3,
    name: "virtio-vsock Coil",
    cam: "blades",
    theta: 118,
    badge: "~32 ms warm attach",
    summary: "Workspace files and tool streams travel directly over vsock — zero bridged LAN interfaces.",
  },
  {
    n: 4,
    name: "Nested dockerd",
    cam: "blades",
    theta: 155,
    badge: "Root inside VM",
    summary: "Agents can run docker compose, buildx, or apt inside each disposable microVM safely.",
  },
  {
    n: 5,
    name: "CoW Blade Tray",
    cam: "blades",
    theta: 168,
    badge: "ext4 overlay",
    summary: "Copy-on-write rootfs snapshots mount instantaneously so parallel agents never clobber edits.",
  },
  {
    n: 6,
    name: "MicroVM Bay",
    cam: "blades",
    theta: 140,
    badge: "VZ / Firecracker",
    summary: "Hardware-virtualized Ubuntu 24.04 kernel boundary (Apple VZ on macOS, KVM on Linux/WSL2).",
  },
  {
    n: 7,
    name: "Ghost Key Enclave",
    cam: "firewall",
    theta: 232,
    badge: "Host RAM Only",
    summary: "Real API tokens stay in host memory; guests only see harmless placeholder strings.",
  },
  {
    n: 8,
    name: "Firewall Shutter",
    cam: "firewall",
    theta: 215,
    badge: "Default Deny",
    summary: "Outbound probes to LAN, localhost, or 169.254.169.254 metadata are dropped immediately.",
  },
  {
    n: 9,
    name: "Allowlist Egress",
    cam: "firewall",
    theta: 238,
    badge: "Header Injection",
    summary: "Only trusted HTTPS destinations (e.g. api.github.com) trigger live placeholder-to-key swap.",
  },
  {
    n: 10,
    name: "Diff / Undo Stack",
    cam: "iso",
    theta: 305,
    badge: "apply / undo",
    summary: "Inspect exact line-by-line overlay diffs on the host and commit cleanly or roll back in 1 click.",
  },
];

export const KAGEX_PHASES: PhaseSpec[] = [
  {
    name: "MCP & HTTP Ingress",
    nick: "connect",
    list: "Connect",
    short: "INGRESS",
    key: "MCP + REST",
    color: PHASE_HUES.blue,
    text: "Antigravity, Cursor, Claude Code, and Codex send tool calls over stdio MCP or SDK HTTP. sandboxd verifies the socket token and queues a clean execution slot.",
  },
  {
    name: "Warm MicroVM Fork",
    nick: "isolate",
    list: "Isolate",
    short: "ISOLATE",
    key: "CoW Warm Pool",
    color: PHASE_HUES.ochre,
    text: "The hypervisor attaches a pre-warmed Ubuntu 24.04 microVM blade over virtio-vsock in ~32 ms and slides a copy-on-write workspace cartridge into isolation.",
  },
  {
    name: "Execute & Firewall Guard",
    nick: "guard",
    list: "Guard",
    short: "FIREWALL",
    key: "Allowlist Egress",
    color: PHASE_HUES.red,
    text: "Agent tools and nested Docker run inside the guest kernel. Outbound packets cross the armor shutter: allowlisted APIs swap host ghost keys, while LAN probes bounce shut.",
  },
  {
    name: "Reversible Diff & Sync",
    nick: "verify",
    list: "Sync",
    short: "DIFF / UNDO",
    key: "Reversible Sync",
    color: PHASE_HUES.violet,
    text: "Overlay edits dock into the staging cassette. Inspect line-by-line workspace diffs on the host and commit cleanly with apply, undo, or snapshot fork.",
  },
];

export const KAGEX_META = {
  id: "kagex",
  fig: "MK-IV",
  caption: "Kagex Hypervisor Plane · Zero-Trust MicroVM Architecture",
  title: "How <em>Kagex</em> shields every agent run",
  lede: "Bespoke 3D cutaway of Kagex's hypervisor blade chassis: agent MCP multiplexers, sliding CoW overlay blades, ghost secret enclave, and spring-loaded egress armor.",
  titleBlock: { title: "Kagex MK-IV Engine", dwg: "KGX-VM-002", scale: "1:1" },
  cycle: 360,
  start: 36,
  bounds: [0, 90, 180, 270],
  instances: { count: 3, label: "Sandbox Blade", short: "SBX", offset: [...BLADE_OFFSET], ids: [...POD_NAMES] },
  speeds: [4, 2, 1] as const,
  defaultSpeed: 2,
  driver: {
    inputLabel: "Agent throughput",
    inputHint: "Controls tool-call rate across parallel microVM blades.",
    input: 0.35,
    start: 42,
    target: (x: number) => 16 + 76 * Math.pow(x, 1.05),
    inputFormat: (x: number) => `${Math.round(16 + 76 * Math.pow(x, 1.05))} ops/m`,
    inertia: 1.8,
    degPerSec: (rate: number) => (rate / 60) * 180,
  },
  gauge: {
    max: 100,
    red: 80,
    minor: 5,
    major: 20,
    label: "VSOCK OPS/M",
    unit: "ops/m",
    value: (s: CutawayState) => s.rate,
    readout: (v: number) => `${Math.round(v)}`,
  },
  plot: {
    label: "Isolation pressure vs cycle progress",
    x: (phi: number) => 0.08 + 0.84 * ((phi >= 360 ? 360 : mod(phi, 360)) / 360),
    y: (phi: number, s: CutawayState) => {
      const p = phi >= 360 ? 359.999 : mod(phi, 360);
      const load = 0.45 + 0.55 * s.input;
      if (p < 90) return (18 + 26 * (p / 90)) * load;
      if (p < 180) return (44 + 42 * smooth(90, 165, p)) * load;
      if (p < 270) return (86 + 18 * Math.sin(((p - 180) / 90) * Math.PI)) * load;
      return (86 - 58 * smooth(270, 355, p)) * load;
    },
    yUnit: "MB/s",
    xTicks: ["0° mcp", "vsock cycle", "360°"],
    yMin: 95,
  },
  chart: {
    label: "Hypervisor blade schedule",
    note: "Drag timeline horizontally to scrub cycle phases · click any sandbox blade (in chart or 3D) to lock focus.",
    markers: [
      { at: 90, kind: "tick" as const },
      { at: 215, kind: "spark" as const },
    ],
  },
  view: {
    target: CAMERA_PRESETS.iso.target,
    dir: CAMERA_PRESETS.iso.dir,
    radius: CAMERA_PRESETS.iso.radius,
    radiusFigure: 3.55,
    radiusCompact: 4.55,
    minDist: 4.5,
    maxDist: 22,
    box: [
      [-2.6, -0.8, -1.4],
      [2.6, 3.2, 1.4],
    ] as [[number, number, number], [number, number, number]],
  },
  compactCallouts: [1, 3, 5, 7, 9],
};

/** Smooth sliding CoW blade travel (0..1) from single driver angle. */
export const bladeTravel = (phi: number) => {
  const p = mod(phi, 360);
  if (p < 90) return 0.18 * smooth(15, 88, p);
  if (p < 180) return 0.18 + 0.82 * smooth(90, 175, p);
  if (p < 270) return 1 - 0.14 * smooth(200, 265, p);
  return 0.86 * (1 - smooth(272, 352, p));
};

/** Builds Kagex's custom MK-IV Hypervisor Rack, Sliding Blades, Ghost Vault & Firewall Armor Shutter. */
export function buildKagexCutaway(kit: InkworksKit, api: CutawayApi) {
  const {
    THREE,
    part,
    ghost,
    ghostRings,
    datumGrid,
    springGeometry,
    hexRotorGeometry,
    plaque,
    shadowDisc,
    M,
    lineMat,
    xCyl,
    markLine,
    inkRing,
    flash,
    stream,
    toon,
  } = kit;
  const root = new THREE.Group();

  const C_IN = new THREE.Color(PHASE_HUES.blue);
  const C_CO = new THREE.Color(PHASE_HUES.ochre);
  const C_PW = new THREE.Color(PHASE_HUES.red);
  const C_SYNC = new THREE.Color(PHASE_HUES.violet);
  const tmpColor = new THREE.Color();

  // Architectural datum floor grid + ground AO shadow + beveled hypervisor plinth
  root.add(datumGrid(6.2, 3.6, 0.62, -0.78));
  root.add(shadowDisc(5.9, 3.05, -0.778));
  const plinth = part(new THREE.BoxGeometry(5.1, 0.14, 2.35), M.alloy);
  plinth.position.set(0, -0.71, 0);
  root.add(plinth);

  // ---------- Layer 1: Architectural Cutaway Hypervisor Chassis (Host Cage) ----------
  const casing = new THREE.Group();
  root.add(casing);
  const outerRack = ghost(new THREE.BoxGeometry(5.05, 3.65, 2.3));
  outerRack.position.set(0, 1.18, 0);
  casing.add(outerRack);

  // Dashed corner structural pillars inside Host Cage
  for (const px of [-2.42, 2.42]) {
    for (const pz of [-1.05, 1.05]) {
      const col = ghost(new THREE.BoxGeometry(0.14, 3.55, 0.14));
      col.position.set(px, 1.18, pz);
      casing.add(col);
    }
  }

  // ---------- Layer 2: Agent Input Cartridges + kagex-mcp Mux + sandboxd Rotor ----------
  const ingressDeck = new THREE.Group();
  root.add(ingressDeck);

  // Four IDE Client Cartridges along the top bridge (AGY, CUR, CLD, CDX) with silkscreened plaques
  const clientTaps = CLIENT_X.map((cx, i) => {
    const tap = new THREE.Group();
    tap.position.set(cx, 2.86, -0.25);
    tap.add(part(new THREE.BoxGeometry(0.7, 0.22, 0.44), i === 0 ? M.lavender : M.steel));
    const chip = CLIENT_CHIPS[i] ?? { code: "SDK", proto: "RPC" };
    const topLabel = plaque(chip.code, chip.proto, {
      w: 0.62,
      h: 0.36,
      bg: i === 0 ? "#f4f3fc" : "#ffffff",
      accent: i === 0 ? PHASE_HUES.violet : PHASE_HUES.blue,
    });
    topLabel.rotation.x = -Math.PI / 2;
    topLabel.position.y = 0.114;
    tap.add(topLabel);
    ingressDeck.add(tap);

    const feed = part(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 12), M.glass, { edges: false, outline: false });
    feed.position.set(cx, 2.66, -0.25);
    ingressDeck.add(feed);
    return tap;
  });

  // Translucent MCP stdio mux manifold + dashed wireframe rings
  const mcpManifold = part(xCyl(0.17, 4.15, 24, true), M.glass, { edges: false, outline: false });
  mcpManifold.position.set(0, 2.48, -0.25);
  ingressDeck.add(mcpManifold);
  ingressDeck.add(
    ghostRings(
      new THREE.CatmullRomCurve3([new THREE.Vector3(-2.0, 2.48, -0.25), new THREE.Vector3(2.0, 2.48, -0.25)]),
      0.17,
      5,
    ),
  );

  // Octagonal sandboxd Scheduler Rotor on left + articulated cam linkage arm + vsock coil
  const schedulerRotor = new THREE.Group();
  schedulerRotor.position.set(-2.02, 2.08, 0.42);
  root.add(schedulerRotor);
  schedulerRotor.add(part(hexRotorGeometry(0.32, 0.16, 8, 0.09), M.lavender));
  schedulerRotor.add(part(new THREE.CylinderGeometry(0.08, 0.08, 0.24, 16).rotateX(Math.PI / 2), M.dark));
  const rotorMark = markLine(0.24, 0.07, 0xff5fa8);
  rotorMark.position.z = 0.095;
  schedulerRotor.add(rotorMark);

  // Articulated scheduler drive linkage transferring rotation to control plane bar
  const rotorLink = part(new THREE.BoxGeometry(0.55, 0.06, 0.06), M.indigo);
  rotorLink.position.set(-1.72, 2.05, 0.42);
  root.add(rotorLink);

  // Coiled virtio-vsock helical transfer conduit connecting rotor to control plane
  const vsockHelix = part(springGeometry(0.075, 7, 0.015), M.indigo, { edges: false, outline: false });
  vsockHelix.rotation.z = -Math.PI / 2;
  vsockHelix.scale.y = 3.85;
  vsockHelix.position.set(-1.92, 1.72, 0.24);
  root.add(vsockHelix);

  // Machined sandboxd Control Plane Bus
  const sandboxdBus = part(new THREE.BoxGeometry(4.2, 0.24, 0.96), M.ceramic);
  sandboxdBus.position.set(0, 2.02, 0);
  root.add(sandboxdBus);

  const vsockRail = part(new THREE.BoxGeometry(3.9, 0.1, 0.44), M.lavender);
  vsockRail.position.set(0, 1.82, 0);
  root.add(vsockRail);

  // ---------- Layer 3: Three Sliding MicroVM Compute Blades (sbx_7f3 / sbx_2c9 / sbx_e41) ----------
  type BladeRig = {
    x: number;
    bay: THREE.Group;
    carrier: THREE.Group;
    dockerCube: THREE.Group;
    turbine: THREE.Group;
    ledMat: THREE.MeshBasicMaterial;
    core: THREE.Group;
    coreMat: THREE.MeshToonMaterial;
    valveStem: THREE.Group;
    shutterSpring: THREE.Mesh;
    shutterGate: THREE.Group;
    spark: THREE.Sprite;
    inStream: StreamHandle;
    outStream: StreamHandle;
    inFlow: number;
    outFlow: number;
  };

  const flowGroup = new THREE.Group();
  root.add(flowGroup);

  const blades: BladeRig[] = BLADE_X.map((cx, idx) => {
    const bay = new THREE.Group();
    bay.position.set(cx, 0.88, 0);
    bay.userData.podIndex = idx;
    root.add(bay);

    const bladeHousing = part(new THREE.BoxGeometry(0.92, 1.32, 0.92), M.glass, { edges: false, outline: false });
    bladeHousing.userData.podIndex = idx;
    bay.add(bladeHousing);

    const cage = ghost(new THREE.BoxGeometry(0.98, 1.36, 0.98));
    cage.position.set(cx, 0.88, 0);
    casing.add(cage);

    // Live color-coded Phase LED jewel on front top lintel of each blade bay
    const ledMat = kit.track(new THREE.MeshBasicMaterial({ color: PHASE_HUES.blue }));
    const ledGeo = kit.track(new THREE.BoxGeometry(0.24, 0.06, 0.05));
    const ledMesh = new THREE.Mesh(ledGeo, ledMat);
    ledMesh.position.set(0, 0.63, 0.47);
    bay.add(ledMesh);

    for (const rx of [-0.36, 0.36]) {
      const rail = part(new THREE.CylinderGeometry(0.025, 0.025, 1.24, 10), M.steel, { edges: false, outline: false });
      rail.position.set(rx, 0, -0.32);
      bay.add(rail);
    }

    const carrier = new THREE.Group();
    carrier.userData.podIndex = idx;
    bay.add(carrier);
    const trayPlate = part(new THREE.BoxGeometry(0.74, 0.16, 0.72), M.steel);
    trayPlate.userData.podIndex = idx;
    carrier.add(trayPlate);

    const kernelDie = part(new THREE.BoxGeometry(0.56, 0.1, 0.56), M.dark);
    kernelDie.position.y = -0.13;
    carrier.add(kernelDie);

    // Spinning microVM execution turbine vane sitting under nested dockerd container
    const turbine = new THREE.Group();
    turbine.position.y = 0.095;
    for (const rotY of [0, Math.PI / 2]) {
      const vane = part(new THREE.BoxGeometry(0.46, 0.03, 0.08), M.coral, { outline: false });
      vane.rotation.y = rotY;
      turbine.add(vane);
    }
    carrier.add(turbine);

    const dockerCube = part(new THREE.BoxGeometry(0.32, 0.24, 0.32), M.ceramic);
    dockerCube.position.y = 0.23;
    dockerCube.userData.podIndex = idx;
    carrier.add(dockerCube);

    const coreMat = toon(PHASE_HUES.blue, { transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: false });
    const core = new THREE.Group();
    const coreMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 1.0, 0.72).translate(0, 0.5, 0),
      coreMat,
    );
    coreMesh.renderOrder = 2;
    core.add(coreMesh);
    core.position.y = -0.58;
    bay.add(core);

    const valveStem = part(new THREE.CylinderGeometry(0.14, 0.18, 0.12, 6), M.steel);
    valveStem.position.y = -0.78;
    bay.add(valveStem);

    const shutterSpring = new THREE.Mesh(kit.track(springGeometry(0.055, 4, 0.011)), lineMat);
    shutterSpring.position.set(cx, -0.52, 0.48);
    root.add(shutterSpring);

    const shutterGate = part(new THREE.BoxGeometry(0.46, 0.08, 0.18), idx === 0 ? M.coral : M.dark);
    shutterGate.position.set(cx, -0.54, 0.54);
    shutterGate.userData.triggerProbe = true;
    root.add(shutterGate);

    const spark = flash(0.001, "crimson");
    spark.position.set(cx, -0.14, 0.42);
    root.add(spark);

    const inStream = stream(
      [
        new THREE.Vector3(CLIENT_X[idx], 2.75, -0.22),
        new THREE.Vector3(CLIENT_X[idx], 2.48, -0.22),
        new THREE.Vector3(cx, 2.38, -0.1),
        new THREE.Vector3(cx, 1.72, 0),
        new THREE.Vector3(cx, 1.05, 0.12),
      ],
      PHASE_HUES.blue,
      { count: 16, size: 5.0, parent: flowGroup },
    );

    const outStream = stream(
      [
        new THREE.Vector3(cx, 0.35, 0.15),
        new THREE.Vector3(cx, -0.05, 0.2),
        new THREE.Vector3(cx * 0.6, -0.32, 0.36),
        new THREE.Vector3(0.4, -0.44, 0.44),
        new THREE.Vector3(2.1, -0.44, 0.44),
      ],
      PHASE_HUES.red,
      { count: 18, size: 5.0, parent: flowGroup },
    );

    return {
      x: cx,
      bay,
      carrier,
      dockerCube,
      turbine,
      ledMat,
      core,
      coreMat,
      valveStem,
      shutterSpring,
      shutterGate,
      spark,
      inStream,
      outStream,
      inFlow: 0,
      outFlow: idx === 0 ? 1 : 0,
    };
  });

  // ---------- Layer 4: Ghost Secret Enclave + Egress Firewall Proxy + Diff Staging ----------
  const ghostVault = part(new THREE.BoxGeometry(1.16, 0.46, 0.66), M.indigo);
  ghostVault.position.set(-1.55, -0.38, 0.34);
  ghostVault.userData.triggerProbe = true;
  root.add(ghostVault);

  const vaultPlaque = plaque("HOST RAM", "SECRET VAULT", {
    w: 0.96,
    h: 0.3,
    bg: "#ffffff",
    ink: "#1d1a4a",
    accent: PHASE_HUES.red,
  });
  vaultPlaque.position.set(-1.55, -0.38, 0.68);
  root.add(vaultPlaque);

  const secretGlass = part(new THREE.BoxGeometry(0.48, 0.36, 0.48), M.glassPink, { edges: false, outline: false });
  secretGlass.position.set(-1.55, -0.03, 0.34);
  root.add(secretGlass);
  const keyPrism = part(new THREE.OctahedronGeometry(0.14, 0), M.coral);
  keyPrism.position.set(-1.55, -0.03, 0.34);
  root.add(keyPrism);

  // Orbiting vault integrity shield halo around Ghost Key Crystal
  const vaultHalo = inkRing(0.32, 0, undefined, 24);
  vaultHalo.position.set(-1.55, -0.03, 0.34);
  root.add(vaultHalo);

  // Center Allowlist Firewall Armor Manifold + etched badge
  const firewallBar = part(new THREE.BoxGeometry(3.85, 0.22, 0.64), M.steel);
  firewallBar.position.set(0.25, -0.26, 0.18);
  firewallBar.userData.triggerProbe = true;
  root.add(firewallBar);

  const firewallPlaque = plaque("ALLOWLIST", "EGRESS PROXY", {
    w: 1.05,
    h: 0.19,
    bg: "#f4f3fc",
    accent: PHASE_HUES.violet,
  });
  firewallPlaque.position.set(0.48, -0.26, 0.51);
  root.add(firewallPlaque);

  // Allowed Egress Glass Conduit + Emerald Key Swap Flash & Stream
  const egressConduit = part(xCyl(0.12, 1.75, 20), M.glass, { edges: false, outline: false });
  egressConduit.position.set(1.38, -0.44, 0.42);
  root.add(egressConduit);

  const allowSpark = flash(0.001, "emerald");
  allowSpark.position.set(-0.98, -0.24, 0.46);
  root.add(allowSpark);

  const allowStream = stream(
    [
      new THREE.Vector3(-1.35, -0.05, 0.36),
      new THREE.Vector3(-0.75, -0.28, 0.44),
      new THREE.Vector3(0.4, -0.44, 0.44),
      new THREE.Vector3(1.4, -0.44, 0.44),
      new THREE.Vector3(2.25, -0.44, 0.44),
    ],
    PHASE_HUES.emerald,
    { count: 16, size: 6.2, parent: flowGroup },
  );

  // Rear-Right Diff Staging Cassette Stack (fans up smoothly during Diff & Sync / Undo)
  const diffCassette = new THREE.Group();
  diffCassette.position.set(1.88, -0.28, -0.68);
  root.add(diffCassette);
  const diffSlices: THREE.Group[] = [];
  for (let tier = 0; tier < 3; tier++) {
    const slice = part(new THREE.BoxGeometry(0.7 - tier * 0.08, 0.09, 0.52), tier === 2 ? M.lavender : M.ceramic);
    slice.position.y = tier * 0.11;
    diffCassette.add(slice);
    diffSlices.push(slice);
  }
  const diffPlaque = plaque("CoW DIFF", "APPLY / UNDO", {
    w: 0.52,
    h: 0.34,
    bg: "#ffffff",
    accent: PHASE_HUES.violet,
  });
  diffPlaque.rotation.x = -Math.PI / 2;
  diffPlaque.position.y = 0.05;
  diffSlices[2]?.add(diffPlaque);

  // Active lock-on highlight ring around focused blade + clickable callout beacon ring
  const focusRingMat = kit.track(new THREE.LineBasicMaterial({ color: 0xff5fa8, transparent: true, opacity: 0.96 }));
  const focusRing = inkRing(0.62, 0, focusRingMat, 4);
  focusRing.rotation.y = Math.PI / 4;
  focusRing.position.set(BLADE_X[0], 1.58, 0);
  focusRing.renderOrder = 6;
  root.add(focusRing);

  const beaconMat = kit.track(new THREE.LineBasicMaterial({ color: 0x12b886, transparent: true, opacity: 0 }));
  const calloutBeacon = inkRing(0.38, 0, beaconMat, 6);
  calloutBeacon.renderOrder = 7;
  root.add(calloutBeacon);

  let lastTheta = api.state.theta;
  const beaconPos = new THREE.Vector3();

  function pose(theta: number, dt: number, s: CutawayState) {
    const dTheta = theta - lastTheta;
    lastTheta = theta;
    const step = Math.abs(dTheta) < 180 ? dTheta : 0;

    if (s.mech.purgePulse > 0) s.mech.purgePulse = Math.max(0, s.mech.purgePulse - dt * 1.5);
    if (s.mech.allowPulse > 0) s.mech.allowPulse = Math.max(0, s.mech.allowPulse - dt * 1.35);
    if (s.mech.diffPulse > 0) s.mech.diffPulse = Math.max(0, s.mech.diffPulse - dt * 1.35);
    if (s.mech.ingressPulse > 0) s.mech.ingressPulse = Math.max(0, s.mech.ingressPulse - dt * 1.6);

    // Rotate octagonal sandboxd scheduler rotor, cam crank linkage, and Ghost Key Crystal
    schedulerRotor.rotation.z = -theta * D2R;
    rotorLink.position.x = -1.72 + Math.cos(-theta * D2R) * 0.08;
    rotorLink.rotation.z = Math.sin(-theta * D2R) * 0.18;
    keyPrism.rotation.y = theta * D2R * 1.4 + s.mech.allowPulse * 3.2;
    keyPrism.rotation.x = Math.sin(theta * D2R) * 0.35;
    vaultHalo.rotation.x = Math.PI / 2 + Math.sin(theta * D2R * 0.5) * 0.18;
    vaultHalo.rotation.z = theta * D2R * 0.7;

    // Gentle pulse + ingress depress on IDE Agent Cartridges (AGY depresses on MCP task run)
    clientTaps.forEach((tap, cIdx) => {
      const wave = 0.5 + 0.5 * Math.sin((theta + cIdx * 90) * D2R);
      const clickDip = cIdx === 0 ? s.mech.ingressPulse * 0.1 : 0;
      tap.position.y = 2.84 + wave * 0.05 - clickDip;
    });

    // Emerald Allowlist Swap Flash & packet wave across Ghost Enclave -> Egress
    const allowAmt = s.mech.allowPulse;
    allowSpark.scale.setScalar(Math.max(0.001, allowAmt) * 0.72);
    allowSpark.material.opacity = clamp01(allowAmt * 1.4);
    allowStream.advance(Math.max(0, step) * 0.005 + allowAmt * dt * 0.9);
    allowStream.mat.opacity = clamp01(allowAmt * 1.25 + (api.phaseOf(s.phi[s.focus]) === 2 ? 0.32 : 0));

    // Diff cassette fans upward during Phase 04 (DIFF / UNDO) or diffPulse rollback trigger
    const focusPhi = s.phi[s.focus];
    const phaseDiff = mod(focusPhi, 360) >= 270 ? Math.sin(((mod(focusPhi, 360) - 270) / 90) * Math.PI) : 0;
    const diffAmt = Math.max(phaseDiff, s.mech.diffPulse);
    diffCassette.position.y = -0.3 + diffAmt * 0.24;
    diffSlices.forEach((sl, tier) => {
      sl.position.y = tier * (0.11 + diffAmt * 0.09);
      sl.rotation.y = tier === 2 ? diffAmt * 0.18 : 0;
    });

    blades.forEach((b, idx) => {
      const phi = s.phi[idx];
      const travel = bladeTravel(phi);
      b.carrier.position.y = -0.32 + travel * 0.68;
      b.dockerCube.rotation.y = phi * D2R * 0.5;
      const ph = api.phaseOf(phi);
      b.turbine.rotation.y += dt * (ph >= 1 && ph <= 2 ? (s.mech.burstMode ? 9.5 : 5.2) : 1.4);

      if (ph === 0) {
        tmpColor.copy(C_IN);
        b.coreMat.opacity = 0.2 + 0.2 * (phi / 90);
      } else if (ph === 1) {
        tmpColor.copy(C_IN).lerp(C_CO, smooth(90, 175, phi));
        b.coreMat.opacity = 0.34 + 0.26 * travel;
      } else if (ph === 2) {
        tmpColor.copy(C_CO).lerp(C_PW, smooth(180, 225, phi));
        b.coreMat.opacity = 0.54;
      } else {
        tmpColor.copy(C_PW).lerp(C_SYNC, smooth(270, 340, phi));
        b.coreMat.opacity = 0.44 * (1 - smooth(285, 355, phi)) + 0.14;
      }
      b.coreMat.color.copy(tmpColor);
      b.ledMat.color.set(
        s.mech.allowPulse > 0.3 && idx === s.focus
          ? PHASE_HUES.emerald
          : KAGEX_PHASES[ph]?.color ?? PHASE_HUES.blue,
      );
      b.core.scale.y = Math.max(0.08, 0.2 + travel * 0.8);

      const allowOpen = ph === 2 ? smooth(185, 210, phi) * (1 - smooth(245, 268, phi)) : 0;
      const probeSlam = Math.max(
        Math.abs(phi - 215) < 18 ? 1 - Math.abs(phi - 215) / 18 : 0,
        s.mech.purgePulse * (idx === s.focus ? 1 : 0.45),
      );
      const shutterAngle = Math.max(allowOpen, s.mech.allowPulse * (idx === s.focus ? 1 : 0.2)) * 0.48 * (1 - clamp01(probeSlam * 1.4));
      b.shutterGate.rotation.z = shutterAngle;
      b.shutterSpring.scale.y = 0.18 + 0.09 * (1 - probeSlam * 0.6);
      b.valveStem.position.y = -0.78 - Math.max(allowOpen, s.mech.allowPulse * 0.5) * 0.08;

      b.spark.scale.setScalar(Math.max(0.001, probeSlam) * (0.58 + 0.28 * s.input));
      b.spark.material.opacity = clamp01(probeSlam * 1.35);

      b.inFlow += ((ph <= 1 || s.mech.ingressPulse > 0.2 ? 1 : 0) - b.inFlow) * Math.min(1, dt * 8 + 0.2);
      b.outFlow += ((ph >= 2 ? 1 : 0) - b.outFlow) * Math.min(1, dt * 8 + 0.2);
      const rateMult = (s.mech.burstMode ? 1.45 : 1.0) + (idx === s.focus ? s.mech.ingressPulse * 1.2 : 0);
      b.inStream.advance(Math.max(0, step) * 0.0048 * rateMult * (0.65 + 0.7 * s.input));
      b.outStream.advance(Math.max(0, step) * 0.0052 * rateMult * (0.65 + 0.7 * s.input));
      b.inStream.mat.opacity = b.inFlow * 0.94;
      b.outStream.mat.opacity = b.outFlow * 0.94;
    });

    const fBlade = blades[s.focus] ?? blades[0];
    focusRing.position.x = fBlade.x;
    focusRing.rotation.y = Math.PI / 4 + theta * D2R * 0.45;
    focusRingMat.color.set(
      s.mech.allowPulse > 0.25 ? PHASE_HUES.emerald : KAGEX_PHASES[api.phaseOf(s.phi[s.focus])]?.color ?? PHASE_HUES.violet,
    );

    const activeC = s.mech.activeCallout ? CALLOUTS.find((c) => c.n === s.mech.activeCallout) : undefined;
    if (activeC) {
      activeC.at(beaconPos, s);
      calloutBeacon.position.copy(beaconPos);
      calloutBeacon.rotation.x = Math.PI / 2;
      calloutBeacon.rotation.z = theta * D2R * 0.9;
      calloutBeacon.scale.setScalar(0.85 + 0.22 * Math.sin(performance.now() * 0.008));
      beaconMat.opacity = 0.92;
    } else {
      beaconMat.opacity = 0;
    }
  }

  const CALLOUT_ANCHORS: CalloutDef["at"][] = [
    (v) => v.set(-1.62, 2.86, -0.25),
    (v) => v.set(-2.02, 2.08, 0.52),
    (v) => v.set(0.35, 1.82, 0.32),
    (v, s) => v.set(BLADE_X[s.focus], 1.15 + blades[s.focus].carrier.position.y, 0.16),
    (v, s) => v.set(BLADE_X[s.focus] - 0.35, 0.88 + blades[s.focus].carrier.position.y, 0.36),
    (v) => v.set(1.52, 0.95, 0.48),
    (v) => v.set(-1.55, -0.03, 0.56),
    (v) => v.set(0.0, -0.52, 0.62),
    (v) => v.set(1.75, -0.44, 0.44),
    (v) => v.set(1.88, -0.15, -0.68),
  ];

  const CALLOUTS: CalloutDef[] = KAGEX_CALLOUT_META.map((meta, idx) => ({
    ...meta,
    at: CALLOUT_ANCHORS[idx],
  }));

  return {
    root,
    pose,
    setLayer(key: string, on: boolean) {
      if (key === "casing") casing.visible = on;
      if (key === "flow") {
        flowGroup.visible = on;
        blades.forEach((b) => {
          b.core.visible = on;
        });
      }
    },
    tagAnchor(i: number, v: THREE.Vector3, where: "above" | "point" | "below") {
      const cx = BLADE_X[i] ?? 0;
      if (where === "above") return v.set(cx, 3.45, 0);
      if (where === "below") return v.set(cx, -0.72, 0.55);
      return v.set(cx, 1.58, 0);
    },
    callouts: CALLOUTS,
    readouts: [
      { label: "Cycle angle", value: ({ phi }) => `${Math.round(mod(phi, 360))}° / 360°` },
      { label: "Focused blade", value: ({ i }) => ({ text: POD_NAMES[i], cls: "on" }) },
      {
        label: "CoW overlay",
        value: ({ phi }) => {
          const pct = Math.round(bladeTravel(phi) * 100);
          return pct > 45 ? { text: `${pct}% mounted`, cls: "on" } : `${pct}% warm`;
        },
      },
      {
        label: "Firewall shutter",
        value: ({ phase, phi, s }) =>
          s.mech.purgePulse > 0.25 || (phase === 2 && Math.abs(mod(phi, 360) - 215) < 25)
            ? { text: "SHIELD IMPACT", cls: "hot" }
            : s.mech.allowPulse > 0.25 || phase === 2
              ? { text: "ALLOW SWAP OK", cls: "on" }
              : "armed",
      },
      { label: "Probes blocked", value: ({ s }) => `${s.mech.blockedRequests} denied` },
      { label: "Ghost keys", value: ({ s }) => (s.mech.allowPulse > 0.25 ? { text: "swapping @ egress", cls: "on" } : "Host Enclave Only") },
    ] satisfies ReadoutDef[],
  };
}
