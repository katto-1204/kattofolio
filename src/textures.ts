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
      // PAPER TYPE 1: PLAYFUL Y2K PIXEL-ZINE MATTE PAPER + GRADIENT BANNERS + LEAF-SQUIRCLE APP STICKERS
      // =========================================================================
      ctx.fillStyle = '#f3f2ee';
      ctx.fillRect(0, 0, W, H);

      // Subtle tactile matte paper grain
      for (let i = 0; i < 5500; i++) {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(24,24,27,0.025)' : 'rgba(255,255,255,0.12)';
        ctx.fillRect((i * 197) % W, (i * 313) % H, (i % 2) + 1, 1.5);
      }

      // Retro Cobalt-Blue Pixel Header with Crisp White Sticker Outline ("Experience")
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.font = '700 66px "Silkscreen", "JetBrains Mono", monospace';
      ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(0, 48, 180, 0.22)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 14;
      ctx.strokeText('Experience', 46, 118);
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#0055ff';
      ctx.fillText('Experience', 46, 118);
      ctx.restore();

      // 3 Stacked Vibrant Gradient Fade-Out Experience Banner Strips (exact reference energy!)
      const banners = [
        {
          title: 'Freelancer · Full-Stack & AI',
          sub: '2024 – ',
          subBold: 'Ongoing',
          extra: ' · TunaEye · CROSSCERT · Kiesis',
          cStart: '#4ade80',
          cMid: '#86efac',
          cEnd: 'rgba(134, 239, 172, 0.14)',
          titleCol: '#ec4899',
          subCol: '#db2777',
          w: 644,
        },
        {
          title: 'Creatives Manager · CETSO',
          sub: '2023 – ',
          subBold: 'Ongoing',
          extra: ' · Visual & 3D Web Design',
          cStart: '#7c6ef6',
          cMid: '#6082f6',
          cEnd: '#3b82f6',
          titleCol: '#ffffff',
          subCol: 'rgba(255, 255, 255, 0.92)',
          w: 668,
        },
        {
          title: 'Builder · FGWB PH & GDG',
          sub: '2024 – ',
          subBold: '2026',
          extra: ' · Community & Shipped Apps',
          cStart: '#dfa01c',
          cMid: '#e8c468',
          cEnd: 'rgba(232, 196, 104, 0.08)',
          titleCol: '#3d2b06',
          subCol: '#4d370a',
          w: 626,
        },
      ];

      banners.forEach((b, idx) => {
        const bx = 52;
        const by = 166 + idx * 124;
        const bh = 108;

        const g = ctx.createLinearGradient(bx, by, bx + b.w, by);
        g.addColorStop(0, b.cStart);
        g.addColorStop(0.55, b.cMid);
        g.addColorStop(1, b.cEnd);
        ctx.fillStyle = g;
        ctx.fillRect(bx, by, b.w, bh);

        ctx.textAlign = 'left';
        ctx.fillStyle = b.titleCol;
        ctx.font = '800 32px "Manrope", sans-serif';
        ctx.fillText(b.title, bx + 24, by + 50);

        ctx.fillStyle = b.subCol;
        ctx.font = 'italic 500 22px "Manrope", sans-serif';
        ctx.fillText(b.sub, bx + 24, by + 84);
        const w1 = ctx.measureText(b.sub).width;
        ctx.font = 'italic 800 22px "Manrope", sans-serif';
        ctx.fillText(b.subBold, bx + 24 + w1, by + 84);
        const w2 = ctx.measureText(b.subBold).width;
        ctx.font = '500 18px "Manrope", sans-serif';
        ctx.fillText(b.extra, bx + 24 + w1 + w2, by + 84);
      });

      // Helper: Asymmetric Leaf-Squircle App Sticker Tile (3 rounded corners, sharp top-right — exact reference shape!)
      const drawAppSticker = (
        x: number,
        y: number,
        size: number,
        frameColor: string,
        label: string,
        drawInner: (cx: number, cy: number, r: number) => void
      ) => {
        const r = 38;
        ctx.save();
        // Outer asymmetric leaf-squircle frame (sharp top-right corner!)
        ctx.fillStyle = frameColor;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + size, y); // sharp top-right
        ctx.lineTo(x + size, y + size - r);
        ctx.quadraticCurveTo(x + size, y + size, x + size - r, y + size);
        ctx.lineTo(x + r, y + size);
        ctx.quadraticCurveTo(x, y + size, x, y + size - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
        ctx.fill();

        drawInner(x + size / 2, y + size / 2, size * 0.37);

        // Crisp pixel label underneath
        ctx.fillStyle = '#18181b';
        ctx.font = '700 22px "Silkscreen", "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(label, x + size / 2, y + size + 36);
        ctx.restore();
      };

      // Row 1 of Leaf-Squircle App Stickers (y = 568)
      const sSize = 166;
      const colXs = [64, 300, 536];

      // 1. CapCut / Video Editing (Cobalt blue frame + white inner rounded square + crisp black CapCut ribbon!)
      drawAppSticker(colXs[0], 566, sSize, '#4f86f7', 'CapCut', (cx, cy, r) => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 24);
        ctx.fill();
        ctx.strokeStyle = '#111113';
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 34, cy - 22);
        ctx.lineTo(cx + 34, cy + 20);
        ctx.lineTo(cx - 28, cy + 26);
        ctx.lineTo(cx - 28, cy - 26);
        ctx.lineTo(cx + 34, cy - 20);
        ctx.lineTo(cx - 34, cy + 22);
        ctx.stroke();
      });

      // 2. Canva (Mint pastel frame + signature teal-to-violet gradient circle + script Canva!)
      drawAppSticker(colXs[1], 566, sSize, '#b7f4d8', 'Canva', (cx, cy, r) => {
        const cg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
        cg.addColorStop(0, '#00c4cc');
        cg.addColorStop(0.55, '#3b82f6');
        cg.addColorStop(1, '#7d2ae8');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 42px "Caveat", cursive';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Canva', cx, cy + 2);
      });

      // 3. Figma (Periwinkle purple frame + lime-mint inner squircle + bold Figma mark)
      drawAppSticker(colXs[2], 566, sSize, '#818cf8', 'Figma', (cx, cy, r) => {
        ctx.fillStyle = '#a3e635';
        ctx.beginPath();
        ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 24);
        ctx.fill();
        ctx.fillStyle = '#111113';
        ctx.font = '900 66px "Manrope", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Fg', cx, cy + 4);
      });

      // Row 2 of Leaf-Squircle App Stickers (y = 788)
      // 4. Photoshop (Deep sky blue frame + dark navy inner tile + cyan Ps)
      drawAppSticker(colXs[0], 788, sSize, '#38bdf8', 'Photoshop', (cx, cy, r) => {
        ctx.fillStyle = '#001e36';
        ctx.beginPath();
        ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 24);
        ctx.fill();
        ctx.fillStyle = '#31a8ff';
        ctx.font = '900 64px "Manrope", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Ps', cx, cy + 4);
      });

      // 5. TypeScript / React (Periwinkle frame + royal blue inner tile + crisp TS)
      drawAppSticker(colXs[1], 788, sSize, '#93c5fd', 'TypeScript', (cx, cy, r) => {
        ctx.fillStyle = '#2563eb';
        ctx.beginPath();
        ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 24);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 62px "Manrope", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('TS', cx, cy + 4);
      });

      // 6. Python / AI (Warm amber frame + charcoal inner tile + gold Py)
      drawAppSticker(colXs[2], 788, sSize, '#fde047', 'Python AI', (cx, cy, r) => {
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 24);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.font = '900 62px "Manrope", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Py', cx, cy + 4);
      });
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

      // Highlighted Consistent Dean's Lister honor badge (aligned cleanly to full column x=52..702!)
      ctx.save();
      ctx.fillStyle = 'rgba(220, 38, 38, 0.12)';
      ctx.strokeStyle = 'rgba(185, 28, 28, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(52, 266, 650, 36, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#991b1b';
      ctx.font = '800 18px "JetBrains Mono", monospace';
      ctx.fillText("★  CONSISTENT DEAN'S LISTER", 74, 290);
      ctx.restore();

      // Highlighted Gold Championship Badge: Champion of the DICE DS4 Hackathon (First-Timer)!
      ctx.save();
      ctx.fillStyle = 'rgba(217, 119, 6, 0.14)';
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(52, 312, 650, 36, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#92400e';
      ctx.font = '800 18px "JetBrains Mono", monospace';
      ctx.fillText('★  CHAMPION · DICE DS4 HACKATHON (FIRST-TIMER)', 74, 336);
      ctx.restore();

      // Divider dashed line
      ctx.save();
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = 'rgba(87, 71, 54, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(52, 368);
      ctx.lineTo(W - 52, 368);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#292018';
      ctx.font = '800 25px "JetBrains Mono", monospace';
      ctx.fillText('VERIFIED CERTIFICATES', 54, 410);

      // 2×2 Masking-Taped Real Certificates
      drawTapedPhoto(212, 542, 266, 186, -0.035, '/certs/cert_1.webp');
      drawTapedPhoto(546, 550, 266, 186, 0.035, '/certs/cert_2.webp');
      drawTapedPhoto(216, 782, 266, 186, 0.03, '/certs/cert_3.webp');
      drawTapedPhoto(544, 788, 266, 186, -0.035, '/certs/cert_4.webp');

      ctx.fillStyle = '#574736';
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText('BITDEGREE · CETSO · CODECHUM · GDG DAVAO', 58, 956);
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
  if (typeof document !== 'undefined' && document.fonts) {
    document.fonts.ready.then(() => renderAll());
  }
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

/** Crisp Archival Double-Bordered Bio Sheet (Rounded-Square Portrait + Starburst + Cobalt Brush Marker Handwriting + Crisp Editorial Bio + Off-Clock Strip + Buttons) */
export function createBioSheetTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 720;
  const [c, ctx] = makeCanvas(W, H);
  const tex = toTexture(c);
  let loadedPortrait: HTMLImageElement | undefined;

  const renderBioCard = () => {
    ctx.clearRect(0, 0, W, H);

    // 1. Rich tactile heavy cotton/archival paper stock (no line borders!)
    const paperBase = ctx.createLinearGradient(0, 0, W, H);
    paperBase.addColorStop(0, '#faf7f1');
    paperBase.addColorStop(0.5, '#f7f3eb');
    paperBase.addColorStop(1, '#f3eee4');
    ctx.fillStyle = paperBase;
    ctx.fillRect(0, 0, W, H);

    // Subtle organic cotton-rag tooth & fine pulp fibers
    for (let i = 0; i < 11000; i++) {
      const fx = (i * 197 + (i >> 3) * 29) % W;
      const fy = (i * 313 + (i >> 2) * 17) % H;
      ctx.fillStyle =
        i % 4 === 0
          ? 'rgba(92, 74, 52, 0.048)'
          : i % 2 === 0
            ? 'rgba(40, 32, 24, 0.028)'
            : 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(fx, fy, (i % 3) + 1, i % 5 === 0 ? 2.5 : 1.4);
    }

    // Soft woven horizontal & vertical linen-cotton paper tooth micro-lines
    ctx.strokeStyle = 'rgba(110, 92, 70, 0.024)';
    ctx.lineWidth = 1;
    for (let y = 0; y < H; y += 6) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Tactile diagonal paper crease & soft center fold highlight
    const crease = ctx.createLinearGradient(0, 0, W, H);
    crease.addColorStop(0, 'rgba(0,0,0,0)');
    crease.addColorStop(0.48, 'rgba(42, 32, 22, 0.042)');
    crease.addColorStop(0.51, 'rgba(255, 255, 255, 0.16)');
    crease.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = crease;
    ctx.fillRect(0, 0, W, H);

    // Subtle natural deckle-edge warmth vignette (no crisp line borders!)
    const edgeVig = ctx.createRadialGradient(W / 2, H / 2, W * 0.34, W / 2, H / 2, W * 0.66);
    edgeVig.addColorStop(0, 'rgba(0,0,0,0)');
    edgeVig.addColorStop(1, 'rgba(96, 78, 56, 0.085)');
    ctx.fillStyle = edgeVig;
    ctx.fillRect(0, 0, W, H);

    // 2. LEFT COLUMN: Yellow starburst accent + Rounded-Square Portrait + "@katto.jsx · ENFJ"
    const photoX = 76;
    const photoY = 78;
    const photoW = 296;
    const photoH = 382;
    const photoR = 26;

    // Yellow 5-point starburst behind top-left corner of portrait
    ctx.save();
    ctx.translate(photoX + 4, photoY + 12);
    ctx.rotate(-0.22);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    const spikes = 5;
    const outerR = 46;
    const innerR = 17;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / spikes - Math.PI / 2;
      const sx = Math.cos(a) * r;
      const sy = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(photoX, photoY, photoW, photoH, photoR);
    ctx.fillStyle = '#e5e7eb';
    ctx.fill();
    ctx.clip();

    if (loadedPortrait && loadedPortrait.naturalWidth > 0) {
      const sc = Math.max(photoW / loadedPortrait.width, photoH / loadedPortrait.height);
      const dw = loadedPortrait.width * sc;
      const dh = loadedPortrait.height * sc;
      ctx.drawImage(
        loadedPortrait,
        photoX + (photoW - dw) / 2,
        photoY + (photoH - dh) / 2,
        dw,
        dh
      );
    }
    ctx.restore();

    // Subtle crisp frame stroke
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(photoX, photoY, photoW, photoH, photoR);
    ctx.stroke();
    ctx.restore();

    // Caption below portrait in expressive cobalt marker handwriting
    ctx.save();
    ctx.fillStyle = '#1e32e8';
    ctx.font = '400 30px "Sedgwick Ave", "Caveat", cursive';
    ctx.textAlign = 'center';
    ctx.fillText('@katto.jsx  ·  ENFJ', photoX + photoW / 2, 504);
    ctx.restore();

    // 3. RIGHT COLUMN: Expressive Dry-Brush Heading ("The Awakening" vibe) + Handwritten 3-Block Bio
    const rx = 414;
    const maxBioW = 554;

    // Bold slanted dry-brush signature heading ("hi, i'm Catherine!")
    ctx.save();
    ctx.translate(rx, 118);
    ctx.rotate(-0.042);
    ctx.fillStyle = '#141316';
    ctx.font = '400 66px "Sedgwick Ave Display", "Sedgwick Ave", "Caveat", cursive';
    ctx.textAlign = 'left';
    ctx.fillText("hi, i'm Catherine!", 0, 0);
    ctx.restore();

    // Subtle hand-swept accent underline
    ctx.save();
    ctx.strokeStyle = 'rgba(30, 50, 232, 0.34)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rx + 2, 132);
    ctx.quadraticCurveTo(rx + 235, 122, rx + 478, 125);
    ctx.stroke();
    ctx.restore();

    // Helper: word-wrap cleanly inside maxBioW so nothing ever clips the edge
    const wrapText = (text: string, maxW: number): string[] => {
      const words = text.split(' ');
      const out: string[] = [];
      let cur = '';
      for (const w of words) {
        const test = cur ? `${cur} ${w}` : w;
        if (ctx.measureText(test).width > maxW && cur) {
          out.push(cur);
          cur = w;
        } else {
          cur = test;
        }
      }
      if (cur) out.push(cur);
      return out;
    };

    const drawBioSeparator = (y: number) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(24, 24, 27, 0.16)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.moveTo(rx + 2, y);
      ctx.lineTo(rx + maxBioW - 14, y);
      ctx.stroke();
      ctx.restore();
    };

    const paragraphs = [
      'i study information technology at HCDC, and i like the whole process of turning ideas into something real, from planning how things should work to writing code and designing how they look.',
      'alongside being a student, i work as a freelance developer and applied engineer, building web applications and AI-powered systems with the help of AI-assisted coding, while also creating visual identities, interfaces, and graphic designs.',
      'i enjoy working across both the technical and creative sides of a project, figuring out how things work, and making products people can actually use.',
    ];

    // Expressive handwritten bio body (Caveat) with subtle separators between the 3 blocks
    ctx.fillStyle = '#18181b';
    ctx.font = '600 24.5px "Caveat", cursive';
    ctx.textAlign = 'left';

    let cursorY = 168;
    const lineH = 26;
    paragraphs.forEach((para, pIdx) => {
      const wrapped = wrapText(para, maxBioW);
      wrapped.forEach((line) => {
        ctx.fillText(line, rx, cursorY);
        cursorY += lineH;
      });
      if (pIdx < paragraphs.length - 1) {
        drawBioSeparator(cursorY - 6);
        cursorY += 16;
      }
    });

    // 4. "when i'm not coding..." tucked cleanly on the RIGHT side (3 handwritten items — no "i watch anime")
    const wx = 708;
    const wy = 516;
    ctx.save();
    ctx.fillStyle = 'rgba(30, 50, 232, 0.11)';
    ctx.beginPath();
    ctx.roundRect(wx - 8, wy - 24, 256, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#1e32e8';
    ctx.font = '400 26px "Sedgwick Ave", "Caveat", cursive';
    ctx.textAlign = 'left';
    ctx.fillText("when i'm not coding...", wx + 4, wy);

    const hobbies = ['i design jerseys', 'i listen to music', 'i dance'];
    ctx.font = '600 24px "Caveat", cursive';
    hobbies.forEach((label, idx) => {
      const hy = wy + 34 + idx * 30;
      ctx.strokeStyle = '#1e32e8';
      ctx.lineWidth = 2;
      ctx.strokeRect(wx + 6, hy - 15, 13, 13);
      ctx.fillStyle = '#18181b';
      ctx.fillText(label, wx + 28, hy);
    });
    ctx.restore();

    // 5. Clickable buttons at bottom-left — matched cleanly by BIO_LINK_REGIONS!
    ctx.save();
    // Red button: see my full portfolio -> (x: 76..372, y: 582..636)
    ctx.fillStyle = 'rgba(239, 68, 68, 0.06)';
    ctx.beginPath();
    ctx.roundRect(76, 582, 296, 54, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Blue button: résumé -> (x: 392..578, y: 582..636)
    ctx.fillStyle = 'rgba(30, 50, 232, 0.07)';
    ctx.beginPath();
    ctx.roundRect(392, 582, 186, 54, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30, 50, 232, 0.62)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#141316';
    ctx.font = '400 27px "Sedgwick Ave", "Caveat", cursive';
    ctx.textAlign = 'center';
    ctx.fillText('see my full portfolio →', 76 + 148, 618);
    ctx.fillText('résumé →', 392 + 93, 618);

    ctx.fillStyle = '#1e32e8';
    ctx.font = '600 22px "Caveat", cursive';
    ctx.textAlign = 'center';
    ctx.fillText('↑ (or pick up the flashdrive!)', 392 + 93, 666);
    ctx.restore();

    tex.needsUpdate = true;
  };

  renderBioCard();

  // Re-render once Google Fonts finish loading so "Sedgwick Ave" & "Manrope" are guaranteed crisp!
  if (typeof document !== 'undefined' && document.fonts) {
    document.fonts.ready.then(() => renderBioCard());
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    loadedPortrait = img;
    renderBioCard();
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
  action?: 'phone' | 'camera' | 'resume' | 'gmail' | 'facetime';
}

export const LAPTOP_PROJECT_REGIONS: ClickableRegion[] = [
  { uMin: 0.05, uMax: 0.95, vMin: 0.56, vMax: 0.72, label: 'TunaEye Kiosk', href: 'https://kiosktunaeye.vercel.app' },
  { uMin: 0.05, uMax: 0.95, vMin: 0.39, vMax: 0.55, label: 'Secret Santa 3D', href: 'https://yepvecelapp.vercel.app' },
  { uMin: 0.05, uMax: 0.95, vMin: 0.22, vMax: 0.38, label: 'CROSSCERT', href: 'https://crosscert.vercel.app' },
  { uMin: 0.05, uMax: 0.95, vMin: 0.05, vMax: 0.21, label: 'CETSO Voting', href: 'https://cetso-voting.vercel.app/' },
];

let faceTimeDismissed = false;
let redrawPhoneLockscreen: (() => void) | null = null;

export function dismissPhoneFaceTimeNotif() {
  if (faceTimeDismissed) return;
  faceTimeDismissed = true;
  // Disable FaceTime hit region once dismissed
  const ft = PHONE_NOTIF_REGIONS.find((r) => r.action === 'facetime');
  if (ft) {
    ft.vMin = -1;
    ft.vMax = -1;
  }
  redrawPhoneLockscreen?.();
}

export const PHONE_NOTIF_REGIONS: ClickableRegion[] = [
  // Card 0: Messenger (lilienne — time-aware message) y=668..762 (v: 0.373..0.451)
  { uMin: 0.03, uMax: 0.97, vMin: 0.370, vMax: 0.455, label: 'Messenger (lilienne)', href: 'https://www.facebook.com/katto.jsx/' },
  // Card 1: FaceTime (Missed FaceTime Video) y=774..858 (v: 0.294..0.363)
  { uMin: 0.03, uMax: 0.97, vMin: 0.290, vMax: 0.368, label: 'Missed FaceTime (lilienne)', action: 'facetime' },
  // Card 2: Gmail (You found my portfolio! -> Opens Gmail app) y=870..970 (v: 0.202..0.285)
  { uMin: 0.03, uMax: 0.97, vMin: 0.198, vMax: 0.288, label: 'Gmail — Open Message', action: 'gmail' },
  // Card 3: Full Portfolio (Katto.jsx) y=982..1066 (v: 0.123..0.192)
  { uMin: 0.03, uMax: 0.97, vMin: 0.120, vMax: 0.196, label: 'Katto.jsx Portfolio', href: 'https://kattojsx.vercel.app' },
  // Bottom-right iOS 26 Liquid Glass Camera button
  { uMin: 0.72, uMax: 0.96, vMin: 0.015, vMax: 0.098, label: 'Camera', action: 'camera' },
];

export const BIO_LINK_REGIONS: ClickableRegion[] = [
  { uMin: 0.068, uMax: 0.370, vMin: 0.108, vMax: 0.200, label: 'Full Portfolio', href: 'https://kattojsx.vercel.app' },
  { uMin: 0.376, uMax: 0.572, vMin: 0.108, vMax: 0.200, label: 'Résumé', action: 'resume' },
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

    // 3. Authentic iOS 26 Short Date + Sculpted Liquid-Glass Depth-Effect Clock
    const now = new Date();
    const hour = now.getHours();
    const min = now.getMinutes();
    const hh = hour % 12 || 12;
    const mm = String(min).padStart(2, '0');
    const wk = now.toLocaleDateString('en-US', { weekday: 'short' });
    const mo = now.toLocaleDateString('en-US', { month: 'short' });
    const dy = now.getDate();
    const dateStr = `${wk} ${mo} ${dy}`;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 1.5;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.font = '600 28px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
    ctx.fillText(dateStr, W / 2, 134);

    // iOS 26 Liquid Glass Clock Digits (translucent refractive glass + luminous specular rim!)
    const timeStr = `${hh}:${mm}`;
    ctx.font = '700 156px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
    const clockGrad = ctx.createLinearGradient(0, 152, 0, 298);
    clockGrad.addColorStop(0, 'rgba(255, 255, 255, 0.56)');
    clockGrad.addColorStop(0.42, 'rgba(218, 228, 248, 0.26)');
    clockGrad.addColorStop(0.74, 'rgba(200, 214, 240, 0.34)');
    clockGrad.addColorStop(1, 'rgba(255, 255, 255, 0.52)');
    ctx.shadowColor = 'rgba(10, 18, 36, 0.34)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = clockGrad;
    ctx.fillText(timeStr, W / 2, 290);

    // Inner luminous glass highlight & crisp iOS 26 specular edge stroke
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 2.4;
    ctx.strokeText(timeStr, W / 2, 290);
    ctx.restore();

    // True iOS Depth Effect foreground layer: her hair crown naturally overlaps the bottom of the live clock!
    if (crownImg) {
      ctx.drawImage(crownImg, 0, wallOffsetY, W, crownImg.height * wallScale);
    }

    // Subtle lower refractive scrim so Liquid Glass cards pop crisply
    const botScrim = ctx.createLinearGradient(0, 620, 0, H);
    botScrim.addColorStop(0, 'rgba(10, 14, 24, 0)');
    botScrim.addColorStop(0.45, 'rgba(10, 14, 24, 0.24)');
    botScrim.addColorStop(1, 'rgba(8, 12, 22, 0.58)');
    ctx.fillStyle = botScrim;
    ctx.fillRect(0, 620, W, H - 620);

    // Time-aware dynamic Messenger text from lilienne!
    const getLilienneText = (): { line1: string; line2: string } => {
      if (hour >= 2 && hour < 5) {
        return { line1: 'Messenger', line2: 'why are u still awake 🥺 go sleep!' };
      }
      if (hour === 0 || hour === 1) {
        return { line1: 'Messenger', line2: 'good night baby, sleep well 🌙' };
      }
      const isBreakfast = hour === 7 || (hour === 8 && min < 30);
      const isLunch = (hour === 11 && min >= 30) || hour === 12 || (hour === 13 && min < 30);
      const isDinner = hour === 18 || hour === 19;
      if (isBreakfast || isLunch || isDinner) {
        return { line1: 'Messenger', line2: "eat well baby! don't skip meals 🍱" };
      }
      if (hour >= 5 && hour < 11) {
        return { line1: 'Messenger', line2: 'good morning baby ☀️ good luck today!' };
      }
      return { line1: 'Messenger', line2: 'i miss you, good luck baby! ❤️' };
    };
    const lilMsg = getLilienneText();

    // Helper: authentic iOS 26 Liquid Glass rounded card (frosted dark-refractive glass + top specular caustic sheen + luminous white rim)
    const drawLiquidGlassCard = (x: number, y: number, w: number, h: number, r = 28, glow = false) => {
      ctx.save();
      ctx.shadowColor = glow ? 'rgba(66, 133, 244, 0.45)' : 'rgba(0, 0, 0, 0.32)';
      ctx.shadowBlur = glow ? 22 : 18;
      ctx.shadowOffsetY = glow ? 2 : 6;
      const glassGrad = ctx.createLinearGradient(x, y, x, y + h);
      glassGrad.addColorStop(0, glow ? 'rgba(34, 42, 62, 0.60)' : 'rgba(28, 36, 52, 0.52)');
      glassGrad.addColorStop(0.5, glow ? 'rgba(22, 28, 44, 0.54)' : 'rgba(18, 24, 36, 0.44)');
      glassGrad.addColorStop(1, glow ? 'rgba(30, 36, 56, 0.58)' : 'rgba(24, 32, 46, 0.50)');
      ctx.fillStyle = glassGrad;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fill();
      ctx.shadowColor = 'transparent';

      // Subtle top-edge liquid glass caustic sheen
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.clip();
      const topSheen = ctx.createLinearGradient(x, y, x, y + 24);
      topSheen.addColorStop(0, glow ? 'rgba(255, 255, 255, 0.34)' : 'rgba(255, 255, 255, 0.28)');
      topSheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = topSheen;
      ctx.fillRect(x, y, w, 24);
      ctx.restore();

      if (glow) {
        // Luminous glowing line border around Gmail card to signify "tap to open!"
        const glowGrad = ctx.createLinearGradient(x, y, x + w, y + h);
        glowGrad.addColorStop(0, '#60a5fa');
        glowGrad.addColorStop(0.32, '#f87171');
        glowGrad.addColorStop(0.66, '#fbbf24');
        glowGrad.addColorStop(1, '#34d399');

        ctx.save();
        ctx.shadowColor = 'rgba(248, 113, 113, 0.78)';
        ctx.shadowBlur = 16;
        ctx.strokeStyle = glowGrad;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.stroke();

        // Crisp inner bright specular rim line
        ctx.shadowColor = 'rgba(96, 165, 250, 0.75)';
        ctx.shadowBlur = 8;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, r - 1.5);
        ctx.stroke();
        ctx.restore();
      } else {
        // Crisp specular Liquid Glass rim border
        const rimGrad = ctx.createLinearGradient(x, y, x + w, y + h);
        rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
        rimGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.32)');
        rimGrad.addColorStop(1, 'rgba(255, 255, 255, 0.58)');
        ctx.strokeStyle = rimGrad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.stroke();
      }
      ctx.restore();
    };

    // Helper: crisp app badges inside Liquid Glass notifications
    const drawNotifIcon = (kind: 'messenger' | 'facetime' | 'gmail' | 'portfolio', x: number, y: number, s: number) => {
      ctx.save();
      if (kind === 'messenger') {
        // Circular contact avatar + bottom-right Messenger bubble badge (exact iOS 26 contact notification look!)
        ctx.save();
        ctx.beginPath();
        ctx.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2);
        const avGrad = ctx.createLinearGradient(x, y, x + s, y + s);
        avGrad.addColorStop(0, '#f472b6');
        avGrad.addColorStop(1, '#7c3aed');
        ctx.fillStyle = avGrad;
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 22px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('L', x + s / 2, y + s / 2 + 1);
        ctx.restore();

        // Corner Messenger gradient badge
        const bx = x + s - 10;
        const by = y + s - 10;
        const mg = ctx.createLinearGradient(bx - 11, by + 11, bx + 11, by - 11);
        mg.addColorStop(0, '#0084ff');
        mg.addColorStop(0.55, '#a033ff');
        mg.addColorStop(1, '#ff5280');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(bx, by, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(bx - 5, by + 2.5);
        ctx.lineTo(bx - 1, by - 3);
        ctx.lineTo(bx + 1.5, by);
        ctx.lineTo(bx + 5, by - 2.5);
        ctx.lineTo(bx + 1, by + 3);
        ctx.lineTo(bx - 1.5, by);
        ctx.closePath();
        ctx.fill();
      } else if (kind === 'facetime') {
        // Authentic iOS green FaceTime tile + red missed indicator dot
        ctx.beginPath();
        ctx.roundRect(x, y, s, s, 13);
        const fg = ctx.createLinearGradient(x, y, x, y + s);
        fg.addColorStop(0, '#4ade80');
        fg.addColorStop(1, '#16a34a');
        ctx.fillStyle = fg;
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(x + 9, y + 14, 21, 18, 4.5);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x + 31, y + 20);
        ctx.lineTo(x + 40, y + 15);
        ctx.lineTo(x + 40, y + 31);
        ctx.lineTo(x + 31, y + 26);
        ctx.closePath();
        ctx.fill();
        // Red missed-call badge dot
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(x + s - 3, y + 3, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (kind === 'gmail') {
        // Authentic crisp white Gmail tile + multicolor M
        ctx.beginPath();
        ctx.roundRect(x, y, s, s, 13);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 5.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Blue left leg
        ctx.strokeStyle = '#4285f4';
        ctx.beginPath();
        ctx.moveTo(x + 11, y + 34);
        ctx.lineTo(x + 11, y + 15);
        ctx.stroke();
        // Green right leg
        ctx.strokeStyle = '#34a853';
        ctx.beginPath();
        ctx.moveTo(x + 37, y + 34);
        ctx.lineTo(x + 37, y + 15);
        ctx.stroke();
        // Red left V + Yellow right V
        ctx.strokeStyle = '#ea4335';
        ctx.beginPath();
        ctx.moveTo(x + 11, y + 15);
        ctx.lineTo(x + 24, y + 25);
        ctx.stroke();
        ctx.strokeStyle = '#fbbc05';
        ctx.beginPath();
        ctx.moveTo(x + 37, y + 15);
        ctx.lineTo(x + 24, y + 25);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.roundRect(x, y, s, s, 13);
        const pg = ctx.createLinearGradient(x, y, x + s, y + s);
        pg.addColorStop(0, '#dc2626');
        pg.addColorStop(1, '#111114');
        ctx.fillStyle = pg;
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 22px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('K.', x + s / 2 + 1, y + s / 2 + 1);
      }
      ctx.restore();
    };

    // 4. Four Living iOS 26 Liquid Glass Notifications (aligned cleanly with PHONE_NOTIF_REGIONS!)
    type NotifItem = {
      kind: 'messenger' | 'facetime' | 'gmail' | 'portfolio';
      y: number;
      h: number;
      title: string;
      subtitle: string;
      body: string;
      time: string;
      subColor?: string;
    };
    const glassNotifs: NotifItem[] = [
      {
        kind: 'messenger',
        y: 668,
        h: 94,
        title: 'lilienne',
        subtitle: lilMsg.line1,
        body: lilMsg.line2,
        time: 'now',
      },
      {
        kind: 'facetime',
        y: 774,
        h: 84,
        title: 'FaceTime',
        subtitle: 'Missed FaceTime Video',
        body: 'lilienne · Tap to call back',
        time: '4m ago',
        subColor: '#fecaca',
      },
      {
        kind: 'gmail',
        y: 870,
        h: 100,
        title: 'Catherine Arnado',
        subtitle: 'You found my portfolio! ✨',
        body: 'Connect to my socials & explore my works',
        time: '2m ago',
      },
      {
        kind: 'portfolio',
        y: 982,
        h: 84,
        title: 'Katto.jsx',
        subtitle: 'Full Portfolio Live ↗',
        body: 'kattojsx.vercel.app — Tap to visit',
        time: 'pinned',
      },
    ];

    glassNotifs.forEach((n) => {
      if (n.kind === 'facetime' && faceTimeDismissed) return;
      drawLiquidGlassCard(24, n.y, W - 48, n.h, 28, n.kind === 'gmail');
      drawNotifIcon(n.kind, 42, n.y + (n.h - 48) / 2, 48);

      ctx.save();
      ctx.textAlign = 'left';
      ctx.shadowColor = 'rgba(0,0,0,0.32)';
      ctx.shadowBlur = 4;

      // Title
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
      ctx.fillText(n.title, 104, n.y + 28);

      // Subtitle (bold line)
      ctx.fillStyle = n.subColor ?? 'rgba(255, 255, 255, 0.96)';
      ctx.font = '700 16px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
      ctx.fillText(n.subtitle, 104, n.y + 51, W - 156);

      // Body line
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.font = '500 15px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
      ctx.fillText(n.body, 104, n.y + (n.h >= 94 ? 75 : 72), W - 144);

      // Right timestamp
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.font = '500 14px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
      ctx.fillText(n.time, W - 44, n.y + 27);
      ctx.restore();
    });

    // 5. iOS 26 Liquid Glass Bottom Flashlight & Camera Circles + Home Indicator
    const drawGlassCircle = (cx: number, cy: number, r: number) => {
      ctx.save();
      const cg = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
      cg.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
      cg.addColorStop(1, 'rgba(220, 232, 248, 0.14)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    };

    const flX = 96;
    const camX = W - 96;
    const btnY = H - 72;

    drawGlassCircle(flX, btnY, 32);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(flX - 7, btnY - 14, 14, 6, 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(flX - 4.5, btnY - 7, 9, 20, 2);
    ctx.fill();

    drawGlassCircle(camX, btnY, 32);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(camX - 13, btnY - 9, 26, 18, 4);
    ctx.fill();
    ctx.fillRect(camX - 5.5, btnY - 13, 11, 4.5);
    ctx.fillStyle = 'rgba(28, 34, 48, 0.85)';
    ctx.beginPath();
    ctx.arc(camX, btnY + 0.5, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Home indicator pill
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.beginPath();
    ctx.roundRect(W / 2 - 96, H - 20, 192, 5.5, 3);
    ctx.fill();

    ctx.restore();
  };

  let loadedWall: HTMLImageElement | null = null;
  let loadedCrown: HTMLImageElement | null = null;
  drawLockscreen(null, null);
  const tex = toTexture(c);

  redrawPhoneLockscreen = () => {
    drawLockscreen(loadedWall, loadedCrown);
    tex.needsUpdate = true;
  };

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

  // Keep live clock & time-aware Messenger texts alive automatically every 30s!
  if (typeof window !== 'undefined') {
    window.setInterval(() => {
      drawLockscreen(loadedWall, loadedCrown);
      tex.needsUpdate = true;
    }, 30000);
  }

  return tex;
}


/** Crisp 1-draw-call stacked paper-edge texture (simulates ~50 layered cream/kraft/slate sheets!) */
export function createPageStackEdgeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#ece8df';
  ctx.fillRect(0, 0, 256, 256);

  const tones = ['#f4f1ea', '#e5dfd3', '#ede6d8', '#dde3ec', '#f2eee6', '#dfd8cb'];
  for (let y = 0; y < 256; y += 5) {
    ctx.fillStyle = tones[((y / 5) | 0) % tones.length];
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = 'rgba(35, 28, 20, 0.22)';
    ctx.fillRect(0, y + 4, 256, 1);
  }
  return toTexture(c, 2, 1, true);
}


/** Small Post-it page-flag sticky note texture (Creative / Curious / Meticulous) */
export function createStickyFlagTexture(
  bgStart: string,
  bgEnd: string,
  textColor: string,
  label: string
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 76);
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, bgStart);
  grad.addColorStop(0.65, bgEnd);
  grad.addColorStop(1, bgStart);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 76);

  // Subtle paper fiber grain
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect((i * 53) % 256, (i * 29) % 76, 2, 1.5);
  }

  // Subtle translucent adhesive left edge sheen
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(0, 0, 44, 76);

  ctx.fillStyle = textColor;
  ctx.font = '700 36px "Caveat", cursive';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 134, 40);

  return toTexture(c);
}


