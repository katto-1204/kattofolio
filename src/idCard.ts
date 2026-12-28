import * as THREE from 'three';

/** Exact 20-vertex canonical die-cut badge silhouette from Catherine's LanyardIdCard.js */
export const CARD_POLY: [number, number][] = [
  [0.155, 0.0],
  [0.505, 0.0],
  [0.58, 0.056],
  [0.935, 0.056],
  [1.0, 0.105],
  [1.0, 0.85],
  [0.838, 0.98],
  [0.625, 0.98],
  [0.595, 1.0],
  [0.505, 1.0],
  [0.475, 0.976],
  [0.062, 0.976],
  [0.0, 0.928],
  [0.0, 0.308],
  [0.036, 0.275],
  [0.036, 0.242],
  [0.018, 0.225],
  [0.018, 0.065],
  [0.072, 0.016],
  [0.132, 0.016],
];

const CARD_W = 1080;
const CARD_H = 1440;

const PALETTE = {
  primary: '#b91c1c',
  deep: '#450a0a',
  bright: '#ef4444',
  glowRgb: '220, 38, 38',
};

function traceCardPath(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  pad = 0,
  rad = 14,
  mirror = false
) {
  const pts = CARD_POLY.map(([u, v]) => [
    pad + (mirror ? 1 - u : u) * (w - pad * 2),
    pad + v * (h - pad * 2),
  ]);
  const n = pts.length;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const d1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
    const d2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1;
    const r = Math.min(rad, d1 * 0.35, d2 * 0.35);
    const ax = p1[0] - ((p1[0] - p0[0]) / d1) * r;
    const ay = p1[1] - ((p1[1] - p0[1]) / d1) * r;
    const bx = p1[0] + ((p2[0] - p1[0]) / d2) * r;
    const by = p1[1] + ((p2[1] - p1[1]) / d2) * r;
    if (i === 0) g.moveTo(ax, ay);
    else g.lineTo(ax, ay);
    g.quadraticCurveTo(p1[0], p1[1], bx, by);
  }
  g.closePath();
}

function makeDieCutShape(w: number, h: number, rad = 0.02, mirror = false): THREE.Shape {
  const pts = CARD_POLY.map(([u, v]) => [((mirror ? 1 - u : u) - 0.5) * w, (0.5 - v) * h]);
  const s = new THREE.Shape();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const d1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
    const d2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1;
    const r = Math.min(rad, d1 * 0.35, d2 * 0.35);
    const ax = p1[0] - ((p1[0] - p0[0]) / d1) * r;
    const ay = p1[1] - ((p1[1] - p0[1]) / d1) * r;
    const bx = p1[0] + ((p2[0] - p1[0]) / d2) * r;
    const by = p1[1] + ((p2[1] - p1[1]) / d2) * r;
    if (i === 0) s.moveTo(ax, ay);
    else s.lineTo(ax, ay);
    s.quadraticCurveTo(p1[0], p1[1], bx, by);
  }
  s.closePath();
  return s;
}

function rrShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function drawBarcode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  const pattern = [3, 1, 2, 2, 4, 1, 2, 3, 1, 2, 4, 2, 1, 3, 2, 1, 4, 1, 2, 2, 3, 1, 2, 3];
  const totalUnits = pattern.reduce((a, b) => a + b, 0);
  const unitW = w / totalUnits;
  let cx = x;
  ctx.fillStyle = color;
  pattern.forEach((u, i) => {
    const bw = u * unitW;
    if (i % 2 === 0) ctx.fillRect(cx, y, Math.max(2, bw - 0.8), h);
    cx += bw;
  });
}

