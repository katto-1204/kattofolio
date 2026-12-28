import * as THREE from 'three';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function toTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 16;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Convert a grayscale height canvas into a true tangent-space RGB Normal Map */
function heightToNormalMap(heightCanvas: HTMLCanvasElement, strength = 2.0, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const [nCanvas, nCtx] = makeCanvas(w, h);
  const dstImg = nCtx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x: number, y: number) => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const dz = 1.0;
      const len = Math.hypot(dx, dy, dz);
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  nCtx.putImageData(dstImg, 0, 0);
  return toTexture(nCanvas, repeatX, repeatY, false);
}

/** Soft Ambient Occlusion contact shadow texture */
export function createContactShadowTexture(isCircle = false): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  if (isCircle) {
    const grad = ctx.createRadialGradient(128, 128, 36, 128, 128, 124);
    grad.addColorStop(0, 'rgba(0,0,0,0.62)');
    grad.addColorStop(0.65, 'rgba(0,0,0,0.28)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  } else {
    ctx.shadowColor = 'rgba(0,0,0,0.72)';
    ctx.shadowBlur = 28;
    ctx.fillStyle = 'rgba(0,0,0,0.58)';
    ctx.beginPath();
    ctx.roundRect(34, 34, 188, 188, 16);
    ctx.fill();
  }

  return toTexture(c, 1, 1, true);
}

