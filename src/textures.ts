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
    ctx.fillText('KATTO.JSX // PORTFOLIO', 74, 56);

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

/** Scrapbook / Editorial Collage Note Sheet inside the folder (highlighter tape, gradient ribbons, red pushpins + string, pinned real art & curled corner!) */
export function createNoteSheetTexture(_bgColor: string, title: string, _lines: string[]): THREE.CanvasTexture {
  const W = 768;
  const H = 1024;
  const [c, ctx] = makeCanvas(W, H);
  const tex = toTexture(c);
  const key = title.toLowerCase();

  // Helper: neon highlighter tape strip behind headings
  const drawHighlighter = (x: number, y: number, w: number, h: number, color = '#d9f99d', tilt = -0.02) => {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(tilt);
    ctx.fillStyle = color;
    ctx.shadowColor = 'rgba(0,0,0,0.08)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  };

  // Helper: glossy 3D red pushpin
  const drawPushpin = (px: number, py: number) => {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(px + 5, py + 7, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(px - 4, py - 4, 2, px, py, 14);
    g.addColorStop(0, '#ff6b6b');
    g.addColorStop(0.55, '#dc2626');
    g.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(px - 4, py - 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Helper: double-bordered outlined pill badge (Reference #2 style!)
  const drawPillBadge = (x: number, y: number, w: number, h: number, label: string, sub = '', fill = '#facc15') => {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.12)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(x - 6, y - 6, w + 12, h + 12, (h + 12) / 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#141416';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (sub) {
      ctx.font = '700 26px "Inter", sans-serif';
      ctx.fillText(label, x + w / 2, y + h * 0.38);
      ctx.font = '600 20px "Inter", sans-serif';
      ctx.fillText(sub, x + w / 2, y + h * 0.70);
    } else {
      ctx.font = '700 26px "Inter", sans-serif';
      ctx.fillText(label, x + w / 2, y + h / 2);
    }
    ctx.restore();
  };

  // Helper: curled bottom-right page corner shadow
  const drawCurledCorner = () => {
    ctx.save();
    const cs = 108;
    const g = ctx.createLinearGradient(W - cs, H - cs, W, H);
    g.addColorStop(0, 'rgba(0,0,0,0.0)');
    g.addColorStop(0.45, 'rgba(0,0,0,0.14)');
    g.addColorStop(0.55, '#fafaf9');
    g.addColorStop(1, '#d4d4d8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(W - cs, H);
    ctx.quadraticCurveTo(W - cs * 0.35, H - cs * 0.35, W, H - cs);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // Helper: glossy app icon badge
  const drawAppIcon = (cx: number, cy: number, bg: string, fg: string, txt: string, sub: string) => {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.14)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(cx - 42, cy - 42, 84, 84, 20);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = fg;
    ctx.font = '800 32px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, cx, cy);
    ctx.fillStyle = '#27272a';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(sub, cx, cy + 62);
    ctx.restore();
  };

  const loadedImgs = new Map<string, HTMLImageElement>();

  const drawFrameCard = (
    cx: number,
    cy: number,
    w: number,
    h: number,
    rot: number,
    borderColor: string,
    src: string
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-w / 2 - 10, -h / 2 - 10, w + 20, h + 20);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = borderColor;
    ctx.fillRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10);

    const img = loadedImgs.get(src);
    if (img && img.naturalWidth > 0) {
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    } else {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(-w / 2, -h / 2, w, h);
    }
    ctx.restore();
  };

  const renderAll = () => {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    // Crisp editorial paper card silhouette with subtle torn top edge
    ctx.beginPath();
    ctx.moveTo(0, 14);
    for (let x = 0; x <= W; x += 18) {
      ctx.lineTo(x, 10 + Math.sin(x * 0.21) * 3.5);
    }
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.clip();

    // Clean warm-white heavy paper stock + ultra-subtle fiber
    ctx.fillStyle = '#faf9f6';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 4500; i++) {
      ctx.fillStyle = `rgba(0,0,0,${(i % 7) * 0.004})`;
      ctx.fillRect((i * 197) % W, (i * 313) % H, 2, 2);
    }

    // Metallic silver binder clip at top-right/center (Reference #1 detail!)
    ctx.save();
    ctx.fillStyle = '#52525b';
    ctx.fillRect(W - 210, 0, 126, 46);
    ctx.fillStyle = '#a1a1aa';
    ctx.fillRect(W - 196, 12, 98, 22);
    ctx.restore();

    if (key.includes('experience')) {
      // === SHEET 1: EXPERIENCE & ROLE (Gradient Role Ribbons + App Icons + Curled Corner) ===
      drawHighlighter(46, 62, 415, 62, '#d9f99d', -0.015);
      ctx.fillStyle = '#18181b';
      ctx.font = '800 50px "Inter", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('Experience & Role', 60, 110);

      // Intro blurb
      ctx.fillStyle = '#3f3f46';
      ctx.font = '500 22px "Inter", sans-serif';
      ctx.fillText('Full-stack developer, AI engineer & visual designer', 54, 162);
      ctx.fillText('shipping high-craft web apps, CV kiosks & 3D sites.', 54, 192);

      // 3 Vibrant Horizontal Gradient Role Ribbons (Reference #1 style!)
      const ribbons = [
        {
          y: 230,
          c1: '#4ade80',
          c2: 'rgba(74,222,128,0.04)',
          role: 'Full-Stack & AI Engineer',
          date: '2024 – Ongoing  ·  TunaEye · CROSSCERT · KIESIS',
          fg: '#14532d',
        },
        {
          y: 356,
          c1: '#6366f1',
          c2: 'rgba(99,102,241,0.06)',
          role: 'Visual & 3D Web Designer',
          date: '2023 – Ongoing  ·  Katto.jsx · Secret Santa 3D',
          fg: '#ffffff',
        },
        {
          y: 482,
          c1: '#f59e0b',
          c2: 'rgba(245,158,11,0.06)',
          role: 'Media & Brand Designer',
          date: '2023 – 2026  ·  CETSO · HCDC ITS · Freelance',
          fg: '#451a03',
        },
      ];

      ribbons.forEach((rb) => {
        const g = ctx.createLinearGradient(52, rb.y, 700, rb.y);
        g.addColorStop(0, rb.c1);
        g.addColorStop(0.75, rb.c1 + '55');
        g.addColorStop(1, rb.c2);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(52, rb.y, 650, 102, 10);
        ctx.fill();

        ctx.fillStyle = rb.fg;
        ctx.font = '800 34px "Inter", sans-serif';
        ctx.fillText(rb.role, 72, rb.y + 46);
        ctx.font = 'italic 600 21px "Inter", sans-serif';
        ctx.fillText(rb.date, 72, rb.y + 82);
      });

      // Shipped highlights
      drawHighlighter(52, 624, 210, 40, '#fecaca', 0.01);
      ctx.fillStyle = '#18181b';
      ctx.font = '800 28px "Inter", sans-serif';
      ctx.fillText('Key Builds', 64, 654);

      const bullets = [
        '• TunaEye Kiosk — CNN + YOLOv8 freshness grading',
        '• CETSO Elections 2026 — 500+ live student votes',
        '• CROSSCERT & HCDC Archive — campus web systems',
      ];
      ctx.fillStyle = '#27272a';
      ctx.font = '500 22px "Inter", sans-serif';
      bullets.forEach((b, i) => ctx.fillText(b, 56, 704 + i * 36));

      // Bottom Glossy App Icon Badges Row (Reference #1 & #2 style!)
      drawAppIcon(114, 886, '#3178c6', '#ffffff', 'TS', 'TypeScript');
      drawAppIcon(248, 886, '#09090b', '#38bdf8', '⚛', 'React');
      drawAppIcon(382, 886, '#001e36', '#31a8ff', 'Ps', 'Photoshop');
      drawAppIcon(516, 886, '#06b6d4', '#ffffff', 'Cv', 'Canva');
      drawAppIcon(650, 886, '#18181b', '#f4f4f5', 'CC', 'CapCut');
    } else if (key.includes('org')) {
      // === SHEET 2: ORGANIZATIONS & SKILLS (Red Pushpins + Curved Connecting String + Pinned Design Cards!) ===
      drawHighlighter(46, 58, 345, 58, '#d9f99d', -0.018);
      ctx.fillStyle = '#18181b';
      ctx.font = '800 46px "Inter", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Organizations', 60, 104);

      // Curved thin connecting strings between red pushpins (exact Reference #2 look!)
      ctx.save();
      ctx.strokeStyle = '#27272a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(210, 184);
      ctx.quadraticCurveTo(360, 230, 560, 206);
      ctx.moveTo(210, 184);
      ctx.quadraticCurveTo(100, 290, 124, 340);
      ctx.moveTo(124, 340);
      ctx.quadraticCurveTo(220, 430, 310, 488);
      ctx.moveTo(560, 206);
      ctx.quadraticCurveTo(540, 350, 490, 376);
      ctx.stroke();
      ctx.restore();

      // Double-bordered outlined pill badges (Reference #2 style!)
      drawPillBadge(205, 166, 370, 74, 'HCDC ITS', 'Information Tech Society', '#fde047');
      drawPillBadge(88, 294, 320, 82, 'CETSO Media', 'Eng & Tech Students Org', '#facc15');
      drawPillBadge(435, 318, 275, 76, 'GDG Davao', 'Google Dev Groups', '#fde047');
      drawPillBadge(195, 436, 420, 80, 'For Girls Who Build PH', 'Builder Card #FGWB-34799', '#fecaca');

      // 3D glossy red pushpins pinned onto the pill edges!
      drawPushpin(210, 184);
      drawPushpin(560, 206);
      drawPushpin(106, 340);
      drawPushpin(490, 376);
      drawPushpin(310, 488);

      // Pinned Recent Design Collage Cards (Reference #1 style!)
      drawHighlighter(52, 562, 260, 44, '#bae6fd', -0.015);
      ctx.fillStyle = '#18181b';
      ctx.font = '800 30px "Inter", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Featured Art', 66, 594);

      drawFrameCard(220, 790, 290, 290, -0.05, '#facc15', '/designs/pubmat_media.webp');
      drawFrameCard(535, 785, 290, 290, 0.05, '#ef4444', '/designs/roster_redzone.webp');
      drawPushpin(215, 648);
      drawPushpin(538, 642);
    } else {
      // === SHEET 3: EDUCATION & VERIFIED CERTS (Highlighter Tape + 2026 Badge + Pinned Cert Collage!) ===
      drawHighlighter(46, 58, 285, 58, '#d9f99d', -0.015);
      ctx.fillStyle = '#18181b';
      ctx.font = '800 46px "Inter", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Education', 62, 104);

      // Year badge pill + University info (Reference #2 layout!)
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.12)';
      ctx.shadowBlur = 10;
      ctx.fillRect(52, 148, 175, 52);
      ctx.restore();
      ctx.fillStyle = '#b45309';
      ctx.font = '800 28px "JetBrains Mono", monospace';
      ctx.fillText('2022–26', 76, 184);

      ctx.fillStyle = '#18181b';
      ctx.font = '800 30px "Inter", sans-serif';
      ctx.fillText('Holy Cross of Davao College', 252, 172);
      ctx.fillStyle = '#52525b';
      ctx.font = '500 22px "Inter", sans-serif';
      ctx.fillText('BS Information Technology · Davao City, PH', 252, 206);

      // Focus pills with red pushpin string
      drawHighlighter(52, 244, 240, 44, '#fecaca', 0.01);
      ctx.fillStyle = '#18181b';
      ctx.font = '800 28px "Inter", sans-serif';
      ctx.fillText('Certificates', 64, 276);

      // 2x2 Pinned Real Certificates Collage (Reference #1 yellow-framed cards!)
      drawFrameCard(212, 456, 285, 210, -0.04, '#facc15', '/certs/cert_1.webp');
      drawFrameCard(545, 466, 285, 210, 0.04, '#38bdf8', '/certs/cert_2.webp');
      drawFrameCard(218, 742, 285, 210, 0.03, '#a855f7', '/certs/cert_3.webp');
      drawFrameCard(542, 748, 285, 210, -0.04, '#ef4444', '/certs/cert_4.webp');

      drawPushpin(210, 355);
      drawPushpin(545, 365);
      drawPushpin(215, 640);
      drawPushpin(545, 646);

      ctx.fillStyle = '#52525b';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillText('BITDEGREE · CETSO · CODECHUM · GDG DAVAO', 58, 946);
    }

    drawCurledCorner();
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