/** Royal-blue translucent taped ribbon strip across the bottom of the main Bio paper */
export function createBottomRibbonTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 84;
  const [c, ctx] = makeCanvas(W, H);

  // Subtle ribbon shape with slightly angled torn/snipped left end
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(16, 10);
  ctx.lineTo(W - 8, 8);
  ctx.lineTo(W - 4, H - 8);
  ctx.lineTo(4, H - 10);
  ctx.quadraticCurveTo(14, H / 2, 16, 10);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, 'rgba(26, 54, 178, 0.94)');
  grad.addColorStop(0.28, 'rgba(37, 74, 206, 0.92)');
  grad.addColorStop(0.55, 'rgba(46, 88, 224, 0.90)');
  grad.addColorStop(0.82, 'rgba(34, 68, 198, 0.93)');
  grad.addColorStop(1, 'rgba(24, 52, 172, 0.95)');
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle satin/washi tape longitudinal sheen
  const sheen = ctx.createLinearGradient(0, 8, 0, H - 8);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
  sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.03)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.14)');
  ctx.fillStyle = sheen;
  ctx.fill();

  // Crisp white text + outline stars matching reference ribbon
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 31px "Manrope", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Full-Stack Dev     ☆     AI Engineer     ☆     Graphic Designer', W / 2 + 4, H / 2 + 1);
  ctx.restore();

  return toTexture(c);
}
