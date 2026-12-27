/**
 * Exact vanilla-TS port of Catherine Arnado's ArcadeLoadingScreen from kattojsx.
 * Drives the slanted lifebar SVG (Red -> Gold -> Cyan/Green), leading-edge flare,
 * flying pixel sparks, TIME counter (00 -> 99), stage dashes, and impact flash.
 */
interface PixelSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

export function startArcadeLoader(onComplete?: () => void): void {
  const loaderEl = document.getElementById('loader') as HTMLDivElement | null;
  if (!loaderEl) {
    onComplete?.();
    return;
  }

  const clipRect = document.getElementById('hb-clip-rect') as SVGRectElement | null;
  const fillPath = document.getElementById('hb-fill-path') as SVGPathElement | null;
  const borderPath = document.getElementById('hb-border-path') as SVGPathElement | null;
  const circuitGroup = document.getElementById('hb-circuit-group') as SVGGElement | null;
  const flareGroup = document.getElementById('hb-flare-group') as SVGGElement | null;
  const flashRect = document.getElementById('hb-flash-rect') as SVGRectElement | null;
  const timeDigits = document.getElementById('hb-time-digits') as SVGTextElement | null;
  const dash1 = document.getElementById('hb-dash-1') as SVGLineElement | null;
  const dash2 = document.getElementById('hb-dash-2') as SVGLineElement | null;
  const dash3 = document.getElementById('hb-dash-3') as SVGLineElement | null;
  const particlesLayer = document.getElementById('hb-particles') as SVGGElement | null;
  const skipBtn = document.getElementById('loader-skip') as HTMLButtonElement | null;

  let done = false;
  let rafId = 0;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const sparks: { data: PixelSpark; el: SVGRectElement }[] = [];

  const finish = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(rafId);
    loaderEl.classList.add('hidden');
    window.setTimeout(() => {
      sparks.forEach((s) => s.el.remove());
      onComplete?.();
    }, 520);
  };

  skipBtn?.addEventListener('click', finish);

  const DURATION_MS = 2100;
  const HOLD_MS = 360;
  const startTime = performance.now();
  let lastNow = startTime;
  let spawnAcc = 0;
  let burstDone = false;

  const spawnSpark = (x: number, y: number, color: string, intense = false) => {
    if (!particlesLayer) return;
    const rect = document.createElementNS(SVGNS, 'rect');
    const size = intense ? 5 + Math.random() * 11 : 3.5 + Math.random() * 8.5;
    const angle = -Math.PI * 0.65 + Math.random() * Math.PI * 1.1;
    const speed = (intense ? 90 : 48) + Math.random() * (intense ? 170 : 105);
    const data: PixelSpark = {
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 32,
      vx: Math.cos(angle) * speed + 35,
      vy: Math.sin(angle) * speed - 18,
      size,
      life: 0,
      maxLife: 0.36 + Math.random() * 0.42,
      color,
    };
    rect.setAttribute('width', size.toFixed(1));
    rect.setAttribute('height', size.toFixed(1));
    rect.setAttribute('rx', '1');
    rect.setAttribute('fill', color);
    particlesLayer.appendChild(rect);
    sparks.push({ data, el: rect });
  };

  const easeCharge = (t: number) => {
    if (t < 0.28) return (t / 0.28) * 0.31;
    if (t < 0.68) {
      const u = (t - 0.28) / 0.4;
      return 0.31 + u * u * (3 - 2 * u) * 0.41;
    }
    const u = (t - 0.68) / 0.32;
    return 0.72 + (1 - Math.pow(1 - u, 3)) * 0.28;
  };

  const tick = (now: number) => {
    if (done) return;
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    const elapsed = now - startTime;
    const rawT = Math.min(1, elapsed / DURATION_MS);
    const p = easeCharge(rawT);

    const fillWidth = Math.max(0, p * 612);
    const headX = 120 + fillWidth;

    clipRect?.setAttribute('width', fillWidth.toFixed(1));

    let gradId = 'url(#hb-grad-red)';
    let borderHex = '#EF4444';
    let sparkColor = '#FCA5A5';
    let flareColor = '#FF4D4D';

    if (p >= 0.72) {
      gradId = 'url(#hb-grad-cyan)';
      borderHex = '#38F2B8';
      sparkColor = '#67E8F9';
      flareColor = '#4ADE80';
    } else if (p >= 0.34) {
      gradId = 'url(#hb-grad-gold)';
      borderHex = '#FACC15';
      sparkColor = '#FDE047';
      flareColor = '#FACC15';
    }

    fillPath?.setAttribute('fill', gradId);
    borderPath?.setAttribute('stroke', borderHex);

    if (circuitGroup) {
      const circuitOp = p >= 0.72 ? Math.min(0.45, (p - 0.72) / 0.16) : p >= 0.34 ? 0.12 : 0.06;
      circuitGroup.setAttribute('opacity', circuitOp.toFixed(3));
    }

    if (timeDigits) {
      const val = Math.min(99, Math.round(p * 99));
      timeDigits.textContent = String(val).padStart(2, '0');
    }

    dash1?.setAttribute('stroke', p > 0.05 ? '#FACC15' : 'rgba(255,255,255,0.22)');
    dash2?.setAttribute('stroke', p >= 0.34 ? '#FACC15' : 'rgba(255,255,255,0.22)');
    dash3?.setAttribute('stroke', p >= 0.72 ? '#4ADE80' : 'rgba(255,255,255,0.22)');

    if (flareGroup) {
      const active = rawT > 0.03 && rawT < 0.99;
      const pulse = 0.86 + Math.sin(elapsed * 0.035) * 0.18;
      flareGroup.setAttribute('transform', `translate(${headX.toFixed(1)}, 52) scale(${pulse.toFixed(3)})`);
      flareGroup.setAttribute('opacity', active ? '0.95' : '0');
      flareGroup.style.color = flareColor;
    }

    if (rawT > 0.04 && rawT < 0.98) {
      spawnAcc += dt * 42;
      while (spawnAcc >= 1) {
        spawnAcc -= 1;
        spawnSpark(headX, 52, sparkColor, false);
      }
    }

    if (rawT >= 1 && !burstDone) {
      burstDone = true;
      for (let k = 0; k < 18; k++) {
        spawnSpark(712, 52, k % 2 === 0 ? '#4ADE80' : '#67E8F9', true);
      }
    }

    if (flashRect) {
      if (burstDone) {
        const sinceBurst = Math.max(0, elapsed - DURATION_MS);
        const flashOp = Math.max(0, 0.72 * (1 - sinceBurst / 260));
        flashRect.setAttribute('opacity', flashOp.toFixed(3));
      } else {
        flashRect.setAttribute('opacity', '0');
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.data.life += dt;
      if (sp.data.life >= sp.data.maxLife) {
        sp.el.remove();
        sparks.splice(i, 1);
        continue;
      }
      sp.data.x += sp.data.vx * dt;
      sp.data.y += sp.data.vy * dt;
      sp.data.vx *= 0.95;
      sp.data.vy *= 0.95;
      const alpha = 1 - sp.data.life / sp.data.maxLife;
      sp.el.setAttribute('x', sp.data.x.toFixed(1));
      sp.el.setAttribute('y', sp.data.y.toFixed(1));
      sp.el.setAttribute('opacity', alpha.toFixed(3));
    }

    if (elapsed < DURATION_MS + HOLD_MS) {
      rafId = requestAnimationFrame(tick);
    } else {
      finish();
    }
  };

  rafId = requestAnimationFrame(tick);
}