/** Rich Warm Dark Walnut Wood Studio Tabletop Texture */
export function createWalnutDeskTexture(): THREE.CanvasTexture {
  const S = 1024;
  const [c, ctx] = makeCanvas(S, S);

  // Warm espresso-walnut base gradient
  const base = ctx.createLinearGradient(0, 0, 0, S);
  base.addColorStop(0, '#2e1d13');
  base.addColorStop(0.5, '#3b2518');
  base.addColorStop(1, '#291910');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);

  // Subtle horizontal walnut butcher-block planks (4 planks)
  const planks = 4;
  const plankH = S / planks;
  for (let p = 0; p < planks; p++) {
    const py = p * plankH;
    const toneShift = (p % 2 === 0 ? 1 : -1) * 10;
    ctx.fillStyle = toneShift > 0 ? 'rgba(255, 200, 145, 0.05)' : 'rgba(10, 5, 2, 0.08)';
    ctx.fillRect(0, py, S, plankH);

    // Organic flowing walnut wood grain streaks along each plank
    for (let g = 0; g < 95; g++) {
      const gy = py + ((g * 29 + p * 43) % plankH);
      const amp = 3 + (g % 5) * 1.4;
      const freq = 0.004 + (g % 4) * 0.0018;
      ctx.strokeStyle =
        g % 3 === 0 ? 'rgba(18, 9, 4, 0.24)' : g % 3 === 1 ? 'rgba(135, 86, 48, 0.14)' : 'rgba(28, 15, 7, 0.16)';
      ctx.lineWidth = 1 + (g % 3) * 0.8;
      ctx.beginPath();
      for (let x = 0; x <= S; x += 24) {
        const y = gy + Math.sin(x * freq + p * 1.7 + g * 0.6) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Crisp dark plank seam
    ctx.strokeStyle = 'rgba(12, 6, 3, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(S, py);
    ctx.stroke();
  }

  return toTexture(c, 3, 2, true);
}

/** True RGB normal map for creased paper */
export function createPaperNormalMap(): THREE.CanvasTexture {
  const [hCanvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 16000; i++) {
    const v = 114 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  for (let i = 0; i < 20; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const grad = ctx.createLinearGradient(x, y, x + (Math.random() - 0.5) * 260, y + (Math.random() - 0.5) * 260);
    grad.addColorStop(0, 'rgba(128,128,128,0)');
    grad.addColorStop(0.5, Math.random() > 0.5 ? 'rgba(220,220,220,0.22)' : 'rgba(40,40,40,0.22)');
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
  }

  return heightToNormalMap(hCanvas, 1.8, 1, 1);
}

/** Realistic MacBook-style keyboard CanvasTexture */
export function createKeyboardTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 384);
  ctx.fillStyle = '#121215';
  ctx.fillRect(0, 0, 1024, 384);

  const rows = [14, 14, 13, 12, 7];
  const pad = 10;
  const rowH = (384 - pad * (rows.length + 1)) / rows.length;

  rows.forEach((count, r) => {
    const y = pad + r * (rowH + pad);
    const keyW = (1024 - pad * (count + 1)) / count;
    for (let i = 0; i < count; i++) {
      const x = pad + i * (keyW + pad);
      ctx.fillStyle = '#1e1e23';
      ctx.beginPath();
      ctx.roundRect(x, y, keyW, rowH, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  });

  return toTexture(c);
}

/** Katto.jsx Signature Folder Cover: Exact BackgroundPatterns Hourglass + 4 Corner Horns + Chrome CATHERINE ARNADO Wordmark */
export function createFolderCoverTexture(): THREE.CanvasTexture {
  const W = 1200;
  const H = 760;
  const [c, ctx] = makeCanvas(W, H);

  const HOURGLASS_PATH =
    'M70,0H1130C1150,170 1100,270 920,358C1100,430 1150,520 1200,700V760H0V700C50,520 100,430 280,358C100,270 50,170 70,0Z';
  const HORN_PATH =
    'M0 0H75C62 20 40 28 18 30C58 46 66 78 70 105C46 72 28 48 0 46Z';

  const drawFolderBase = (wordmark: HTMLImageElement | null) => {
    // 1. Vibrant crimson side-rail gradient (exposed along left & right hourglass spikes)
    const railGrad = ctx.createLinearGradient(0, 0, 0, H);
    railGrad.addColorStop(0, '#120305');
    railGrad.addColorStop(0.24, '#6b0f17');
    railGrad.addColorStop(0.5, '#ef4444');
    railGrad.addColorStop(0.76, '#991b1b');
    railGrad.addColorStop(1, '#090203');
    ctx.fillStyle = railGrad;
    ctx.fillRect(0, 0, W, H);

    // Side radial crimson blooms
    const leftBloom = ctx.createRadialGradient(0, H * 0.48, 20, 0, H * 0.48, 360);
    leftBloom.addColorStop(0, 'rgba(239, 68, 68, 0.58)');
    leftBloom.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = leftBloom;
    ctx.fillRect(0, 0, W, H);

    const rightBloom = ctx.createRadialGradient(W, H * 0.52, 20, W, H * 0.52, 360);
    rightBloom.addColorStop(0, 'rgba(239, 68, 68, 0.58)');
    rightBloom.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = rightBloom;
    ctx.fillRect(0, 0, W, H);

    // 2. Central Obsidian Hourglass Cutout (clean fill, no stroke)
    const hourglass = new Path2D(HOURGLASS_PATH);
    const centerGrad = ctx.createLinearGradient(0, 0, 0, H);
    centerGrad.addColorStop(0, '#040406');
    centerGrad.addColorStop(0.55, '#09070a');
    centerGrad.addColorStop(1, '#120608');
    ctx.fillStyle = centerGrad;
    ctx.fill(hourglass);

    // 3. Exact Mirrored 4 Corner Horns from BackgroundPatterns.tsx
    const horn = new Path2D(HORN_PATH);
    const hornGrad = ctx.createLinearGradient(0, 0, 0, 110);
    hornGrad.addColorStop(0, '#090203');
    hornGrad.addColorStop(0.55, '#991b1b');
    hornGrad.addColorStop(1, 'rgba(239, 68, 68, 0.25)');

    const corners: [number, number, number, number][] = [
      [0, 0, 2.35, 2.35],
      [W, 0, -2.35, 2.35],
      [0, H, 2.35, -2.35],
      [W, H, -2.35, -2.35],
    ];
    corners.forEach(([tx, ty, sx, sy]) => {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.scale(sx, sy);
      ctx.fillStyle = hornGrad;
      ctx.fill(horn);
      ctx.restore();
    });

    // Subtle matte grain
    for (let i = 0; i < 16000; i++) {
      const a = Math.random() * 0.035;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
      ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }

    // Minimal studio micro-telemetry in top-left tab & bottom center
    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.font = '700 18px "Space Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('KATTO.JSX PORTFOLIO', 74, 56);

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.font = '700 17px "Space Mono", monospace';
    ctx.fillText('FULL-STACK DEVELOPER  ×  AI ENGINEER  ×  VISUAL DESIGNER', W / 2, H - 56);

    // 4. Center Custom Chrome CATHERINE ARNADO Wordmark PNG/WebP (crisp, zero glow)
    if (wordmark) {
      const maxW = 790;
      const maxH = 540;
      const sc = Math.min(maxW / wordmark.width, maxH / wordmark.height);
      const dw = wordmark.width * sc;
      const dh = wordmark.height * sc;
      ctx.drawImage(wordmark, (W - dw) / 2, (H - dh) / 2 + 12, dw, dh);
    }
  };

  drawFolderBase(null);
  const tex = toTexture(c);

  const wm = new Image();
  wm.crossOrigin = 'anonymous';
  wm.onload = () => {
    drawFolderBase(wm);
    tex.needsUpdate = true;
  };
  wm.src = '/catherinehero.webp';

  return tex;
}

/** Complete 40-icon hand-sketched Tech Stack & Tools torn-edge sketchbook sheet (every language & tool from kattojsx) */
export function createToolsSlipTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 1560;
  const [c, ctx] = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  // Deterministic PRNG for organic hand-drawn Micron fineliner wobble
  let seed = 202604;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const jit = (amt: number) => (rnd() - 0.5) * amt;

  const sketchLine = (x1: number, y1: number, x2: number, y2: number, lw = 2.8, col = '#1c191c') => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ox = (dx / len) * 2.2;
    const oy = (dy / len) * 2.2;

    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.lineWidth = pass === 0 ? lw : lw * 0.58;
      ctx.globalAlpha = pass === 0 ? 0.92 : 0.44;
      const mx = (x1 + x2) / 2 + jit(2.8);
      const my = (y1 + y2) / 2 + jit(2.8);
      ctx.beginPath();
      ctx.moveTo(x1 - ox * (pass === 0 ? 0.55 : 0.18) + jit(1.6), y1 - oy * (pass === 0 ? 0.55 : 0.18) + jit(1.6));
      ctx.quadraticCurveTo(mx, my, x2 + ox * (pass === 0 ? 0.65 : 0.18) + jit(1.6), y2 + oy * (pass === 0 ? 0.65 : 0.18) + jit(1.6));
      ctx.stroke();
    }
    ctx.restore();
  };

  const sketchPoly = (pts: [number, number][], close = true, lw = 2.7, col = '#1c191c') => {
    for (let i = 0; i < pts.length - 1; i++) {
      sketchLine(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], lw, col);
    }
    if (close && pts.length > 2) {
      sketchLine(pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1], lw, col);
    }
  };

  const sketchBox = (cx: number, cy: number, halfW: number, halfH = halfW, lw = 2.7) => {
    sketchPoly(
      [
        [cx - halfW, cy - halfH],
        [cx + halfW, cy - halfH],
        [cx + halfW, cy + halfH],
        [cx - halfW, cy + halfH],
      ],
      true,
      lw
    );
  };

  const sketchHex = (cx: number, cy: number, r: number, lw = 2.7) => {
    const hex: [number, number][] = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      hex.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    sketchPoly(hex, true, lw);
  };

  const sketchEllipse = (cx: number, cy: number, rx: number, ry: number, rot = 0, lw = 2.6, col = '#1c191c') => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.strokeStyle = col;
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.lineWidth = pass === 0 ? lw : lw * 0.56;
      ctx.globalAlpha = pass === 0 ? 0.92 : 0.42;
      ctx.beginPath();
      const steps = 24;
      const startAng = jit(0.3);
      for (let i = 0; i <= steps + 1; i++) {
        const a = startAng + (i / steps) * Math.PI * 2;
        const rMod = 1 + jit(0.055);
        const px = Math.cos(a) * rx * rMod;
        const py = Math.sin(a) * ry * rMod;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  };

  const markerWash = (cx: number, cy: number, w: number, h: number, color: string, r = 14) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(jit(0.09));
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-w / 2 + jit(2.5), -h / 2 + jit(2.5), w, h, r);
    ctx.fill();
    ctx.restore();
  };

  const sketchHatch = (x: number, y: number, w: number, h: number, step = 9, col = 'rgba(28,25,28,0.18)') => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.4;
    for (let d = -h; d < w + h; d += step) {
      ctx.beginPath();
      ctx.moveTo(x + d + jit(1.6), y + h);
      ctx.lineTo(x + d + h * 0.7 + jit(1.6), y);
      ctx.stroke();
    }
    ctx.restore();
  };

  const inkText = (txt: string, cx: number, cy: number, size = 34) => {
    ctx.save();
    ctx.fillStyle = '#181518';
    ctx.font = `700 ${size}px "Caveat", cursive`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, cx, cy);
    ctx.restore();
  };

  const sketchShield = (cx: number, cy: number, txt: string, wash: string) => {
    markerWash(cx, cy, 68, 74, wash, 14);
    sketchPoly([
      [cx - 30, cy - 34],
      [cx + 30, cy - 34],
      [cx + 25, cy + 20],
      [cx, cy + 36],
      [cx - 25, cy + 20],
    ]);
    inkText(txt, cx, cy + 2, 38);
  };

  const sketchDb = (cx: number, cy: number, wash: string, badge?: string) => {
    markerWash(cx, cy, 68, 74, wash, 18);
    sketchEllipse(cx, cy - 22, 28, 10, 0, 2.5);
    sketchLine(cx - 28, cy - 22, cx - 28, cy + 20, 2.6);
    sketchLine(cx + 28, cy - 22, cx + 28, cy + 20, 2.6);
    ctx.save();
    ctx.strokeStyle = '#1c191c';
    ctx.lineWidth = 2.5;
    for (const dy of [-1, 20]) {
      ctx.beginPath();
      ctx.ellipse(cx + jit(1.2), cy + dy + jit(1.2), 28, 10, 0, 0.05, Math.PI - 0.05);
      ctx.stroke();
    }
    ctx.restore();
    if (badge) inkText(badge, cx, cy + 5, 22);
  };

  // --- Torn-edge sketchbook sheet silhouette ---
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 22);
  for (let x = 0; x <= W; x += 16) {
    ctx.lineTo(x, 15 + Math.sin(x * 0.14) * 5 + jit(9));
  }
  ctx.lineTo(W, H - 22);
  for (let x = W; x >= 0; x -= 16) {
    ctx.lineTo(x, H - 16 + Math.cos(x * 0.13) * 5 + jit(9));
  }
  ctx.closePath();
  ctx.clip();

  // Warm cream sketchbook paper + fine fiber speckles + faint dot grid
  ctx.fillStyle = '#f5f2ec';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 16000; i++) {
    ctx.fillStyle = `rgba(25,20,18,${rnd() * 0.032})`;
    ctx.fillRect(rnd() * W, rnd() * H, 2, 2);
  }
  ctx.fillStyle = 'rgba(28, 25, 28, 0.11)';
  for (let gx = 44; gx < W - 30; gx += 34) {
    for (let gy = 54; gy < H - 36; gy += 34) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Header: "tools & stack" + double sketchy crimson underline + hand-drawn red pencil
  ctx.fillStyle = '#181518';
  ctx.font = '700 92px "Caveat", cursive';
  ctx.textAlign = 'left';
  ctx.fillText('tools', 58, 126);
  sketchLine(56, 142, 232, 140, 4.8, '#dc2626');
  sketchLine(64, 149, 214, 148, 2.4, '#dc2626');

  ctx.save();
  ctx.translate(820, 102);
  ctx.rotate(-0.16);
  ctx.fillStyle = 'rgba(220, 38, 38, 0.86)';
  ctx.fillRect(-76, -13, 130, 26);
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.moveTo(54, -13);
  ctx.lineTo(90, 0);
  ctx.lineTo(54, 13);
  ctx.closePath();
  ctx.fill();
  sketchPoly(
    [
      [-76, -13],
      [54, -13],
      [90, 0],
      [54, 13],
      [-76, 13],
    ],
    true,
    3.2
  );
  sketchLine(54, -13, 54, 13, 2.8);
  sketchLine(-58, -13, -58, 13, 2.4);
  ctx.fillStyle = '#181518';
  ctx.beginPath();
  ctx.moveTo(76, -5);
  ctx.lineTo(90, 0);
  ctx.lineTo(76, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // --- ALL 40 Languages, Frameworks, Databases & Tools from Catherine's kattojsx Portfolio ---
  const allTools: { label: string; draw: (cx: number, cy: number) => void }[] = [
    // Row 1: Core Frontend
    {
      label: 'TypeScript',
      draw: (cx, cy) => {
        markerWash(cx, cy, 72, 72, 'rgba(59,130,246,0.24)', 10);
        sketchBox(cx, cy, 34);
        inkText('TS', cx + 6, cy + 8, 38);
      },
    },
    {
      label: 'JavaScript',
      draw: (cx, cy) => {
        markerWash(cx, cy, 72, 72, 'rgba(250,204,21,0.38)', 10);
        sketchBox(cx, cy, 34);
        inkText('JS', cx + 6, cy + 8, 38);
      },
    },
    {
      label: 'React',
      draw: (cx, cy) => {
        markerWash(cx, cy, 72, 72, 'rgba(6,182,212,0.18)', 36);
        sketchEllipse(cx, cy, 38, 15, 0, 2.4);
        sketchEllipse(cx, cy, 38, 15, Math.PI / 3, 2.4);
        sketchEllipse(cx, cy, 38, 15, -Math.PI / 3, 2.4);
        ctx.fillStyle = '#0891b2';
        ctx.beginPath();
        ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
        ctx.fill();
      },
    },
    {
      label: 'Next.js',
      draw: (cx, cy) => {
        markerWash(cx, cy, 74, 74, 'rgba(24,24,27,0.13)', 37);
        sketchEllipse(cx, cy, 35, 35, 0, 2.8);
        sketchLine(cx - 14, cy + 18, cx - 14, cy - 18, 3.4);
        sketchLine(cx - 14, cy - 18, cx + 21, cy + 28, 3.4);
        sketchLine(cx + 14, cy - 18, cx + 14, cy + 3, 3.0);
      },
    },
    {
      label: 'Tailwind',
      draw: (cx, cy) => {
        markerWash(cx, cy, 78, 52, 'rgba(14,165,233,0.22)', 18);
        const wave = (ox: number, oy: number) => {
          ctx.save();
          ctx.strokeStyle = '#1c191c';
          ctx.lineWidth = 2.7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ox - 28, oy + 3);
          ctx.bezierCurveTo(ox - 18, oy - 16, ox - 2, oy - 16, ox + 3, oy - 1);
          ctx.bezierCurveTo(ox + 8, oy + 12, ox + 22, oy + 10, ox + 28, oy - 4);
          ctx.stroke();
          ctx.restore();
        };
        wave(cx + 3, cy - 11);
        wave(cx - 3, cy + 12);
      },
    },

    // Row 2: More Frontend
    {
      label: 'Zustand',
      draw: (cx, cy) => {
        // Cute sketched Zustand bear face!
        markerWash(cx, cy, 72, 72, 'rgba(180,83,9,0.20)', 36);
        sketchEllipse(cx - 22, cy - 22, 11, 11, 0, 2.4);
        sketchEllipse(cx + 22, cy - 22, 11, 11, 0, 2.4);
        sketchEllipse(cx, cy + 2, 29, 26, 0, 2.6);
        ctx.fillStyle = '#181518';
        ctx.beginPath();
        ctx.arc(cx - 10, cy - 2, 3.2, 0, Math.PI * 2);
        ctx.arc(cx + 10, cy - 2, 3.2, 0, Math.PI * 2);
        ctx.fill();
        sketchEllipse(cx, cy + 10, 7, 5, 0, 2.2);
      },
    },
    {
      label: 'TanStack Q',
      draw: (cx, cy) => {
        markerWash(cx, cy, 74, 70, 'rgba(239,68,68,0.20)', 18);
        sketchPoly([
          [cx, cy - 30],
          [cx + 32, cy - 14],
          [cx, cy + 2],
          [cx - 32, cy - 14],
        ]);
        sketchPoly(
          [
            [cx - 30, cy + 2],
            [cx, cy + 17],
            [cx + 30, cy + 2],
          ],
          false
        );
        sketchPoly(
          [
            [cx - 30, cy + 16],
            [cx, cy + 31],
            [cx + 30, cy + 16],
          ],
          false
        );
      },
    },
    {
      label: 'TanStack R',
      draw: (cx, cy) => {
        markerWash(cx, cy, 74, 70, 'rgba(16,185,129,0.20)', 18);
        sketchEllipse(cx - 20, cy + 18, 9, 9, 0, 2.5);
        sketchEllipse(cx + 20, cy - 18, 9, 9, 0, 2.5);
        sketchEllipse(cx + 20, cy + 18, 8, 8, 0, 2.5);
        sketchLine(cx - 12, cy + 12, cx + 12, cy - 12, 2.8);
        sketchLine(cx - 10, cy + 18, cx + 12, cy + 18, 2.6);
      },
    },
    {
      label: 'Vue',
      draw: (cx, cy) => {
        markerWash(cx, cy, 72, 68, 'rgba(16,185,129,0.24)', 16);
        sketchPoly([
          [cx - 34, cy - 28],
          [cx - 12, cy - 28],
          [cx, cy - 6],
          [cx + 12, cy - 28],
          [cx + 34, cy - 28],
          [cx, cy + 34],
        ]);
        sketchPoly(
          [
            [cx - 20, cy - 28],
            [cx, cy + 12],
            [cx + 20, cy - 28],
          ],
          false,
          2.4
        );
      },
    },
    {
      label: 'Svelte',
      draw: (cx, cy) => {
        markerWash(cx, cy, 66, 74, 'rgba(249,115,22,0.26)', 24);
        sketchPoly([
          [cx + 18, cy - 30],
          [cx - 22, cy - 12],
          [cx + 16, cy + 2],
          [cx - 20, cy + 32],
          [cx + 22, cy + 12],
          [cx - 14, cy - 2],
        ]);
      },
    },

    // Row 3: Web Core & Python Backend
    {
      label: 'HTML5',
      draw: (cx, cy) => sketchShield(cx, cy, '5', 'rgba(234,88,12,0.24)'),
    },
    {
      label: 'CSS3',
      draw: (cx, cy) => sketchShield(cx, cy, '3', 'rgba(37,99,235,0.24)'),
    },
    {
      label: 'Python',
      draw: (cx, cy) => {
        markerWash(cx - 10, cy - 12, 42, 38, 'rgba(37,99,235,0.25)', 12);
        markerWash(cx + 10, cy + 12, 42, 38, 'rgba(234,179,8,0.34)', 12);
        sketchPoly(
          [
            [cx - 18, cy - 8],
            [cx - 18, cy - 28],
            [cx + 14, cy - 28],
            [cx + 14, cy - 2],
            [cx - 32, cy - 2],
            [cx - 32, cy + 16],
            [cx - 16, cy + 16],
          ],
          false,
          2.6
        );
        sketchPoly(
          [
            [cx + 18, cy + 8],
            [cx + 18, cy + 28],
            [cx - 14, cy + 28],
            [cx - 14, cy + 2],
            [cx + 32, cy + 2],
            [cx + 32, cy - 16],
            [cx + 16, cy - 16],
          ],
          false,
          2.6
        );
        sketchEllipse(cx - 7, cy - 18, 3, 3, 0, 2.2);
        sketchEllipse(cx + 7, cy + 18, 3, 3, 0, 2.2);
      },
    },
    {
      label: 'FastAPI',
      draw: (cx, cy) => {
        markerWash(cx, cy, 74, 74, 'rgba(20,184,166,0.26)', 37);
        sketchEllipse(cx, cy, 35, 35, 0, 2.7);
        sketchPoly([
          [cx + 5, cy - 24],
          [cx - 16, cy + 3],
          [cx - 2, cy + 3],
          [cx - 7, cy + 24],
          [cx + 16, cy - 3],
          [cx + 2, cy - 3],
        ]);
      },
    },
    {
      label: 'Django',
      draw: (cx, cy) => {
        markerWash(cx, cy, 72, 72, 'rgba(21,128,61,0.25)', 14);
        sketchBox(cx, cy, 33);
        inkText('dj', cx, cy + 4, 44);
      },
    },

    // Row 4: Backend & Runtimes
    {
      label: 'Flask',
      draw: (cx, cy) => {
        markerWash(cx, cy, 70, 74, 'rgba(100,116,139,0.20)', 20);
        sketchPoly([
          [cx - 11, cy - 32],
          [cx + 11, cy - 32],
          [cx + 9, cy - 10],
          [cx + 28, cy + 28],
          [cx - 28, cy + 28],
          [cx - 9, cy - 10],
        ]);
        sketchLine(cx - 18, cy + 12, cx + 18, cy + 12, 2.2);
        sketchEllipse(cx - 4, cy + 20, 3.5, 3.5, 0, 2.0);
        sketchEllipse(cx + 7, cy + 18, 2.5, 2.5, 0, 2.0);
      },
    },
    {
      label: 'Node.js',
      draw: (cx, cy) => {
        markerWash(cx, cy, 72, 74, 'rgba(34,197,94,0.24)', 18);
        sketchHex(cx, cy, 36);
        inkText('node', cx, cy + 2, 30);
      },
    },
    {
      label: 'PHP',
      draw: (cx, cy) => {
        markerWash(cx, cy, 80, 52, 'rgba(99,102,241,0.24)', 26);
        sketchEllipse(cx, cy, 38, 24, 0, 2.7);
        inkText('php', cx, cy + 2, 32);
      },
    },
    {
      label: 'PostgreSQL',
      draw: (cx, cy) => sketchDb(cx, cy, 'rgba(59,130,246,0.22)', 'PG'),
    },
    {
      label: 'MySQL',
      draw: (cx, cy) => sketchDb(cx, cy, 'rgba(14,165,233,0.22)', 'SQL'),
    },

    // Row 5: Cloud DBs & ORMs
    {
      label: 'Supabase',
      draw: (cx, cy) => {
        markerWash(cx, cy, 72, 74, 'rgba(16,185,129,0.26)', 18);
        sketchPoly([
          [cx + 4, cy - 34],
          [cx - 26, cy + 4],
          [cx + 2, cy + 4],
          [cx - 4, cy + 34],
          [cx + 26, cy - 4],
          [cx - 2, cy - 4],
        ]);
      },
    },
    {
      label: 'Firebase',
      draw: (cx, cy) => {
        markerWash(cx, cy, 68, 74, 'rgba(245,158,11,0.28)', 18);
        sketchPoly([
          [cx - 24, cy + 20],
          [cx - 14, cy - 32],
          [cx + 2, cy - 6],
          [cx + 16, cy - 22],
          [cx + 24, cy + 20],
          [cx, cy + 34],
        ]);
        sketchLine(cx - 24, cy + 20, cx + 16, cy - 22, 2.2);
      },
    },
    {
      label: 'TursoDB',
      draw: (cx, cy) => sketchDb(cx, cy, 'rgba(45,212,191,0.24)', 'TD'),
    },
    {
      label: 'Drizzle',
      draw: (cx, cy) => {
        markerWash(cx, cy, 74, 70, 'rgba(132,204,22,0.28)', 16);
        // Iconic 3 slanted Drizzle raindrop slashes!
        for (const ox of [-22, 0, 22]) {
          sketchLine(cx + ox - 8, cy + 22, cx + ox + 10, cy - 22, 5.2, '#1c191c');
        }
      },
    },
    {
      label: 'Prisma',
      draw: (cx, cy) => {
        markerWash(cx, cy, 70, 74, 'rgba(99,102,241,0.22)', 16);
        sketchPoly([
          [cx - 2, cy - 34],
          [cx + 28, cy + 22],
          [cx - 10, cy + 34],
          [cx - 28, cy + 12],
        ]);
        sketchLine(cx - 2, cy - 34, cx - 10, cy + 34, 2.4);
      },
    },

    // Row 6: Mobile, AI & Core Languages
    {
      label: 'CNN & YOLO',
      draw: (cx, cy) => {
        markerWash(cx, cy, 76, 68, 'rgba(239,68,68,0.22)', 18);
        // Bounding-box corner brackets + computer vision eye
        sketchPoly(
          [
            [cx - 32, cy - 16],
            [cx - 32, cy - 30],
            [cx - 18, cy - 30],
          ],
          false,
          2.8
        );
        sketchPoly(
          [
            [cx + 18, cy - 30],
            [cx + 32, cy - 30],
            [cx + 32, cy - 16],
          ],
          false,
          2.8
        );
        sketchPoly(
          [
            [cx - 32, cy + 16],
            [cx - 32, cy + 30],
            [cx - 18, cy + 30],
          ],
          false,
          2.8
        );
        sketchPoly(
          [
            [cx + 18, cy + 30],
            [cx + 32, cy + 30],
            [cx + 32, cy + 16],
          ],
          false,
          2.8
        );
        sketchEllipse(cx, cy, 22, 13, 0, 2.5);
        sketchEllipse(cx, cy, 6, 6, 0, 2.4);
      },
    },
    {
      label: 'React Native',
      draw: (cx, cy) => {
        markerWash(cx, cy, 64, 76, 'rgba(6,182,212,0.22)', 14);
        sketchBox(cx, cy, 24, 34);
        sketchEllipse(cx, cy, 16, 7, 0.5, 2.0);
        sketchEllipse(cx, cy, 16, 7, -0.5, 2.0);
        sketchLine(cx - 6, cy + 28, cx + 6, cy + 28, 2.4);
      },
    },
    {
      label: 'Java',
      draw: (cx, cy) => {
        markerWash(cx, cy, 72, 74, 'rgba(239,68,68,0.20)', 18);
        // Steaming coffee cup sketch
        sketchPoly([
          [cx - 22, cy - 4],
          [cx + 18, cy - 4],
          [cx + 14, cy + 26],
          [cx - 18, cy + 26],
        ]);
        sketchEllipse(cx + 21, cy + 10, 8, 9, 0, 2.4);
        sketchLine(cx - 8, cy - 12, cx - 4, cy - 28, 2.3);
        sketchLine(cx + 4, cy - 12, cx + 8, cy - 28, 2.3);
        sketchLine(cx - 24, cy + 32, cx + 22, cy + 32, 2.6);
      },
    },
    {
      label: 'C++',
      draw: (cx, cy) => {
        markerWash(cx, cy, 74, 74, 'rgba(37,99,235,0.24)', 18);
        sketchHex(cx, cy, 36);
        inkText('C++', cx, cy + 2, 32);
      },
    },
    {
      label: 'Jupyter',
      draw: (cx, cy) => {
        markerWash(cx, cy, 74, 74, 'rgba(249,115,22,0.24)', 37);
        sketchEllipse(cx, cy, 22, 22, 0, 2.6);
        sketchEllipse(cx, cy, 38, 12, -0.35, 2.6);
        sketchEllipse(cx - 26, cy - 22, 5, 5, 0, 2.2);
        sketchEllipse(cx + 24, cy + 22, 4, 4, 0, 2.2);
      },
    },

    // Row 7: AI & Frontier Dev Tools
    {
      label: 'Antigravity',
      draw: (cx, cy) => {
        markerWash(cx, cy, 74, 74, 'rgba(139,92,246,0.24)', 37);
        // Iconic 4-point sparkle star
        sketchPoly([
          [cx, cy - 34],
          [cx + 9, cy - 9],
          [cx + 34, cy],
          [cx + 9, cy + 9],
          [cx, cy + 34],
          [cx - 9, cy + 9],
          [cx - 34, cy],
          [cx - 9, cy - 9],
        ]);
      },
    },
    {
      label: 'Codex',
      draw: (cx, cy) => {
        markerWash(cx, cy, 76, 68, 'rgba(24,24,27,0.14)', 14);
        sketchBox(cx, cy, 34, 28);
        sketchPoly(
          [
            [cx - 20, cy - 10],
            [cx - 8, cy],
            [cx - 20, cy + 10],
          ],
          false,
          3.0
        );
        sketchLine(cx, cy + 10, cx + 20, cy + 10, 3.0);
      },
    },
    {
      label: 'Colab',
      draw: (cx, cy) => {
        markerWash(cx, cy, 80, 54, 'rgba(245,158,11,0.30)', 26);
        sketchEllipse(cx - 14, cy, 17, 17, 0, 2.8);
        sketchEllipse(cx + 14, cy, 17, 17, 0, 2.8);
        inkText('CO', cx, cy + 2, 26);
      },
    },
    {
      label: 'Ultralytics',
      draw: (cx, cy) => {
        markerWash(cx, cy, 74, 74, 'rgba(59,130,246,0.24)', 16);
        sketchBox(cx, cy, 33);
        sketchLine(cx - 18, cy - 16, cx + 18, cy + 16, 2.5);
        sketchLine(cx + 18, cy - 16, cx - 18, cy + 16, 2.5);
        sketchEllipse(cx, cy, 14, 14, 0, 2.8);
      },
    },
    {
      label: 'VLMs',
      draw: (cx, cy) => {
        markerWash(cx, cy, 74, 74, 'rgba(236,72,153,0.22)', 37);
        // Neural circuit nodes
        const nodes: [number, number][] = [
          [cx - 22, cy - 16],
          [cx - 22, cy + 16],
          [cx, cy - 26],
          [cx, cy + 26],
          [cx + 22, cy],
        ];
        sketchLine(nodes[0][0], nodes[0][1], nodes[2][0], nodes[2][1], 2.2);
        sketchLine(nodes[0][0], nodes[0][1], nodes[4][0], nodes[4][1], 2.2);
        sketchLine(nodes[1][0], nodes[1][1], nodes[3][0], nodes[3][1], 2.2);
        sketchLine(nodes[1][0], nodes[1][1], nodes[4][0], nodes[4][1], 2.2);
        sketchLine(nodes[2][0], nodes[2][1], nodes[4][0], nodes[4][1], 2.2);
        sketchLine(nodes[3][0], nodes[3][1], nodes[4][0], nodes[4][1], 2.2);
        nodes.forEach(([nx, ny]) => {
          ctx.fillStyle = '#f5f2ec';
          ctx.beginPath();
          ctx.arc(nx, ny, 6, 0, Math.PI * 2);
          ctx.fill();
          sketchEllipse(nx, ny, 6, 6, 0, 2.4);
        });
      },
    },

    // Row 8: Creative, Design & 3D
    {
      label: 'Figma',
      draw: (cx, cy) => {
        const r = 11.5;
        [
          { x: cx - r, y: cy - r * 2, col: 'rgba(239,68,68,0.34)' },
          { x: cx + r, y: cy - r * 2, col: 'rgba(251,146,60,0.34)' },
          { x: cx - r, y: cy, col: 'rgba(168,85,247,0.34)' },
          { x: cx + r, y: cy, col: 'rgba(56,189,248,0.34)' },
          { x: cx - r, y: cy + r * 2, col: 'rgba(34,197,94,0.34)' },
        ].forEach((p) => {
          ctx.fillStyle = p.col;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
          sketchEllipse(p.x, p.y, r, r, 0, 2.3);
        });
      },
    },
    {
      label: 'Photoshop',
      draw: (cx, cy) => {
        markerWash(cx, cy, 72, 72, 'rgba(37,99,235,0.28)', 12);
        sketchBox(cx, cy, 33);
        inkText('Ps', cx, cy + 4, 42);
      },
    },
    {
      label: 'Canva',
      draw: (cx, cy) => {
        markerWash(cx, cy, 74, 74, 'rgba(6,182,212,0.28)', 37);
        sketchEllipse(cx, cy, 35, 35, 0, 2.7);
        inkText('C', cx, cy + 2, 46);
      },
    },
    {
      label: 'CapCut',
      draw: (cx, cy) => {
        markerWash(cx, cy, 74, 68, 'rgba(24,24,27,0.14)', 14);
        sketchBox(cx, cy, 33, 26);
        sketchPoly([
          [cx - 10, cy - 12],
          [cx + 14, cy],
          [cx - 10, cy + 12],
        ]);
      },
    },
    {
      label: 'Three.js',
      draw: (cx, cy) => {
        markerWash(cx, cy, 72, 70, 'rgba(239,68,68,0.20)', 16);
        const top: [number, number] = [cx - 2, cy - 34];
        const bl: [number, number] = [cx - 34, cy + 30];
        const br: [number, number] = [cx + 36, cy + 18];
        const m1: [number, number] = [(top[0] + bl[0]) / 2, (top[1] + bl[1]) / 2];
        const m2: [number, number] = [(top[0] + br[0]) / 2, (top[1] + br[1]) / 2];
        const m3: [number, number] = [(bl[0] + br[0]) / 2, (bl[1] + br[1]) / 2];
        sketchHatch(cx - 34, cy - 34, 70, 66, 12, 'rgba(220,38,38,0.12)');
        sketchPoly([top, bl, br], true, 2.8);
        sketchPoly([m1, m2, m3], true, 2.2);
      },
    },
  ];

  // Lay out ALL 40 sketched icons in a crisp 5 × 8 sketchbook grid!
  const cols = 5;
  const colXs = [122, 317, 512, 707, 902];
  const startY = 236;
  const rowStride = 166;

  allTools.forEach((tool, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = colXs[col];
    const cy = startY + row * rowStride;

    tool.draw(cx, cy);

    ctx.save();
    ctx.fillStyle = '#1c191c';
    ctx.font = '700 28px "Caveat", cursive';
    ctx.textAlign = 'center';
    ctx.fillText(tool.label, cx, cy + 62);
    ctx.restore();
  });

  ctx.restore();
  return toTexture(c);
}