/** White lined bio sheet inside the folder with clickable résumé & contact me highlights */
export function createBioSheetTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 720);
  ctx.fillStyle = '#f4f1ec';
  ctx.fillRect(0, 0, 1024, 720);

  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 2;
  for (let y = 120; y < 680; y += 44) {
    ctx.beginPath();
    ctx.moveTo(42, y);
    ctx.lineTo(982, y);
    ctx.stroke();
  }

  [180, 360, 540].forEach((hy) => {
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(46, hy, 12, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = '#141316';
  ctx.font = '700 84px "Caveat", cursive';
  ctx.fillText("hi, I'm Catherine", 110, 152);

  const lines = [
    'Full-stack developer, AI engineer & visual',
    'designer based in Davao City, Philippines.',
    'I build high-performance web apps, 3D',
    'interactive interfaces, and computer vision',
    'systems like TunaEye Kiosk & CROSSCERT.',
    'Always shipping clean craft with speed.',
  ];
  ctx.font = '500 36px "Caveat", cursive';
  ctx.fillStyle = 'rgba(24,20,22,0.9)';
  lines.forEach((line, i) => {
    ctx.fillText(line, 110, 234 + i * 44);
  });

  // Clickable buttons on the bio sheet (matched by UV hitboxes in main.ts!)
  ctx.fillStyle = 'rgba(220, 38, 38, 0.16)';
  ctx.fillRect(108, 550, 200, 48);
  ctx.fillRect(334, 550, 236, 48);
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(108, 550, 200, 48);
  ctx.strokeRect(334, 550, 236, 48);

  ctx.fillStyle = '#141316';
  ctx.font = '700 34px "Caveat", cursive';
  ctx.fillText('résumé →', 142, 584);
  ctx.fillText('contact me →', 368, 584);

  // Polaroid frame on right
  ctx.save();
  ctx.translate(815, 290);
  ctx.rotate(0.08);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.22)';
  ctx.shadowBlur = 18;
  ctx.fillRect(-130, -155, 260, 315);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#1c1c21';
  ctx.fillRect(-110, -135, 220, 220);
  ctx.fillStyle = '#141316';
  ctx.font = '700 34px "Caveat", cursive';
  ctx.textAlign = 'center';
  ctx.fillText('@katto.jsx', 0, 130);
  ctx.restore();

  const tex = toTexture(c);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.save();
    ctx.translate(815, 290);
    ctx.rotate(0.08);
    ctx.beginPath();
    ctx.rect(-110, -135, 220, 220);
    ctx.clip();
    const scale = Math.max(220 / img.width, 220 / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, -dw / 2, -25 - dh / 2, dw, dh);
    ctx.restore();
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
  action?: 'phone';
}

export const LAPTOP_PROJECT_REGIONS: ClickableRegion[] = [
  { uMin: 0.05, uMax: 0.95, vMin: 0.56, vMax: 0.72, label: 'TunaEye Kiosk', href: 'https://kiosktunaeye.vercel.app' },
  { uMin: 0.05, uMax: 0.95, vMin: 0.39, vMax: 0.55, label: 'Secret Santa 3D', href: 'https://yepvecelapp.vercel.app' },
  { uMin: 0.05, uMax: 0.95, vMin: 0.22, vMax: 0.38, label: 'CROSSCERT', href: 'https://crosscert.vercel.app' },
  { uMin: 0.05, uMax: 0.95, vMin: 0.05, vMax: 0.21, label: 'CETSO Voting', href: 'https://cetso-voting.vercel.app/' },
];

export const PHONE_NOTIF_REGIONS: ClickableRegion[] = [
  { uMin: 0.05, uMax: 0.95, vMin: 0.319, vMax: 0.371, label: 'GitHub', href: 'https://github.com/katto-1204' },
  { uMin: 0.05, uMax: 0.95, vMin: 0.263, vMax: 0.314, label: 'Email', href: 'mailto:g11arnadoc@gmail.com' },
  { uMin: 0.05, uMax: 0.95, vMin: 0.206, vMax: 0.258, label: 'Book a Call', href: 'https://cal.com/catherine-arnado-qjp0c2' },
  { uMin: 0.05, uMax: 0.95, vMin: 0.150, vMax: 0.201, label: 'Instagram', href: 'https://instagram.com/katto.jsx' },
  { uMin: 0.05, uMax: 0.95, vMin: 0.093, vMax: 0.145, label: 'FGWB Builder Card', href: 'https://forgirlswhobuild.com/card/FGWB-34799' },
];

export const BIO_LINK_REGIONS: ClickableRegion[] = [
  { uMin: 0.1, uMax: 0.31, vMin: 0.15, vMax: 0.25, label: 'Résumé', href: 'https://kattojsx.vercel.app/resume' },
  { uMin: 0.32, uMax: 0.56, vMin: 0.15, vMax: 0.25, label: 'Contact Me', action: 'phone' },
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

    // 4. 5 Sleek Bottom-Stacked iOS 18 Frosted-Glass Notifications (keeps her entire face 100% uncovered!)
    type IconKind = 'github' | 'mail' | 'cal' | 'ig' | 'fgwb';
    const notifs: { kind: IconKind; app: string; sub: string; time: string }[] = [
      { kind: 'github', app: 'GitHub', sub: '@katto-1204 — See my repositories', time: 'now' },
      { kind: 'mail', app: 'Mail', sub: 'g11arnadoc@gmail.com — Open for collabs', time: '4m ago' },
      { kind: 'cal', app: 'Calendar', sub: 'Book a quick call · cal.com/catherine-arnado', time: '12m ago' },
      { kind: 'ig', app: 'Instagram', sub: '@katto.jsx — Visual design & 3D builds', time: '28m ago' },
      { kind: 'fgwb', app: 'FGWB PH', sub: 'Verified Builder Card #FGWB-34799', time: '1h ago' },
    ];

    const drawAppIcon = (kind: IconKind, x: number, y: number, s: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, s, s, 10);
      ctx.clip();

      if (kind === 'github') {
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
      } else if (kind === 'mail') {
        const g = ctx.createLinearGradient(x, y, x, y + s);
        g.addColorStop(0, '#38bdf8');
        g.addColorStop(1, '#2563eb');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, s, s);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.strokeRect(x + 8, y + 11.5, s - 16, s - 23);
        ctx.beginPath();
        ctx.moveTo(x + 8, y + 12.5);
        ctx.lineTo(x + s / 2, y + s * 0.54);
        ctx.lineTo(x + s - 8, y + 12.5);
        ctx.stroke();
      } else if (kind === 'cal') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(x, y, s, s * 0.32);
        ctx.fillStyle = '#111114';
        ctx.font = '800 19px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('27', x + s / 2, y + s * 0.79);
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
        const fg = ctx.createLinearGradient(x, y, x + s, y + s);
        fg.addColorStop(0, '#dc2626');
        fg.addColorStop(1, '#7f1d1d');
        ctx.fillStyle = fg;
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(x + s * 0.5, y + s * 0.18);
        ctx.quadraticCurveTo(x + s * 0.52, y + s * 0.48, x + s * 0.82, y + s * 0.5);
        ctx.quadraticCurveTo(x + s * 0.52, y + s * 0.52, x + s * 0.5, y + s * 0.82);
        ctx.quadraticCurveTo(x + s * 0.48, y + s * 0.52, x + s * 0.18, y + s * 0.5);
        ctx.quadraticCurveTo(x + s * 0.48, y + s * 0.48, x + s * 0.5, y + s * 0.18);
        ctx.fill();
      }
      ctx.restore();
    };

    notifs.forEach((n, i) => {
      const y = 768 + i * 69;
      ctx.fillStyle = 'rgba(24, 24, 28, 0.78)';
      ctx.beginPath();
      ctx.roundRect(26, y, W - 52, 62, 19);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      drawAppIcon(n.kind, 40, y + 11, 40);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 17.5px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
      ctx.fillText(n.app, 92, y + 28);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.font = '400 14.5px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
      ctx.fillText(n.sub, 92, y + 48, W - 134);

      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
      ctx.font = '500 13.5px -apple-system, BlinkMacSystemFont, "Manrope", sans-serif';
      ctx.fillText(n.time, W - 42, y + 26);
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