function drawFrontCanvas(
  ctx: CanvasRenderingContext2D,
  portrait: HTMLImageElement | null,
  wordmark: HTMLImageElement | null = null
) {
  const W = CARD_W;
  const H = CARD_H;

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  traceCardPath(ctx, W, H, 0, 14, false);
  ctx.clip();

  // Base full-bleed portrait
  ctx.fillStyle = '#0a0a0d';
  ctx.fillRect(0, 0, W, H);
  if (portrait) {
    ctx.save();
    ctx.filter = 'grayscale(100%) contrast(116%) brightness(98%)';
    const scale = Math.max(W / portrait.width, H / portrait.height);
    const dw = portrait.width * scale;
    const dh = portrait.height * scale;
    ctx.drawImage(portrait, (W - dw) / 2, (H - dh) / 2, dw, dh);
    ctx.restore();
  }

  // Bottom obsidian scrim (exact from PortfolioLanyard.tsx)
  const bottomScrim = ctx.createLinearGradient(0, H * 0.44, 0, H);
  bottomScrim.addColorStop(0, 'rgba(0, 0, 0, 0)');
  bottomScrim.addColorStop(0.36, 'rgba(0, 0, 0, 0.68)');
  bottomScrim.addColorStop(0.7, 'rgba(0, 0, 0, 0.93)');
  bottomScrim.addColorStop(1, 'rgba(0, 0, 0, 0.98)');
  ctx.fillStyle = bottomScrim;
  ctx.fillRect(0, H * 0.44, W, H * 0.56);

  // Subtle die-cut inner contour hairline (crimson-tinted)
  traceCardPath(ctx, W, H, 22, 12, false);
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Vertical Edge Micro-Telemetry
  ctx.save();
  ctx.font = '700 21px "Space Mono", monospace';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.save();
  ctx.translate(64, H * 0.47);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('7.1907° N  ·  125.4553° E  ·  DAVAO', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(W - 56, H * 0.47);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('ALL ACCESS  ·  STUDIO CREDENTIAL', 0, 0);
  ctx.restore();
  ctx.restore();

  // Bottom Editorial Identity Plate — right-aligned stacked crimson role lines!
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '700 26px "Space Mono", monospace';
  ctx.fillStyle = PALETTE.bright;
  ctx.fillText('FULL-STACK ENGINEER', W - 82, H - 534);
  ctx.fillText('VISUAL DESIGNER', W - 82, H - 500);
  ctx.textAlign = 'left';

  // Custom Metal/Y2K CATHERINE ARNADO Wordmark PNG (centered horizontally, cleanly above barcode!)
  if (wordmark && wordmark.naturalWidth > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const maxW = W - 156;
    const maxH = 368;
    const sc = Math.min(maxW / wordmark.width, maxH / wordmark.height);
    const dw = wordmark.width * sc;
    const dh = wordmark.height * sc;
    ctx.drawImage(wordmark, (W - dw) / 2, H - 494, dw, dh);
    ctx.restore();
  } else {
    const maxNameWidth = W - 164;
    ctx.font = '900 176px "Brier", "Manrope", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('CATHERINE', 78, H - 294, maxNameWidth);

    const nameGrad = ctx.createLinearGradient(78, H - 270, W - 200, H - 135);
    nameGrad.addColorStop(0, '#ffffff');
    nameGrad.addColorStop(0.42, PALETTE.bright);
    nameGrad.addColorStop(1, PALETTE.primary);
    ctx.fillStyle = nameGrad;
    ctx.fillText('ARNADO', 78, H - 144, maxNameWidth);
  }

  // Crisp scannable barcode + ID serial tucked cleanly below ARNADO
  drawBarcode(ctx, W - 412, H - 112, 224, 38, 'rgba(255, 255, 255, 0.9)');
  ctx.textAlign = 'right';
  ctx.font = '700 21px "Space Mono", monospace';
  ctx.fillStyle = 'rgba(203, 213, 225, 0.92)';
  ctx.fillText('ID // KATTO-026', W - 188, H - 54);

  ctx.restore();
}

function drawBackCanvas(ctx: CanvasRenderingContext2D) {
  const W = CARD_W;
  const H = CARD_H;

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  traceCardPath(ctx, W, H, 0, 14, true);
  ctx.clip();

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#120809');
  bg.addColorStop(0.5, '#070709');
  bg.addColorStop(1, '#10080a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = `rgba(${PALETTE.glowRgb}, 0.16)`;
  for (let gx = 96; gx < W - 80; gx += 54) {
    for (let gy = 160; gy < H - 200; gy += 54) {
      ctx.fillRect(gx, gy, 3.5, 3.5);
    }
  }

  traceCardPath(ctx, W, H, 22, 12, true);
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Center Crimson-Chrome K Monogram Circle
  const cx = W / 2;
  const cy = H * 0.34;
  const r = 148;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 14, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(${PALETTE.glowRgb}, 0.7)`;
  ctx.lineWidth = 5;
  ctx.stroke();

  const emblemGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  emblemGrad.addColorStop(0, PALETTE.bright);
  emblemGrad.addColorStop(0.5, PALETTE.primary);
  emblemGrad.addColorStop(1, PALETTE.deep);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = emblemGrad;
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-62, -82, 40, 164);
  ctx.beginPath();
  ctx.moveTo(-18, -5);
  ctx.lineTo(42, -82);
  ctx.lineTo(84, -82);
  ctx.lineTo(18, 3);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-10, -3);
  ctx.lineTo(24, -18);
  ctx.lineTo(84, 82);
  ctx.lineTo(36, 82);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 94px "Brier", "Manrope", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('KATTO.JSX', W / 2, H * 0.5);

  ctx.font = '700 28px "Space Mono", monospace';
  ctx.fillStyle = PALETTE.bright;
  ctx.fillText('ENGINEERING  ×  VISUAL DESIGN', W / 2, H * 0.556);

  // 2x2 Telemetry Spec Grid
  const gridTop = H * 0.615;
  const gridW = W - 200;
  const colW = gridW / 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(100, gridTop, gridW, 232);
  ctx.beginPath();
  ctx.moveTo(100 + colW, gridTop);
  ctx.lineTo(100 + colW, gridTop + 232);
  ctx.moveTo(100, gridTop + 116);
  ctx.lineTo(100 + gridW, gridTop + 116);
  ctx.stroke();

  const specs = [
    { k: 'BASE', v: 'DAVAO CITY, PH', x: 132, y: gridTop + 42 },
    { k: 'FOCUS', v: 'FULL-STACK & ML', x: 100 + colW + 32, y: gridTop + 42 },
    { k: 'STATUS', v: 'AVAILABLE · 2026', x: 132, y: gridTop + 158 },
    { k: 'ACCESS', v: 'ALL PROJECTS', x: 100 + colW + 32, y: gridTop + 158 },
  ];
  ctx.textAlign = 'left';
  specs.forEach((s) => {
    ctx.font = '700 21px "Space Mono", monospace';
    ctx.fillStyle = PALETTE.bright;
    ctx.fillText(s.k, s.x, s.y);
    ctx.font = '700 26px "Manrope", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(s.v, s.x, s.y + 38);
  });

  drawBarcode(ctx, 110, H - 140, 340, 44, 'rgba(255,255,255,0.85)');
  ctx.restore();
}

function buildTacticalCarabiner(): THREE.Group {
  const clip = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x16181e,
    metalness: 0.96,
    roughness: 0.14,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  });
  const plateMat = new THREE.MeshPhysicalMaterial({
    color: 0x22252e,
    metalness: 0.9,
    roughness: 0.2,
    clearcoat: 1,
  });
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xeaf0f6, metalness: 1, roughness: 0.14 });

  // Leather crimp collar + chrome rivets
  const collar = new THREE.Mesh(
    new THREE.ExtrudeGeometry(rrShape(0.24, 0.12, 0.026), {
      depth: 0.048,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 3,
    }),
    new THREE.MeshPhysicalMaterial({ color: 0x15171d, roughness: 0.42, metalness: 0.18 })
  );
  collar.position.set(0, 0.148, -0.024);
  clip.add(collar);

  [-0.068, 0.068].forEach((rx) => {
    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.076, 12), pinMat);
    rivet.rotation.x = Math.PI / 2;
    rivet.position.set(rx, 0.148, 0);
    clip.add(rivet);
  });

  // Forged asymmetric D-carabiner body + 3 cutouts (exact from LanyardIdCard.js)
  const cbOuter = new THREE.Shape();
  cbOuter.moveTo(-0.045, 0.072);
  cbOuter.bezierCurveTo(0.045, 0.082, 0.148, 0.032, 0.195, -0.072);
  cbOuter.bezierCurveTo(0.215, -0.112, 0.198, -0.148, 0.158, -0.155);
  cbOuter.bezierCurveTo(0.132, -0.162, 0.112, -0.265, 0.095, -0.348);
  cbOuter.bezierCurveTo(0.082, -0.402, 0.085, -0.448, 0.102, -0.495);
  cbOuter.bezierCurveTo(0.122, -0.558, 0.078, -0.645, 0, -0.645);
  cbOuter.bezierCurveTo(-0.078, -0.645, -0.122, -0.558, -0.102, -0.495);
  cbOuter.bezierCurveTo(-0.088, -0.452, -0.105, -0.408, -0.138, -0.362);
  cbOuter.bezierCurveTo(-0.162, -0.328, -0.165, -0.205, -0.156, -0.108);
  cbOuter.bezierCurveTo(-0.148, -0.018, -0.115, 0.062, -0.045, 0.072);

  const cbTopHole = new THREE.Path();
  cbTopHole.moveTo(-0.038, 0.012);
  cbTopHole.bezierCurveTo(0.032, 0.018, 0.112, -0.016, 0.135, -0.088);
  cbTopHole.bezierCurveTo(0.146, -0.122, 0.118, -0.188, 0.086, -0.248);
  cbTopHole.bezierCurveTo(0.062, -0.292, 0.012, -0.308, -0.042, -0.292);
  cbTopHole.bezierCurveTo(-0.082, -0.28, -0.105, -0.208, -0.102, -0.112);
  cbTopHole.bezierCurveTo(-0.098, -0.035, -0.078, 0.008, -0.038, 0.012);
  cbOuter.holes.push(cbTopHole);

  const cbEyeHole = new THREE.Path();
  cbEyeHole.absarc(0, -0.54, 0.058, 0, Math.PI * 2, true);
  cbOuter.holes.push(cbEyeHole);

  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(cbOuter, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.014,
      bevelSegments: 5,
      curveSegments: 20,
    }),
    bodyMat
  );
  body.position.set(0, 0, -0.018);
  body.castShadow = true;
  clip.add(body);

  // Angled spring-loaded right gate bar
  const gate = new THREE.Mesh(
    new THREE.ExtrudeGeometry(rrShape(0.054, 0.248, 0.014), {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.009,
      bevelSize: 0.007,
      bevelSegments: 3,
    }),
    plateMat
  );
  gate.position.set(0.128, -0.236, -0.021);
  gate.rotation.z = -0.37;
  clip.add(gate);

  // Split steel jump-ring connecting carabiner eye to polycarbonate case grommet
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.075, 0.014, 14, 28),
    pinMat
  );
  ring.position.set(0, -0.64, 0);
  clip.add(ring);

  return clip;
}

/**
 * Builds Catherine Arnado's EXACT LanyardIdCard assembly:
 * - 20-vertex die-cut front & back card faces
 * - Clear polycarbonate protective case with outer contour lines & steel grommet
 * - Forged black-chrome tactical D-carabiner
 * - Real 3D Ferrari racing helmet charm (ferrari.glb)
 */
export function buildKattoIdCardAssembly(): {
  root: THREE.Group;
  cardPivot: THREE.Group;
  collarAnchor: THREE.Object3D;
} {
  const root = new THREE.Group();
  // Lay the vertical card assembly flat on the desk (local +Z points UP in world +Y)
  const cardPivot = new THREE.Group();
  cardPivot.rotation.x = -Math.PI / 2;
  root.add(cardPivot);

  // Front & back textures
  const fCanvas = document.createElement('canvas');
  fCanvas.width = CARD_W;
  fCanvas.height = CARD_H;
  const fCtx = fCanvas.getContext('2d')!;
  drawFrontCanvas(fCtx, null);
  const frontTex = new THREE.CanvasTexture(fCanvas);
  frontTex.colorSpace = THREE.SRGBColorSpace;
  frontTex.anisotropy = 16;

  // Load real portrait + custom CATHERINE ARNADO wordmark async and redraw front canvas
  let loadedPortrait: HTMLImageElement | null = null;
  let loadedWordmark: HTMLImageElement | null = null;
  const redrawFront = () => {
    drawFrontCanvas(fCtx, loadedPortrait, loadedWordmark);
    frontTex.needsUpdate = true;
  };

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    loadedPortrait = img;
    redrawFront();
  };
  img.src = '/profile.webp';

  const wmImg = new Image();
  wmImg.crossOrigin = 'anonymous';
  wmImg.onload = () => {
    loadedWordmark = wmImg;
    redrawFront();
  };
  wmImg.src = '/catherine-id-wordmark.png';

  const bCanvas = document.createElement('canvas');
  bCanvas.width = CARD_W;
  bCanvas.height = CARD_H;
  const bCtx = bCanvas.getContext('2d')!;
  drawBackCanvas(bCtx);
  const backTex = new THREE.CanvasTexture(bCanvas);
  backTex.colorSpace = THREE.SRGBColorSpace;
  backTex.anisotropy = 16;

  // Metallic crimson-gold edge core
  const d = 0.016;
  const edgeMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(makeDieCutShape(1.5, 2.0, 0.02, false), {
      depth: d,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.007,
      bevelSegments: 3,
      curveSegments: 6,
    }),
    new THREE.MeshStandardMaterial({ color: 0x71717a, metalness: 0.88, roughness: 0.22 })
  );
  edgeMesh.position.z = -d / 2;
  edgeMesh.castShadow = true;
  cardPivot.add(edgeMesh);

  // Front & back die-cut card faces
  const makeFace = (tex: THREE.CanvasTexture, z: number, flip: boolean) => {
    const geo = new THREE.ShapeGeometry(makeDieCutShape(1.5, 2.0, 0.02, flip), 6);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) / 1.5 + 0.5, pos.getY(i) / 2.0 + 0.5);
    }
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.45,
      metalness: 0.02,
      clearcoat: 0.42,
      clearcoatRoughness: 0.22,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.z = z;
    if (flip) m.rotation.y = Math.PI;
    return m;
  };

  cardPivot.add(makeFace(frontTex, d / 2 + 0.005, false));
  cardPivot.add(makeFace(backTex, -d / 2 - 0.005, true));

  // Clear polycarbonate case with outer rim + eyelet hole + contour lines + steel grommet
  const CD = 0.056;
  const caseOuter = makeDieCutShape(1.66, 2.2, 0.034, false);
  const innerPts = makeDieCutShape(1.518, 2.018, 0.022, false).getPoints(4);
  caseOuter.holes.push(new THREE.Path(innerPts));
  const eyeletHole = new THREE.Path();
  eyeletHole.absarc(0, 1.048, 0.035, 0, Math.PI * 2, true);
  caseOuter.holes.push(eyeletHole);

  const acrylicFaceMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe9ef,
    metalness: 0.08,
    roughness: 0.1,
    clearcoat: 1,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const acrylicSideMat = new THREE.MeshPhysicalMaterial({
    color: 0x5c7380,
    metalness: 0.18,
    roughness: 0.06,
    clearcoat: 1,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });

  const rimMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(caseOuter, {
      depth: CD,
      bevelEnabled: true,
      bevelThickness: 0.011,
      bevelSize: 0.009,
      bevelSegments: 4,
      curveSegments: 8,
    }),
    [acrylicFaceMat, acrylicSideMat]
  );
  rimMesh.position.z = -CD / 2;
  rimMesh.renderOrder = 2;
  cardPivot.add(rimMesh);

  // Crisp signature glass contour lines from LanyardIdCard.js
  const outerLoop = caseOuter.getPoints(4);
  const addContour = (pts2: THREE.Vector2[], z: number, color: number, opacity: number) => {
    const geo = new THREE.BufferGeometry().setFromPoints(pts2.map((p) => new THREE.Vector3(p.x, p.y, z)));
    const ln = new THREE.LineLoop(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
    ln.renderOrder = 4;
    // Decorative glass contour lines must NOT hijack Raycaster with Three.js's huge 1-unit Line threshold!
    ln.raycast = () => {};
    cardPivot.add(ln);
  };
  for (const sgn of [1, -1]) {
    addContour(outerLoop, sgn * (CD / 2 + 0.011), 0xffffff, 0.68);
    addContour(innerPts, sgn * (CD / 2 + 0.009), 0xef4444, 0.32);
  }

  // Steel grommet at top eyelet
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xdce4ec, metalness: 1, roughness: 0.14 });
  const grommet = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, CD + 0.018, 24, 1, true), steelMat);
  grommet.rotation.x = Math.PI / 2;
  grommet.position.set(0, 1.048, 0);
  cardPivot.add(grommet);
  for (const sgn of [1, -1]) {
    const col = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.01, 12, 28), steelMat);
    col.position.set(0, 1.048, sgn * (CD / 2 + 0.008));
    cardPivot.add(col);
  }

  // Tactical Black-Chrome D-Carabiner attached at top eyelet
  const carabiner = buildTacticalCarabiner();
  carabiner.position.set(0, 1.72, 0.01);
  cardPivot.add(carabiner);

  // Anchor node right at the top of the leather crimp collar for the Verlet HCDC ID lace!
  const collarAnchor = new THREE.Object3D();
  collarAnchor.position.set(0, 0.21, 0);
  carabiner.add(collarAnchor);

  // Scale slightly to harmonize with the laptop & folder on the desk
  root.scale.setScalar(0.95);
  return { root, cardPivot, collarAnchor };
}