/** Mixed-Paper Zine Note Sheets inside the folder — each sheet uses a distinct physical paper stock:
 *  - Experience: Cool slate-blue Engineering Graph-Grid Paper + masking tape + folder-tab software icons
 *  - Organizations: Torn Spiral-Bound Notebook Paper + wire paperclip + rounded outline pills + MBTI ENFJ
 *  - Education: Warm Textured Vintage Kraft/Cream Paper + masking-taped verified certificates
 */
export function createNoteSheetTexture(_bgColor: string, title: string, _lines: string[]): THREE.CanvasTexture {
  const W = 768;
  const H = 1024;
  const [c, ctx] = makeCanvas(W, H);
  const tex = toTexture(c);
  const key = title.toLowerCase();

  const loadedImgs = new Map<string, HTMLImageElement>();

  // Helper: translucent masking tape strip
  const drawMaskingTape = (cx: number, cy: number, w: number, h: number, rot: number, tint = 'rgba(246, 244, 236, 0.78)') => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.shadowColor = 'rgba(0,0,0,0.10)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2);
    ctx.lineTo(w / 2, -h / 2 + 2);
    ctx.lineTo(w / 2 - 4, h / 2);
    ctx.lineTo(-w / 2 + 3, h / 2 - 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  };

  // Helper: realistic silver wire paperclip clipped on top-left corner
  const drawPaperclip = (x: number, y: number, rot = 0.42) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Soft drop shadow
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-16, 48);
    ctx.lineTo(-16, -24);
    ctx.arc(0, -24, 16, Math.PI, 0, false);
    ctx.lineTo(16, 54);
    ctx.arc(3, 54, 13, 0, Math.PI, false);
    ctx.lineTo(-10, -10);
    ctx.stroke();
    // Metallic wire body
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 6.5;
    ctx.stroke();
    // Specular highlight
    ctx.strokeStyle = '#d4d4d8';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  };

  // Helper: outlined pill header (like TARLAC STATE UNIVERSITY in reference)
  const drawOutlinePill = (x: number, y: number, w: number, h: number, label: string, bg = '#ffffff') => {
    ctx.save();
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.fillStyle = '#18181b';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 22, y + h / 2 + 1);
    ctx.restore();
  };

  // Helper: folder-tab software icon card (Ps, TS, Fg, Py, etc. like reference)
  const drawFolderIcon = (
    x: number,
    y: number,
    w: number,
    h: number,
    bodyCol: string,
    tabCol: string,
    fgCol: string,
    glyph: string,
    level: string
  ) => {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.16)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;

    // Back tab
    ctx.fillStyle = tabCol;
    ctx.beginPath();
    ctx.roundRect(x, y - 14, w * 0.48, 28, [8, 8, 0, 0]);
    ctx.fill();

    // Main folder card body
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.shadowColor = 'transparent';

    // Top inner rim highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Glyph
    ctx.fillStyle = fgCol;
    ctx.font = '800 44px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, x + w / 2, y + h / 2 + 2);

    // Proficiency label below
    ctx.fillStyle = '#1e293b';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillText(level, x + w / 2, y + h + 22);
    ctx.restore();
  };

  // Helper: taped photo/cert card
  const drawTapedPhoto = (
    cx: number,
    cy: number,
    w: number,
    h: number,
    rot: number,
    src: string
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.shadowColor = 'rgba(0,0,0,0.18)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16);
    ctx.shadowColor = 'transparent';
    const img = loadedImgs.get(src);
    if (img && img.naturalWidth > 0) {
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    } else {
      ctx.fillStyle = '#27272a';
      ctx.fillRect(-w / 2, -h / 2, w, h);
    }
    // Translucent masking tape holding top edge
    drawMaskingTape(0, -h / 2 - 6, 86, 24, -0.04, 'rgba(250, 246, 232, 0.84)');
    ctx.restore();
  };

  const renderAll = () => {
    ctx.clearRect(0, 0, W, H);
    ctx.save();

    if (key.includes('experience')) {
      // =========================================================================
      // PAPER TYPE 1: COOL ENGINEERING GRAPH-GRID PAPER + MASKING TAPE
      // =========================================================================
      ctx.fillStyle = '#edf1f6';
      ctx.fillRect(0, 0, W, H);

      // Subtle paper grain
      for (let i = 0; i < 4000; i++) {
        ctx.fillStyle = `rgba(15,23,42,${(i % 6) * 0.004})`;
        ctx.fillRect((i * 197) % W, (i * 313) % H, 2, 2);
      }

      // Crisp 28px engineering graph grid
      const step = 28;
      for (let gx = 0; gx <= W; gx += step) {
        ctx.strokeStyle = gx % (step * 5) === 0 ? 'rgba(100,116,139,0.28)' : 'rgba(148,163,184,0.22)';
        ctx.lineWidth = gx % (step * 5) === 0 ? 1.4 : 1;
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 0; gy <= H; gy += step) {
        ctx.strokeStyle = gy % (step * 5) === 0 ? 'rgba(100,116,139,0.28)' : 'rgba(148,163,184,0.22)';
        ctx.lineWidth = gy % (step * 5) === 0 ? 1.4 : 1;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      // Subtle dark-edge border on right/bottom like stacked graph pad
      ctx.fillStyle = 'rgba(30,41,59,0.16)';
      ctx.fillRect(W - 8, 0, 8, H);

      // Top-left masking tape
      drawMaskingTape(96, 26, 148, 36, -0.18, 'rgba(248, 247, 240, 0.82)');

      // Section 1: WORK EXPERIENCES
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 34px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('WORK EXPERIENCES', 54, 108);

      const roles = [
        {
          org: 'KATTO.JSX STUDIO · FREELANCE',
          title: 'FULL-STACK & AI ENGINEER',
          meta: '2024 – ONGOING · TUNAEYE · CROSSCERT · KIESIS',
        },
        {
          org: 'CETSO & HCDC CAMPUS MEDIA',
          title: 'VISUAL & 3D WEB DESIGNER',
          meta: '2023 – ONGOING · PUBMATS · BRANDING · 3D WEB',
        },
        {
          org: 'FOR GIRLS WHO BUILD PH',
          title: 'BUILDER & PRODUCT CREATOR',
          meta: '2024 – 2026 · COMMUNITY & SHIPPED APPS',
        },
      ];

      roles.forEach((r, idx) => {
        const ry = 158 + idx * 102;
        ctx.fillStyle = '#475569';
        ctx.font = 'italic 600 18px "JetBrains Mono", monospace';
        ctx.fillText(r.org, 60, ry);
        ctx.fillStyle = '#0f172a';
        ctx.font = '800 24px "JetBrains Mono", monospace';
        ctx.fillText(r.title, 76, ry + 32);
        ctx.fillStyle = '#1d4ed8';
        ctx.font = '600 17px "JetBrains Mono", monospace';
        ctx.fillText(r.meta, 76, ry + 60);
      });

      // Section 2: SOFTWARE EXPERTISE (folder-tab icon grid!)
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 30px "JetBrains Mono", monospace';
      ctx.fillText('SOFTWARE EXPERTISE', 54, 492);

      drawFolderIcon(62, 534, 136, 106, '#001e36', '#0c4a6e', '#31a8ff', 'Ps', 'ADVANCED');
      drawFolderIcon(232, 534, 136, 106, '#1e3a8a', '#3b82f6', '#ffffff', 'TS', 'ADVANCED');
      drawFolderIcon(402, 534, 136, 106, '#18181b', '#52525b', '#f43f5e', 'Fg', 'ADVANCED');
      drawFolderIcon(572, 534, 136, 106, '#0f172a', '#38bdf8', '#38bdf8', '⚛', 'ADVANCED');

      drawFolderIcon(140, 696, 136, 106, '#14532d', '#22c55e', '#fde047', 'Py', 'INTERMEDIATE');
      drawFolderIcon(316, 696, 136, 106, '#0e7490', '#22d3ee', '#ffffff', 'Cv', 'ADVANCED');
      drawFolderIcon(492, 696, 136, 106, '#450a0a', '#dc2626', '#fca5a5', '3D', 'INTERMEDIATE');

      // Section 3: AREA OF EXPERTISE
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 28px "JetBrains Mono", monospace';
      ctx.fillText('AREA OF EXPERTISE', 54, 874);

      const areasL = ['FULL-STACK WEB', 'COMPUTER VISION', '3D INTERACTIVE UI'];
      const areasR = ['BRAND IDENTITY', 'UI / UX DESIGN', 'PUBMATS & MERCH'];
      ctx.fillStyle = '#1e293b';
      ctx.font = '600 19px "JetBrains Mono", monospace';
      areasL.forEach((a, i) => ctx.fillText(a, 74, 912 + i * 30));
      areasR.forEach((a, i) => ctx.fillText(a, 396, 912 + i * 30));

      // Translucent masking tape across bottom-right corner (signature reference touch!)
      drawMaskingTape(W - 96, H - 52, 190, 52, -0.24, 'rgba(248, 246, 238, 0.86)');
    } else if (key.includes('org')) {
      // =========================================================================
      // PAPER TYPE 2: TORN SPIRAL-BOUND NOTEBOOK PAPER + WIRE PAPERCLIP
      // =========================================================================
      // Left dark backing strip for spiral punch holes
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, 58, H);

      // Torn cool-white notebook sheet
      ctx.beginPath();
      ctx.moveTo(42, 0);
      ctx.lineTo(W, 0);
      ctx.lineTo(W, H - 14);
      for (let x = W; x >= 42; x -= 18) {
        ctx.lineTo(x, H - 10 - Math.sin(x * 0.19) * 4);
      }
      ctx.closePath();
      ctx.fillStyle = '#f8f9fb';
      ctx.fill();

      // Subtle paper fiber noise
      for (let i = 0; i < 4200; i++) {
        ctx.fillStyle = `rgba(0,0,0,${(i % 6) * 0.004})`;
        ctx.fillRect(42 + ((i * 211) % (W - 42)), (i * 293) % H, 2, 2);
      }

      // Faint blue horizontal notebook rules
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.lineWidth = 1.2;
      for (let y = 148; y < H - 30; y += 36) {
        ctx.beginPath();
        ctx.moveTo(56, y);
        ctx.lineTo(W - 24, y);
        ctx.stroke();
      }

      // Punched spiral binding notches along left edge (matching reference!)
      for (let sy = 56; sy < H - 36; sy += 66) {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(44, sy, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(0, sy - 6, 44, 12);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(0, sy - 3, 38, 4);
      }

      // Wire paperclip clipped at top-left!
      drawPaperclip(72, 62, 0.44);

      // Header
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 36px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('EXTRACURRICULAR', 112, 102);
      ctx.fillText('& ORGANIZATIONS', 112, 144);

      // MBTI ENFJ stamp badge at top-right
      ctx.save();
      ctx.fillStyle = '#fef2f2';
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(536, 74, 186, 44, 22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b91c1c';
      ctx.font = '800 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('MBTI · ENFJ', 629, 102);
      ctx.restore();

      // Outlined institution pills + cobalt-blue date lines (4 distinct orgs — FGWB & GDG separated!)
      drawOutlinePill(92, 174, 616, 42, 'HCDC INFORMATION TECH SOCIETY (ITS)');
      ctx.fillStyle = '#1d4ed8';
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('2023–PRESENT', 102, 240);
      ctx.fillStyle = '#1e293b';
      ctx.font = '500 18px "JetBrains Mono", monospace';
      ctx.fillText('TECH BUILDER & MEDIA CREATIVE', 274, 240);

      drawOutlinePill(92, 266, 616, 42, 'CETSO · ENG & TECH STUDENTS ORG');
      ctx.fillStyle = '#1d4ed8';
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText('2024–PRESENT', 102, 332);
      ctx.fillStyle = '#1e293b';
      ctx.font = '500 18px "JetBrains Mono", monospace';
      ctx.fillText('ELECTIONS 2026 & PUBMATS / ROSTERS', 274, 332);

      drawOutlinePill(92, 358, 616, 42, 'FOR GIRLS WHO BUILD PH');
      ctx.fillStyle = '#1d4ed8';
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText('2024–PRESENT', 102, 424);
      ctx.fillStyle = '#1e293b';
      ctx.font = '500 18px "JetBrains Mono", monospace';
      ctx.fillText('VERIFIED BUILDER CARD #FGWB-34799', 274, 424);

      drawOutlinePill(92, 450, 616, 42, 'GDG DAVAO · GOOGLE DEV GROUPS');
      ctx.fillStyle = '#1d4ed8';
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText('2024–PRESENT', 102, 516);
      ctx.fillStyle = '#1e293b';
      ctx.font = '500 18px "JetBrains Mono", monospace';
      ctx.fillText('COMMUNITY BUILDER · DAVAO CITY PH', 274, 516);

      // Bottom taped featured design prints
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 22px "JetBrains Mono", monospace';
      ctx.fillText('FEATURED ORG VISUALS', 96, 588);

      drawTapedPhoto(244, 774, 244, 244, -0.05, '/designs/pubmat_media.webp');
      drawTapedPhoto(538, 772, 244, 244, 0.04, '/designs/roster_redzone.webp');
    } else {
      // =========================================================================
      // PAPER TYPE 3: WARM VINTAGE KRAFT / CREAM TEXTURED PAPER + WASHI TAPE
      // =========================================================================
      ctx.fillStyle = '#ede2cf';
      ctx.fillRect(0, 0, W, H);

      // Rich organic kraft paper fibers & flecks
      for (let i = 0; i < 9000; i++) {
        const px = (i * 199) % W;
        const py = (i * 317) % H;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(120, 86, 46, 0.08)' : 'rgba(255, 252, 244, 0.14)';
        ctx.fillRect(px, py, (i % 4) + 1, 2);
      }

      // Subtle warm vintage border vignette
      ctx.strokeStyle = 'rgba(120, 86, 46, 0.22)';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, W - 10, H - 10);

      // Diagonal masking tape strips on top-right & bottom-left
      drawMaskingTape(W - 84, 34, 152, 34, 0.24, 'rgba(220, 38, 38, 0.24)');
      drawMaskingTape(90, H - 36, 160, 36, 0.2, 'rgba(250, 246, 232, 0.80)');

      // Header
      ctx.fillStyle = '#292018';
      ctx.font = '800 36px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('EDUCATIONAL', 54, 96);
      ctx.fillText('BACKGROUND', 54, 138);

      // Outlined university pill on warm paper
      drawOutlinePill(52, 166, 650, 48, 'HOLY CROSS OF DAVAO COLLEGE', '#faf5eb');

      ctx.fillStyle = '#1d4ed8';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillText('2022–PRESENT', 58, 248);

      ctx.fillStyle = '#292018';
      ctx.font = '800 21px "JetBrains Mono", monospace';
      ctx.fillText('BSIT · 4TH YEAR STUDENT', 248, 248);

      // Highlighted Consistent Dean's Lister honor badge!
      ctx.save();
      ctx.fillStyle = 'rgba(220, 38, 38, 0.13)';
      ctx.strokeStyle = 'rgba(185, 28, 28, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(246, 264, 412, 34, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#991b1b';
      ctx.font = '800 18px "JetBrains Mono", monospace';
      ctx.fillText("★ CONSISTENT DEAN'S LISTER", 264, 287);
      ctx.restore();

      // Divider dashed line
      ctx.save();
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = 'rgba(87, 71, 54, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(52, 318);
      ctx.lineTo(W - 52, 318);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#292018';
      ctx.font = '800 26px "JetBrains Mono", monospace';
      ctx.fillText('VERIFIED CERTIFICATES', 54, 366);

      // 2×2 Masking-Taped Real Certificates
      drawTapedPhoto(212, 514, 274, 198, -0.035, '/certs/cert_1.webp');
      drawTapedPhoto(546, 522, 274, 198, 0.035, '/certs/cert_2.webp');
      drawTapedPhoto(216, 774, 274, 198, 0.03, '/certs/cert_3.webp');
      drawTapedPhoto(544, 780, 274, 198, -0.035, '/certs/cert_4.webp');

      ctx.fillStyle = '#574736';
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText('BITDEGREE · CETSO · CODECHUM · GDG DAVAO', 58, 954);
    }

    // Tactile physical paper creases, fold highlights & subtle aged edge wear across all 3 note sheets!
    ctx.save();
    // Subtle center fold shadow/highlight
    const foldGrad = ctx.createLinearGradient(0, H * 0.46, 0, H * 0.54);
    foldGrad.addColorStop(0, 'rgba(0,0,0,0)');
    foldGrad.addColorStop(0.48, 'rgba(20,16,12,0.065)');
    foldGrad.addColorStop(0.52, 'rgba(255,255,255,0.14)');
    foldGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = foldGrad;
    ctx.fillRect(0, H * 0.46, W, H * 0.08);

    // Diagonal light corner crease + soft paper edge vignette
    const diagGrad = ctx.createLinearGradient(W * 0.55, 0, W, H * 0.45);
    diagGrad.addColorStop(0, 'rgba(0,0,0,0)');
    diagGrad.addColorStop(0.5, 'rgba(0,0,0,0.045)');
    diagGrad.addColorStop(0.53, 'rgba(255,255,255,0.12)');
    diagGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = diagGrad;
    ctx.fillRect(0, 0, W, H);

    // Organic cotton/paper fiber speckles
    for (let i = 0; i < 6500; i++) {
      const fx = (i * 233 + (i >> 3) * 19) % W;
      const fy = (i * 389 + (i >> 2) * 31) % H;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(30,22,14,0.055)' : 'rgba(255,255,255,0.09)';
      ctx.fillRect(fx, fy, (i % 3) + 1, 1.5);
    }
    ctx.restore();

    ctx.restore();
    tex.needsUpdate = true;
  };

  // Preload real artwork & certificates onto sheets 2 and 3
  const urlsToLoad = key.includes('org')
    ? ['/designs/pubmat_media.webp', '/designs/roster_redzone.webp']
    : key.includes('school')
      ? ['/certs/cert_1.webp', '/certs/cert_2.webp', '/certs/cert_3.webp', '/certs/cert_4.webp']
      : [];

  renderAll();
  urlsToLoad.forEach((src) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImgs.set(src, img);
      renderAll();
    };
    img.src = src;
  });

  return tex;
}

/** Hand-Doodled Lined-Notebook Bio Sheet (Taped Polaroid on Left + Catherine's Exact Bio + Checkboxes & Doodles!) */
export function createBioSheetTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 720;
  const [c, ctx] = makeCanvas(W, H);

  // 1. Warm cream lined notebook paper stock
  ctx.fillStyle = '#f5f2ea';
  ctx.fillRect(0, 0, W, H);

  // Organic paper grain fibers
  for (let i = 0; i < 6500; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(40,32,20,0.032)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect((i * 193) % W, (i * 311) % H, (i % 3) + 1, 1.5);
  }

  // Ruled horizontal notebook lines
  ctx.strokeStyle = 'rgba(130, 148, 170, 0.24)';
  ctx.lineWidth = 1.5;
  for (let y = 38; y < H - 16; y += 29) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Soft diagonal paper crease shadow
  const crease = ctx.createLinearGradient(0, 0, W, H);
  crease.addColorStop(0, 'rgba(0,0,0,0)');
  crease.addColorStop(0.49, 'rgba(0,0,0,0.035)');
  crease.addColorStop(0.51, 'rgba(255,255,255,0.08)');
  crease.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = crease;
  ctx.fillRect(0, 0, W, H);

  // Helper: hand-drawn checkbox + text
  const drawCheckItem = (x: number, y: number, text: string, size = 25) => {
    ctx.save();
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2.1;
    ctx.strokeRect(x, y - 16, 15, 15);
    ctx.fillStyle = '#18181b';
    ctx.font = `600 ${size}px "Caveat", cursive`;
    ctx.textAlign = 'left';
    ctx.fillText(text, x + 24, y);
    ctx.restore();
  };

  // Helper: soft pastel highlighter stroke behind headings
  const drawWash = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
    ctx.restore();
  };

  // Helper: 4-point ink sparkle doodle
  const drawSparkle = (cx: number, cy: number, r: number) => {
    ctx.save();
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx, cy, cx + r, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy + r);
    ctx.quadraticCurveTo(cx, cy, cx - r, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy - r);
    ctx.stroke();
    ctx.restore();
  };

  // 2. LEFT COLUMN: Taped Polaroid Frame (same left placement!)
  const polCx = 186;
  const polCy = 204;
  const polRot = -0.045;
  const polW = 248;
  const polH = 298;
  const phW = 216;
  const phH = 224;

  const drawPolaroidFrame = (img?: HTMLImageElement) => {
    ctx.save();
    ctx.translate(polCx, polCy);
    ctx.rotate(polRot);

    // Polaroid drop shadow + white cardstock
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-polW / 2, -polH / 2, polW, polH);
    ctx.shadowColor = 'transparent';

    // Photo window
    const px = -phW / 2;
    const py = -polH / 2 + 16;
    ctx.fillStyle = '#1e1e22';
    ctx.fillRect(px, py, phW, phH);

    if (img && img.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(px, py, phW, phH);
      ctx.clip();
      const sc = Math.max(phW / img.width, phH / img.height);
      const dw = img.width * sc;
      const dh = img.height * sc;
      ctx.drawImage(img, px + (phW - dw) / 2, py + (phH - dh) / 2, dw, dh);
      ctx.restore();
    }

    // Handwritten caption + underline
    ctx.fillStyle = '#141316';
    ctx.font = '700 30px "Caveat", cursive';
    ctx.textAlign = 'center';
    ctx.fillText('@katto.jsx · ENFJ', 0, polH / 2 - 19);
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-84, polH / 2 - 12);
    ctx.lineTo(84, polH / 2 - 13);
    ctx.stroke();

    // Cute translucent blue washi tape across top of Polaroid!
    ctx.save();
    ctx.translate(0, -polH / 2 - 2);
    ctx.rotate(0.05);
    ctx.fillStyle = 'rgba(130, 168, 220, 0.78)';
    ctx.fillRect(-48, -14, 96, 26);
    ctx.restore();

    ctx.restore();
  };

  drawPolaroidFrame();
  drawSparkle(48, 86, 10);
  drawSparkle(322, 342, 9);

  // 3. RIGHT COLUMN TOP: "hi, i'm Catherine!" + ink rays + </> laptop & cursor doodle
  const rx = 354;
  ctx.fillStyle = '#141316';
  ctx.font = '700 66px "Caveat", cursive';
  ctx.textAlign = 'left';
  ctx.fillText("hi, i'm Catherine!", rx, 84);

  // Bold hand-drawn underline
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(rx + 2, 96);
  ctx.quadraticCurveTo(rx + 215, 92, rx + 432, 96);
  ctx.stroke();

  // 3 ink spark rays beside "!"
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rx + 420, 44); ctx.lineTo(rx + 434, 30);
  ctx.moveTo(rx + 428, 60); ctx.lineTo(rx + 446, 54);
  ctx.moveTo(rx + 424, 74); ctx.lineTo(rx + 438, 82);
  ctx.stroke();

  // Cute hand-drawn </> laptop doodle top-right!
  ctx.save();
  ctx.translate(868, 56);
  ctx.rotate(-0.12);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2.6;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(-34, -24, 68, 44, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#18181b';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('</>', 0, 5);
  // Keyboard base
  ctx.beginPath();
  ctx.moveTo(-42, 22);
  ctx.lineTo(42, 22);
  ctx.lineTo(50, 34);
  ctx.lineTo(-50, 34);
  ctx.closePath();
  ctx.fillStyle = '#e5e7eb';
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Tiny cursor arrow doodle below laptop
  ctx.save();
  ctx.translate(950, 102);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(4, 22);
  ctx.lineTo(10, 16);
  ctx.lineTo(20, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  drawSparkle(980, 40, 10);

  // 4. Catherine's EXACT bio paragraph in crisp Caveat handwriting
  const bioLines = [
    'i study information technology at HCDC, and i enjoy the whole',
    'process of turning ideas into something real. alongside being a',
    'student, i work as a freelance full-stack developer and applied',
    'engineer, while also taking on graphic design and creative work.',
    'i build web applications, develop AI-powered solutions, design',
    'interfaces, and create visual identities, combining code and',
    'creativity with the help of AI-assisted development. i like',
    'figuring out how things work and finding new ways to bring',
    'ideas to life.',
  ];
  ctx.fillStyle = '#18181b';
  ctx.font = '600 25.5px "Caveat", cursive';
  ctx.textAlign = 'left';
  bioLines.forEach((line, i) => {
    ctx.fillText(line, rx, 134 + i * 29);
  });

  // 5. BOTTOM-LEFT (under Polaroid): "goals:" with mint highlighter wash
  drawWash(50, 398, 120, 30, 'rgba(134, 212, 174, 0.45)');
  ctx.fillStyle = '#141316';
  ctx.font = '700 32px "Caveat", cursive';
  ctx.fillText('goals:', 64, 423);
  drawCheckItem(60, 460, 'be a great software engineer', 25);
  drawCheckItem(60, 492, 'grow my design brand', 25);
  drawCheckItem(60, 524, 'travel, and enjoy life ♡', 25);

  // 6. BOTTOM-RIGHT: "when i'm not coding..." (pink highlighter wash, "i dance" — NO overthink!)
  const wx = 362;
  drawWash(wx - 8, 412, 286, 32, 'rgba(244, 164, 172, 0.52)');
  ctx.fillStyle = '#141316';
  ctx.font = '700 32px "Caveat", cursive';
  ctx.fillText("when i'm not coding...", wx + 6, 438);
  drawCheckItem(wx + 8, 476, 'i design jerseys', 26);
  drawCheckItem(wx + 8, 508, 'i watch anime', 26);
  drawCheckItem(wx + 8, 540, 'i listen to music', 26);
  drawCheckItem(wx + 8, 572, 'i dance', 26);

  // Cute hand-drawn headphones + music note doodle on right!
  ctx.save();
  ctx.translate(788, 476);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 3;
  // Headband arc
  ctx.beginPath();
  ctx.arc(0, 6, 36, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  // Earcups
  ctx.fillStyle = '#52525b';
  ctx.beginPath();
  ctx.roundRect(-44, 2, 18, 36, 8);
  ctx.roundRect(26, 2, 18, 36, 8);
  ctx.fill();
  ctx.stroke();
  // Tiny music note ♪
  ctx.fillStyle = '#18181b';
  ctx.font = '700 28px "Inter", sans-serif';
  ctx.fillText('♫', -72, 16);
  ctx.restore();

  // Hand-drawn cloud callout: "let's build something cool together!"
  ctx.save();
  ctx.translate(768, 580);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-124, -34, 248, 66, 32);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#141316';
  ctx.font = '700 26px "Caveat", cursive';
  ctx.textAlign = 'center';
  ctx.fillText("let's build something", 0, -4);
  ctx.fillText('cool together!', 0, 22);
  ctx.restore();

  // Cute tiny sleeping cat doodle bottom-right!
  ctx.save();
  ctx.translate(946, 656);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2.4;
  // Cat head + ears
  ctx.beginPath();
  ctx.ellipse(0, 0, 32, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-24, -14); ctx.lineTo(-28, -32); ctx.lineTo(-10, -20);
  ctx.moveTo(24, -14); ctx.lineTo(28, -32); ctx.lineTo(10, -20);
  ctx.fill();
  ctx.stroke();
  // Sleeping closed eyes + tiny "w" mouth
  ctx.beginPath();
  ctx.arc(-11, -2, 5, 0, Math.PI);
  ctx.moveTo(16, -2);
  ctx.arc(11, -2, 5, 0, Math.PI);
  ctx.stroke();
  ctx.fillStyle = '#fca5a5';
  ctx.beginPath();
  ctx.arc(-19, 6, 4, 0, Math.PI * 2);
  ctx.arc(19, 6, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 7. Clickable buttons at bottom-left — matched cleanly by BIO_LINK_REGIONS!
  ctx.save();
  // Red button: see my full portfolio -> (x: 48..328, y: 632..678)
  ctx.fillStyle = 'rgba(220, 38, 38, 0.12)';
  ctx.beginPath();
  ctx.roundRect(48, 632, 280, 46, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.65)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Blue button: résumé -> (x: 344..496, y: 632..678)
  ctx.fillStyle = 'rgba(37, 99, 235, 0.10)';
  ctx.beginPath();
  ctx.roundRect(344, 632, 152, 46, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(37, 99, 235, 0.65)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#141316';
  ctx.font = '700 30px "Caveat", cursive';
  ctx.textAlign = 'center';
  ctx.fillText('see my full portfolio →', 48 + 140, 665);
  ctx.fillText('résumé →', 344 + 76, 665);

  ctx.fillStyle = 'rgba(37, 99, 235, 0.85)';
  ctx.font = '600 24px "Caveat", cursive';
  ctx.textAlign = 'left';
  ctx.fillText('← (or pick up the flashdrive!)', 508, 663);
  ctx.restore();

  const tex = toTexture(c);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    drawPolaroidFrame(img);
    tex.needsUpdate = true;
  };
  img.src = '/profile-day.webp';

  return tex;
}

/** Photorealistic radial-brushed aluminum beverage can top lid (sealed scored tab OR cracked-open mouth) */
export function createCanTopTexture(opened = false): THREE.CanvasTexture {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const cx = S / 2;
  const cy = S / 2;
  const R = S * 0.49;

  // Base brushed aluminum anisotropic radial sheen
  const baseGrad = ctx.createRadialGradient(cx - 35, cy - 35, 16, cx, cy, R);
  baseGrad.addColorStop(0, '#eef1f5');
  baseGrad.addColorStop(0.55, '#cfd4dc');
  baseGrad.addColorStop(0.84, '#a6adb8');
  baseGrad.addColorStop(0.94, '#6d737d');
  baseGrad.addColorStop(1, '#dce0e6');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, S, S);

  // Anisotropic conical metallic reflections (4-lobe brushed aluminum sheen)
  ctx.save();
  ctx.translate(cx, cy);
  for (let a = 0; a < 360; a += 1.5) {
    const rad = (a * Math.PI) / 180;
    const sheen = Math.pow(Math.abs(Math.cos(rad * 2 - 0.7)), 3);
    ctx.strokeStyle =
      sheen > 0.45
        ? `rgba(255, 255, 255, ${(sheen - 0.45) * 0.34})`
        : `rgba(35, 40, 48, ${(0.45 - sheen) * 0.16})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(rad) * R, Math.sin(rad) * R);
    ctx.stroke();
  }
  ctx.restore();

  // Fine concentric lathe-spun micro-grooves
  for (let r = 24; r < R - 8; r += 4) {
    ctx.strokeStyle = r % 8 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(40,44,52,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Countersink outer stamped shadow groove & highlight bead
  ctx.strokeStyle = 'rgba(24, 28, 34, 0.55)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.87, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.835, 0, Math.PI * 2);
  ctx.stroke();

  // Inner stamped stiffening step ring
  ctx.strokeStyle = 'rgba(60, 66, 76, 0.32)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  // Teardrop drinking mouth: sealed stamped aluminum score OR cracked-open dark mouth!
  ctx.save();
  ctx.translate(cx, cy - 86);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 56, 70, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (opened) {
    // Deep recessed chilled mouth opening (dark interior with subtle cold highlight rim)
    const mouthGrad = ctx.createRadialGradient(-8, -14, 6, 0, 0, 66);
    mouthGrad.addColorStop(0, '#2a2e33');
    mouthGrad.addColorStop(0.55, '#14161a');
    mouthGrad.addColorStop(1, '#090a0c');
    ctx.fillStyle = mouthGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 49, 62, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle misty Monster Ultra white foam glints inside mouth
    ctx.strokeStyle = 'rgba(225, 236, 245, 0.6)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 48, 61, 0, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
  } else {
    // Sealed brushed-silver scored panel waiting to be cracked open!
    const sealGrad = ctx.createLinearGradient(-45, -60, 45, 60);
    sealGrad.addColorStop(0, '#e3e7ee');
    sealGrad.addColorStop(0.5, '#c2c8d1');
    sealGrad.addColorStop(1, '#adb4bf');
    ctx.fillStyle = sealGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 49, 62, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(30, 34, 42, 0.58)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 49, 62, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Soft ambient occlusion shadow beneath the pull-tab (sits toward bottom half of lid)
  const tabShadow = ctx.createRadialGradient(cx + 8, cy + 58, 12, cx + 6, cy + 58, 92);
  tabShadow.addColorStop(0, 'rgba(12, 14, 18, 0.42)');
  tabShadow.addColorStop(1, 'rgba(12, 14, 18, 0)');
  ctx.fillStyle = tabShadow;
  ctx.fillRect(cx - 100, cy - 30, 200, 190);

  return toTexture(c);
}

/** Glossy Vinyl GitHub Contributions Heatmap Sticker for MacBook Lid (@katto-1204) */
export function createGitHubContribStickerTexture(): THREE.CanvasTexture {
  const W = 768;
  const H = 256;
  const [c, ctx] = makeCanvas(W, H);

  // Crisp white vinyl die-cut border
  ctx.fillStyle = '#f4f4f5';
  ctx.beginPath();
  ctx.roundRect(4, 4, W - 8, H - 8, 22);
  ctx.fill();

  // Authentic GitHub Dark Dimmed card interior
  ctx.fillStyle = '#0d1117';
  ctx.beginPath();
  ctx.roundRect(14, 14, W - 28, H - 28, 16);
  ctx.fill();

  ctx.strokeStyle = 'rgba(240, 246, 252, 0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Header row: @katto-1204 + active streak badge
  ctx.fillStyle = '#e6edf3';
  ctx.font = '800 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('github.com/katto-1204', 36, 52);

  ctx.fillStyle = '#39d353';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('● 2026 CONTRIBUTIONS', W - 36, 52);

  // 7 rows × 32 cols authentic GitHub green contribution heatmap
  const palette = ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'];
  const cols = 32;
  const rows = 7;
  const cell = 16;
  const gap = 5.5;
  const gridW = cols * (cell + gap) - gap;
  const startX = (W - gridW) / 2;
  const startY = 72;

  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < rows; row++) {
      const hash = Math.sin(col * 12.9898 + row * 78.233) * 43758.5453;
      const r = hash - Math.floor(hash);
      const boost = col > 20 ? 0.24 : col > 10 ? 0.12 : 0;
      const v = r + boost;
      const lvl = v > 0.88 ? 4 : v > 0.68 ? 3 : v > 0.48 ? 2 : v > 0.28 ? 1 : 0;

      ctx.fillStyle = palette[lvl];
      ctx.beginPath();
      ctx.roundRect(startX + col * (cell + gap), startY + row * (cell + gap), cell, cell, 3.5);
      ctx.fill();
    }
  }

  // Footer legend: Less [][][][][] More
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8b949e';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText('SHIPPED DAILY · DAVAO, PH', 36, H - 26);

  ctx.textAlign = 'right';
  ctx.fillText('More', W - 36, H - 26);
  palette.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(W - 166 + i * 16, H - 38, 12, 12, 2.5);
    ctx.fill();
  });
  ctx.fillStyle = '#8b949e';
  ctx.fillText('Less', W - 176, H - 26);

  return toTexture(c);
}

/** Layered espresso & milk gradient for iced coffee cup side */
export function createCoffeeSideTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#5a2e16');
  grad.addColorStop(0.35, '#8f552f');
  grad.addColorStop(0.7, '#cfa47b');
  grad.addColorStop(1, '#e7d0b8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(90, 44, 20, ${0.12 + Math.random() * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(
      Math.random() * 512,
      180 + Math.random() * 260,
      40 + Math.random() * 90,
      18 + Math.random() * 35,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
  return toTexture(c);
}

/** Woven Crimson Lanyard Strap Texture */
export function createLanyardTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 128);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, 1024, 128);

  // Subtle woven diagonal sheen
  ctx.strokeStyle = 'rgba(0,0,0,0.14)';
  ctx.lineWidth = 2;
  for (let x = -128; x < 1152; x += 10) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 128, 128);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '700 28px "Space Mono", monospace';
  for (let x = 24; x < 1024; x += 320) {
    ctx.fillText('KATTO.JSX  ×  DAVAO', x, 74);
  }
  return toTexture(c, 2, 1, true);
}

/** LED matrix & Katto.jsx die-cut stickers for the anodized laptop lid */
export function createMatrixStickerTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 148);
  ctx.fillStyle = '#0c0c0f';
  ctx.fillRect(0, 0, 512, 148);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 500, 136);

  ctx.fillStyle = '#ef4444';
  ctx.font = '700 66px "Space Mono", monospace';
  ctx.fillText('KATTO.JSX', 52, 96);
  return toTexture(c);
}

export function createBadgeStickerTexture(label: string, sub: string, bg: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(320, 160);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(0, 0, 320, 160, 22);
  ctx.fill();

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(10, 10, 300, 140, 16);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '800 44px "Brier", "Manrope", sans-serif';
  ctx.fillText(label, 160, 86);
  ctx.font = '700 20px "Space Mono", monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.fillText(sub, 160, 126);
  return toTexture(c);
}

export interface ClickableRegion {
  /** Normalized UV bounds (u: 0..1 left-to-right, v: 0..1 bottom-to-top) */
  uMin: number;
  uMax: number;
  vMin: number;
  vMax: number;
  label: string;
  href?: string;
  action?: 'phone' | 'camera' | 'resume';
}

export const LAPTOP_PROJECT_REGIONS: ClickableRegion[] = [
  { uMin: 0.05, uMax: 0.95, vMin: 0.56, vMax: 0.72, label: 'TunaEye Kiosk', href: 'https://kiosktunaeye.vercel.app' },
  { uMin: 0.05, uMax: 0.95, vMin: 0.39, vMax: 0.55, label: 'Secret Santa 3D', href: 'https://yepvecelapp.vercel.app' },
  { uMin: 0.05, uMax: 0.95, vMin: 0.22, vMax: 0.38, label: 'CROSSCERT', href: 'https://crosscert.vercel.app' },
  { uMin: 0.05, uMax: 0.95, vMin: 0.05, vMax: 0.21, label: 'CETSO Voting', href: 'https://cetso-voting.vercel.app/' },
];

export const PHONE_NOTIF_REGIONS: ClickableRegion[] = [
  // Row 0: Messenger (lilienne - "i miss u baby") — y=708..766 (v: 0.372..0.420)
  { uMin: 0.03, uMax: 0.97, vMin: 0.372, vMax: 0.422, label: 'Messenger (lilienne)', href: 'https://www.facebook.com/katto.jsx/' },
  // Row 1: Full Portfolio — y=774..832 (v: 0.318..0.366)
  { uMin: 0.03, uMax: 0.97, vMin: 0.316, vMax: 0.372, label: 'Katto.jsx Portfolio', href: 'https://kattojsx.vercel.app' },
  // Row 2: GitHub — y=840..898 (v: 0.264..0.311)
  { uMin: 0.03, uMax: 0.97, vMin: 0.262, vMax: 0.316, label: 'GitHub', href: 'https://github.com/katto-1204' },
  // Row 3: LinkedIn — y=906..964 (v: 0.210..0.257)
  { uMin: 0.03, uMax: 0.97, vMin: 0.208, vMax: 0.262, label: 'LinkedIn', href: 'https://www.linkedin.com/in/catherinearnado/' },
  // Row 4: Instagram x2 — y=972..1030 (v: 0.156..0.203)
  { uMin: 0.03, uMax: 0.50, vMin: 0.154, vMax: 0.208, label: 'Instagram (@kattonova.xii)', href: 'https://www.instagram.com/kattonova.xii/' },
  { uMin: 0.50, uMax: 0.97, vMin: 0.154, vMax: 0.208, label: 'Instagram (@twelve.the_casanova)', href: 'https://www.instagram.com/twelve.the_casanova/' },
  // Row 5: Facebook — y=1038..1096 (v: 0.102..0.149)
  { uMin: 0.03, uMax: 0.97, vMin: 0.098, vMax: 0.154, label: 'Facebook', href: 'https://www.facebook.com/katto.jsx/' },
  // Bottom-right iOS Camera glass button
  { uMin: 0.72, uMax: 0.96, vMin: 0.015, vMax: 0.095, label: 'Camera', action: 'camera' },
];

export const BIO_LINK_REGIONS: ClickableRegion[] = [
  { uMin: 0.04, uMax: 0.33, vMin: 0.05, vMax: 0.13, label: 'Full Portfolio', href: 'https://kattojsx.vercel.app' },
  { uMin: 0.33, uMax: 0.49, vMin: 0.05, vMax: 0.13, label: 'Résumé', action: 'resume' },
];

/** Laptop screen UI — 4 clickable projects directly on the 3D screen */
export function createLaptopScreenTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1280, 800);
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 1280, 800);

  ctx.fillStyle = '#141418';
  ctx.fillRect(0, 0, 1280, 48);
  ['#ef4444', '#f59e0b', '#22c55e'].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(30 + i * 22, 24, 6.5, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '700 16px "Space Mono", monospace';
  ctx.fillText('kattojsx.vercel.app/in-code — CLICK ANY PROJECT TO OPEN LIVE', 105, 30);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 58px "Brier", "Manrope", sans-serif';
  ctx.fillText('IN CODE', 68, 126);
  ctx.fillStyle = '#ef4444';
  ctx.fillText('.', 315, 126);

  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.font = '500 20px "Manrope", sans-serif';
  ctx.fillText('Catherine Arnado — Full-Stack, AI/ML & Interactive 3D Engineering', 68, 166);

  const projects = [
    {
      name: '01 / TUNAEYE KIOSK (2026)',
      desc: 'CNN + YOLOv8 computer vision PWA kiosk for Davao yellowfin tuna grading',
      tag: 'CNN • REACT • PWA ↗',
    },
    {
      name: '02 / SECRET SANTA 3D (2026)',
      desc: 'Interactive 3D foil-pack tearing & lanyard ID badge physics web app',
      tag: 'THREE.JS • PHYSICS ↗',
    },
    {
      name: '03 / CROSSCERT (2025)',
      desc: 'Next.js + Django REST event management & automated verified certificates',
      tag: 'NEXT.JS • DJANGO ↗',
    },
    {
      name: '04 / CETSO OFFICIAL VOTING (2025)',
      desc: 'Secure real-time student election platform — 500+ ballots, 0 downtime',
      tag: 'FULL-STACK • AUTH ↗',
    },
  ];

  // Match exact UV bounds of LAPTOP_PROJECT_REGIONS (top-to-bottom y: 224, 360, 496, 632)
  projects.forEach((p, idx) => {
    const y = 224 + idx * 136;
    ctx.fillStyle = '#121216';
    ctx.beginPath();
    ctx.roundRect(68, y, 1144, 118, 14);
    ctx.fill();
    ctx.strokeStyle = idx === 0 ? 'rgba(239, 68, 68, 0.6)' : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 25px "Manrope", sans-serif';
    ctx.fillText(p.name, 96, y + 46);

    ctx.fillStyle = 'rgba(255,255,255,0.66)';
    ctx.font = '400 19px "Manrope", sans-serif';
    ctx.fillText(p.desc, 96, y + 84);

    ctx.fillStyle = '#ef4444';
    ctx.textAlign = 'right';
    ctx.font = '700 16px "Space Mono", monospace';
    ctx.fillText(p.tag, 1182, y + 46);
    ctx.textAlign = 'left';
  });

  return toTexture(c);
}

/** Authentic iOS iPhone 16 Pro Lockscreen with Catherine's Custom Portrait Wallpaper & Live Depth-Effect Clock */
export function createPhoneScreenTexture(): THREE.CanvasTexture {
  const W = 580;
  const H = 1220;
  const [c, ctx] = makeCanvas(W, H);

  const drawLockscreen = (wallImg: HTMLImageElement | null, crownImg: HTMLImageElement | null) => {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, 74);
    ctx.clip();

    // 1. Clean Studio Fallback + Crisp Unblurred Portrait Wallpaper
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#626460');
    bgGrad.addColorStop(0.18, '#7a7c78');
    bgGrad.addColorStop(0.2, '#e2e4df');
    bgGrad.addColorStop(0.75, '#e8e9e5');
    bgGrad.addColorStop(1, '#121214');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const wallOffsetY = -32;
    let wallScale = 1;
    if (wallImg) {
      wallScale = W / wallImg.width;
      const dw = W;
      const dh = wallImg.height * wallScale;
      ctx.drawImage(wallImg, 0, wallOffsetY, dw, dh);
    }

    // 2. Authentic iOS Status Bar (TM + Dynamic Island + Signal/Wi-Fi + Yellow Low-Power 95 Battery)
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TM', 48, 53);

    // Dynamic Island pill + subtle sapphire camera lens
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.roundRect(W / 2 - 86, 22, 172, 46, 23);
    ctx.fill();
    ctx.fillStyle = '#111626';
    ctx.beginPath();
    ctx.arc(W / 2 + 54, 45, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.arc(W / 2 + 54, 45, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // 4-bar cellular signal icon
    const sigX = W - 138;
    for (let b = 0; b < 4; b++) {
      const bh = 6 + b * 3.5;
      ctx.fillStyle = b < 3 ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.42)';
      ctx.beginPath();
      ctx.roundRect(sigX + b * 6.5, 54 - bh, 4, bh, 1.5);
      ctx.fill();
    }

    // Wi-Fi arcs icon
    const wifiX = W - 98;
    const wifiY = 52;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    [11, 7].forEach((r) => {
      ctx.beginPath();
      ctx.arc(wifiX, wifiY, r, Math.PI * 1.22, Math.PI * 1.78);
      ctx.stroke();
    });
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(wifiX, wifiY - 1, 2, 0, Math.PI * 2);
    ctx.fill();

    // Authentic iOS Low-Power Yellow Battery Pill ("95")
    const batX = W - 76;
    const batY = 38;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.roundRect(batX, batY, 36, 18, 5.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fillRect(batX + 37.5, batY + 5.5, 2.5, 7);
    ctx.fillStyle = '#111111';
    ctx.font = '800 12px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('95', batX + 18, batY + 13.5);

    // 3. Authentic iOS Short Date + Liquid-Glass Depth-Effect Clock
    const now = new Date();
    const hh = now.getHours() % 12 || 12;
    const mm = String(now.getMinutes()).padStart(2, '0');
    const wk = now.toLocaleDateString('en-US', { weekday: 'short' });
    const mo = now.toLocaleDateString('en-US', { month: 'short' });
    const dy = now.getDate();
    const dateStr = `${wk} ${mo} ${dy}`;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 1;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.font = '600 26px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
    ctx.fillText(dateStr, W / 2, 134);

    // Sleek iOS Liquid-Glass Clock Digits (tucks cleanly behind her hair crown via Depth Effect!)
    const timeStr = `${hh}:${mm}`;
    ctx.font = '800 144px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
    const clockGrad = ctx.createLinearGradient(0, 158, 0, 290);
    clockGrad.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
    clockGrad.addColorStop(0.45, 'rgba(236, 238, 240, 0.72)');
    clockGrad.addColorStop(1, 'rgba(255, 255, 255, 0.92)');
    ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = clockGrad;
    ctx.fillText(timeStr, W / 2, 286);

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 2.2;
    ctx.strokeText(timeStr, W / 2, 286);
    ctx.restore();

    // True iOS Depth Effect foreground layer: her hair crown naturally overlaps the bottom of the live clock!
    if (crownImg) {
      ctx.drawImage(crownImg, 0, wallOffsetY, W, crownImg.height * wallScale);
    }

    // Subtle lower scrim so bottom Focus pill & notifications stay crisp against both collar & blazer
    const botScrim = ctx.createLinearGradient(0, 740, 0, H);
    botScrim.addColorStop(0, 'rgba(10, 10, 12, 0)');
    botScrim.addColorStop(0.55, 'rgba(10, 10, 12, 0.28)');
    botScrim.addColorStop(1, 'rgba(8, 8, 10, 0.72)');
    ctx.fillStyle = botScrim;
    ctx.fillRect(0, 740, W, H - 740);

    // 4. 6 Sleek Bottom-Stacked iOS 18 Frosted-Glass Notifications (Messenger "lilienne", Portfolio, GitHub, LinkedIn, IG x2, Facebook!)
    type IconKind = 'messenger' | 'portfolio' | 'github' | 'linkedin' | 'ig' | 'facebook';
    const notifs: { kind: IconKind; app: string; sub: string; time: string }[] = [
      { kind: 'messenger', app: 'lilienne', sub: 'i miss u baby', time: 'now' },
      { kind: 'portfolio', app: 'Full Portfolio', sub: 'kattojsx.vercel.app — Visit full site', time: '2m ago' },
      { kind: 'github', app: 'GitHub', sub: '@katto-1204 — See my repositories', time: '4m ago' },
      { kind: 'linkedin', app: 'LinkedIn', sub: 'in/catherinearnado — Connect with me', time: '12m ago' },
      { kind: 'ig', app: 'Instagram', sub: '@kattonova.xii · @twelve.the_casanova', time: '28m ago' },
      { kind: 'facebook', app: 'Facebook', sub: 'fb.com/katto.jsx — Message & updates', time: '1h ago' },
    ];

    const drawAppIcon = (kind: IconKind, x: number, y: number, s: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, s, s, 10);
      ctx.clip();

      if (kind === 'messenger') {
        const mg = ctx.createLinearGradient(x, y + s, x + s, y);
        mg.addColorStop(0, '#0084ff');
        mg.addColorStop(0.55, '#a033ff');
        mg.addColorStop(1, '#ff5280');
        ctx.fillStyle = mg;
        ctx.fillRect(x, y, s, s);
        // Classic white Messenger speech bubble + lightning bolt
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(x + s * 0.5, y + s * 0.48, s * 0.32, s * 0.29, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x + s * 0.28, y + s * 0.68);
        ctx.lineTo(x + s * 0.24, y + s * 0.82);
        ctx.lineTo(x + s * 0.42, y + s * 0.74);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#8b5cf6';
        ctx.beginPath();
        ctx.moveTo(x + s * 0.34, y + s * 0.55);
        ctx.lineTo(x + s * 0.47, y + s * 0.41);
        ctx.lineTo(x + s * 0.53, y + s * 0.48);
        ctx.lineTo(x + s * 0.66, y + s * 0.41);
        ctx.lineTo(x + s * 0.53, y + s * 0.55);
        ctx.lineTo(x + s * 0.47, y + s * 0.48);
        ctx.closePath();
        ctx.fill();
      } else if (kind === 'portfolio') {
        const pg = ctx.createLinearGradient(x, y, x + s, y + s);
        pg.addColorStop(0, '#dc2626');
        pg.addColorStop(1, '#111114');
        ctx.fillStyle = pg;
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 20px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('K.', x + s / 2 + 1, y + s / 2 + 1);
      } else if (kind === 'github') {
        ctx.fillStyle = '#141418';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x + s * 0.5, y + s * 0.53, s * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x + s * 0.28, y + s * 0.36);
        ctx.lineTo(x + s * 0.26, y + s * 0.2);
        ctx.lineTo(x + s * 0.42, y + s * 0.28);
        ctx.moveTo(x + s * 0.72, y + s * 0.36);
        ctx.lineTo(x + s * 0.74, y + s * 0.2);
        ctx.lineTo(x + s * 0.58, y + s * 0.28);
        ctx.fill();
        ctx.fillStyle = '#141418';
        ctx.fillRect(x + s * 0.36, y + s * 0.68, s * 0.28, s * 0.14);
      } else if (kind === 'linkedin') {
        ctx.fillStyle = '#0a66c2';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 22px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('in', x + s / 2, y + s / 2 + 1);
      } else if (kind === 'ig') {
        const ig = ctx.createLinearGradient(x, y + s, x + s, y);
        ig.addColorStop(0, '#facc15');
        ig.addColorStop(0.4, '#ec4899');
        ig.addColorStop(1, '#7c3aed');
        ctx.fillStyle = ig;
        ctx.fillRect(x, y, s, s);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(x + 9, y + 9, s - 18, s - 18, 6.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + s / 2, y + s / 2, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x + s - 13, y + 13, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#1877f2';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 28px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('f', x + s / 2 + 1, y + s / 2 + 3);
      }
      ctx.restore();
    };

    notifs.forEach((n, i) => {
      const y = 708 + i * 66;
      ctx.fillStyle = n.kind === 'messenger' ? 'rgba(32, 26, 44, 0.84)' : 'rgba(24, 24, 28, 0.78)';
      ctx.beginPath();
      ctx.roundRect(26, y, W - 52, 58, 18);
      ctx.fill();

      ctx.strokeStyle = n.kind === 'messenger' ? 'rgba(192, 132, 252, 0.42)' : 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      drawAppIcon(n.kind, 38, y + 9, 40);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 17px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
      ctx.fillText(n.app, 90, y + 26);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
      ctx.font = '400 14.5px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
      ctx.fillText(n.sub, 90, y + 46, W - 134);

      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
      ctx.font = '500 13px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
      ctx.fillText(n.time, W - 42, y + 25);
    });

    // 5. Real Bottom iOS Flashlight, Personal Focus Pill & Camera Glass Buttons + Home Indicator
    const flX = 94;
    const btnY = H - 68;
    ctx.fillStyle = 'rgba(34, 34, 38, 0.82)';
    ctx.beginPath();
    ctx.arc(flX, btnY, 29, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(flX - 6, btnY - 12, 12, 5);
    ctx.fillRect(flX - 4, btnY - 6, 8, 17);

    // Center "Personal" Focus indicator matching her real screenshot
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(W / 2 - 44, btnY - 4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(W / 2 - 44, btnY + 8, 7.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.font = '500 20px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
    ctx.fillText('Personal', W / 2 - 30, btnY + 7);

    // Right: Camera button
    const camX = W - 94;
    ctx.fillStyle = 'rgba(34, 34, 38, 0.82)';
    ctx.beginPath();
    ctx.arc(camX, btnY, 29, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(camX - 12, btnY - 8, 24, 17, 3.5);
    ctx.fill();
    ctx.fillRect(camX - 5, btnY - 11.5, 10, 4);
    ctx.fillStyle = '#222226';
    ctx.beginPath();
    ctx.arc(camX, btnY + 0.5, 4.8, 0, Math.PI * 2);
    ctx.fill();

    // Home indicator pill
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.beginPath();
    ctx.roundRect(W / 2 - 96, H - 20, 192, 5.5, 3);
    ctx.fill();

    ctx.restore();
  };

  let loadedWall: HTMLImageElement | null = null;
  let loadedCrown: HTMLImageElement | null = null;
  drawLockscreen(null, null);
  const tex = toTexture(c);

  const wall = new Image();
  wall.crossOrigin = 'anonymous';
  wall.onload = () => {
    loadedWall = wall;
    drawLockscreen(loadedWall, loadedCrown);
    tex.needsUpdate = true;
  };
  wall.src = '/phone-wallpaper.jpg';

  const crown = new Image();
  crown.crossOrigin = 'anonymous';
  crown.onload = () => {
    loadedCrown = crown;
    drawLockscreen(loadedWall, loadedCrown);
    tex.needsUpdate = true;
  };
  crown.src = '/phone-wallpaper-crown.png';

  return tex;
}
