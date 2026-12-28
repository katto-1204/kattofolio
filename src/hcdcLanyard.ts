import * as THREE from 'three';

function seedRng(n: number) {
  let s = Math.max(1, Math.floor(n) % 2147483647);
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/**
 * Silky satin-matte sublimated polyester HCDC lanyard albedo + fine micro-weave bump map.
 * Matches the smooth fine-grain satin-polyester finish & subtle light-catching fabric sheen
 * of a real printed ID lanyard, retaining Catherine's signature HCDC crimson & royal-blue design.
 */
function createHcdcStrapTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const W = 2048;
  const H = 256;

  // --- 1. Satin-Polyester Albedo ---
  const cCanvas = document.createElement('canvas');
  cCanvas.width = W;
  cCanvas.height = H;
  const g = cCanvas.getContext('2d')!;

  const borderH = 22;
  const hcdcFont = '"Manrope", "Arial Black", Helvetica, Arial, sans-serif';

  // Rich satin crimson with gentle cylindrical roll shading along edges
  const redGrad = g.createLinearGradient(0, 0, 0, H);
  redGrad.addColorStop(0, '#6e0f14');
  redGrad.addColorStop(0.14, '#9e1920');
  redGrad.addColorStop(0.5, '#b81d25');
  redGrad.addColorStop(0.86, '#9e1920');
  redGrad.addColorStop(1, '#6e0f14');
  g.fillStyle = redGrad;
  g.fillRect(0, 0, W, H);

  // Crisp HCDC royal-blue selvedge borders
  const topBlue = g.createLinearGradient(0, 0, 0, borderH);
  topBlue.addColorStop(0, '#13276b');
  topBlue.addColorStop(0.55, '#2047bf');
  topBlue.addColorStop(1, '#183694');
  g.fillStyle = topBlue;
  g.fillRect(0, 0, W, borderH);

  const botBlue = g.createLinearGradient(0, H - borderH, 0, H);
  botBlue.addColorStop(0, '#183694');
  botBlue.addColorStop(0.45, '#2047bf');
  botBlue.addColorStop(1, '#13276b');
  g.fillStyle = botBlue;
  g.fillRect(0, H - borderH, W, borderH);

  // Ultra-fine silky satin-polyester micro-grain (subtle, smooth, realistic fabric texture)
  for (let y = 0; y < H; y += 2) {
    g.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.028)' : 'rgba(8,2,4,0.032)';
    g.fillRect(0, y, W, 1);
  }
  const rng = seedRng(1951);
  for (let i = 0; i < 6500; i++) {
    const px = rng() * W;
    const py = rng() * H;
    g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(10,3,5,0.038)';
    g.fillRect(px, py, 1.5, 1.5);
  }

  // Delicate thread stitch line inside the royal-blue selvedge border
  g.save();
  g.strokeStyle = 'rgba(225, 235, 255, 0.22)';
  g.lineWidth = 1.6;
  g.setLineDash([6, 5]);
  g.beginPath();
  g.moveTo(0, borderH + 4);
  g.lineTo(W, borderH + 4);
  g.moveTo(0, H - borderH - 4);
  g.lineTo(W, H - borderH - 4);
  g.stroke();
  g.restore();

  // Crisp sublimated white HCDC typography on both arms
  const drawHcdcLabel = (text: string, centerX: number, maxW: number) => {
    g.save();
    g.font = `800 80px ${hcdcFont}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 4.5;
    g.strokeStyle = 'rgba(18, 6, 8, 0.72)';
    g.strokeText(text, centerX, H * 0.52, maxW);
    g.fillStyle = '#f5f6f8';
    g.fillText(text, centerX, H * 0.52, maxW);
    g.restore();
  };

  drawHcdcLabel('HOLY CROSS OF DAVAO', W * 0.24, 720);
  drawHcdcLabel('EX FIDE AD VERITATEM', W * 0.76, 720);

  // Subtle ambient shadow right at the clamped ends (u near 0 & 1) where leather collar pinches the fabric
  const leftAO = g.createLinearGradient(0, 0, 120, 0);
  leftAO.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
  leftAO.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = leftAO;
  g.fillRect(0, 0, 120, H);

  const rightAO = g.createLinearGradient(W, 0, W - 120, 0);
  rightAO.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
  rightAO.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = rightAO;
  g.fillRect(W - 120, 0, 120, H);

  // --- 2. Fine Satin Polyester Weave Bump Map ---
  const bCanvas = document.createElement('canvas');
  bCanvas.width = W;
  bCanvas.height = H;
  const bg = bCanvas.getContext('2d')!;
  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, W, H);

  // Ultra-fine diagonal satin weave threads
  bg.strokeStyle = 'rgba(255,255,255,0.16)';
  bg.lineWidth = 1;
  for (let x = -H; x < W; x += 4) {
    bg.beginPath();
    bg.moveTo(x, H);
    bg.lineTo(x + H, 0);
    bg.stroke();
  }
  for (let y = 0; y < H; y += 3) {
    bg.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.09)';
    bg.fillRect(0, y, W, 1);
  }
  // Subtle raised woven selvedge edges
  bg.fillStyle = '#aaaaaa';
  bg.fillRect(0, 0, W, 6);
  bg.fillRect(0, H - 6, W, 6);

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.anisotropy = 16;
  bumpMap.wrapS = THREE.ClampToEdgeWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Physically Realistic Sculpted 3D Folded-Arch Satin-Polyester HCDC Lanyard.
 * Models how a real flat woven ID lanyard actually lies on a desk:
 * two graceful straight-tapered V-arms resting flat on the felt mat that rise
 * and roll cleanly onto their vertical edge (0 -> 90 -> 180 deg) around the rounded
 * turnaround arch, casting a realistic soft interior shadow — completely still & rock-solid.
 */
export class HcdcVerletLanyard {
  public readonly mesh: THREE.Mesh;
  private readonly RENDER_N = 180;
  private readonly ribbonHalfW = 0.105;
  private readonly ribbonHalfT = 0.0065;

  private readonly geo: THREE.BufferGeometry;
  private readonly vPos: Float32Array;
  private readonly vNorm: Float32Array;
  private readonly restOffsets: THREE.Vector3[];
  private readonly curPts: THREE.Vector3[];
  private readonly rolls: Float32Array;
  private readonly minYs: Float32Array;
  private readonly tmpAnchor = new THREE.Vector3();
  private readonly tmpTarget = new THREE.Vector3();
  private readonly tangent = new THREE.Vector3();
  private readonly flatSide = new THREE.Vector3();
  private readonly flatNormal = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private readonly normal = new THREE.Vector3();
  private readonly worldUp = new THREE.Vector3(0, 1, 0);

  constructor(initialCollarPos: THREE.Vector3, initialCollarQuat: THREE.Quaternion) {
    const f = new THREE.Vector3(0, 1, 0).applyQuaternion(initialCollarQuat).normalize();
    const r = new THREE.Vector3(1, 0, 0).applyQuaternion(initialCollarQuat).normalize();
    const c = initialCollarPos;

    const pt = (fwdDist: number, rightDist: number, y: number) =>
      new THREE.Vector3(
        c.x + f.x * fwdDist + r.x * rightDist,
        y,
        c.z + f.z * fwdDist + r.z * rightDist
      );

    // Authentic longer teardrop V-loop with a natural relaxed drape & standing 3D fabric arch!
    const ctrlPts = [
      pt(0.0, -0.012, c.y - 0.004),
      pt(0.32, -0.02, 0.17),
      pt(0.78, -0.04, 0.025),
      pt(1.38, 0.04, 0.02),
      pt(1.98, 0.24, 0.06),   // extending gracefully further across the desk
      pt(2.42, 0.56, 0.155),  // apex of the standing 3D fabric arch (ribbon standing cleanly on edge!)
      pt(2.14, 0.86, 0.085),  // rolling smoothly back down onto the desk
      pt(1.54, 0.76, 0.02),
      pt(0.92, 0.48, 0.025),
      pt(0.36, 0.16, 0.18),
      pt(0.0, 0.012, c.y + 0.012),
    ];

    const spline = new THREE.CatmullRomCurve3(ctrlPts, false, 'centripetal', 0.5);
    const sampledPts = spline.getSpacedPoints(this.RENDER_N);

    this.rolls = new Float32Array(this.RENDER_N + 1);
    this.minYs = new Float32Array(this.RENDER_N + 1);
    this.restOffsets = [];
    this.curPts = [];

    for (let i = 0; i <= this.RENDER_N; i++) {
      const u = i / this.RENDER_N;
      const archRoll = smoothstep(0.32, 0.68, u) * Math.PI;
      this.rolls[i] = archRoll;

      const sinR = Math.abs(Math.sin(archRoll));
      const cosR = Math.abs(Math.cos(archRoll));
      const minCenterY = this.ribbonHalfW * sinR + this.ribbonHalfT * cosR + 0.01;
      this.minYs[i] = minCenterY;
      if (sampledPts[i].y < minCenterY) {
        sampledPts[i].y = minCenterY;
      }

      this.curPts.push(sampledPts[i].clone());
      this.restOffsets.push(sampledPts[i].clone().sub(initialCollarPos));
    }

    // Build 3D Volumetric Ribbon Geometry (top face, bottom face, left selvedge, right selvedge = 8 verts/ring)
    const vertsPerRing = 8;
    const totalVerts = (this.RENDER_N + 1) * vertsPerRing;
    this.vPos = new Float32Array(totalVerts * 3);
    this.vNorm = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    const indices: number[] = [];

    for (let i = 0; i <= this.RENDER_N; i++) {
      const u = i / this.RENDER_N;
      const base = i * vertsPerRing;

      // Top face (verts 0, 1 — faces UP on Arm 1 where roll=0): v=1 at -side (left of T), v=0 at +side (right of T)
      uvs[(base + 0) * 2] = u;
      uvs[(base + 0) * 2 + 1] = 1;
      uvs[(base + 1) * 2] = u;
      uvs[(base + 1) * 2 + 1] = 0;

      // Bottom face (verts 2, 3 — faces UP on Arm 2 where roll=PI!):
      // At roll=PI, +S is LEFT of T and -S is RIGHT of T -> assign v=1 to +S (vert 2) and v=0 to -S (vert 3) so text reads upright!
      uvs[(base + 2) * 2] = u;
      uvs[(base + 2) * 2 + 1] = 1;
      uvs[(base + 3) * 2] = u;
      uvs[(base + 3) * 2 + 1] = 0;

      // Left blue selvedge edge (verts 4, 5)
      uvs[(base + 4) * 2] = u;
      uvs[(base + 4) * 2 + 1] = 0.98;
      uvs[(base + 5) * 2] = u;
      uvs[(base + 5) * 2 + 1] = 0.94;

      // Right blue selvedge edge (verts 6, 7)
      uvs[(base + 6) * 2] = u;
      uvs[(base + 6) * 2 + 1] = 0.02;
      uvs[(base + 7) * 2] = u;
      uvs[(base + 7) * 2 + 1] = 0.06;

      if (i < this.RENDER_N) {
        const n = (i + 1) * vertsPerRing;
        indices.push(base + 0, base + 1, n + 0, base + 1, n + 1, n + 0);
        indices.push(base + 2, base + 3, n + 2, base + 3, n + 3, n + 2);
        indices.push(base + 4, n + 4, base + 5, base + 5, n + 4, n + 5);
        indices.push(base + 6, base + 7, n + 6, base + 7, n + 7, n + 6);
      }
    }

    const tangent = new THREE.Vector3();
    const flatSide = new THREE.Vector3();
    const flatNormal = new THREE.Vector3();
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.vPos, 3));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(this.vNorm, 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geo.setIndex(indices);
    this.rebuildRibbon();

    const { map, bumpMap } = createHcdcStrapTextures();
    // Silky satin-matte sublimated polyester material matching the reference fabric sheen
    const mat = new THREE.MeshPhysicalMaterial({
      map,
      bumpMap,
      bumpScale: 0.006,
      roughness: 0.62,
      metalness: 0.05,
      sheen: 0.85,
      sheenRoughness: 0.44,
      sheenColor: new THREE.Color('#f4cfd4'),
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => {};
  }

  private rebuildRibbon() {
    const vertsPerRing = 8;
    const ht = this.ribbonHalfT;
    const { tangent, flatSide, flatNormal, side, normal, worldUp } = this;

    for (let i = 0; i <= this.RENDER_N; i++) {
      const p = this.curPts[i];
      if (i === 0) {
        tangent.subVectors(this.curPts[1], this.curPts[0]);
      } else if (i === this.RENDER_N) {
        tangent.subVectors(this.curPts[this.RENDER_N], this.curPts[this.RENDER_N - 1]);
      } else {
        tangent.subVectors(this.curPts[i + 1], this.curPts[i - 1]);
      }
      if (tangent.lengthSq() < 1e-8) tangent.set(0, 0, -1);
      else tangent.normalize();

      flatSide.crossVectors(tangent, worldUp);
      if (flatSide.lengthSq() < 1e-5) flatSide.set(1, 0, 0);
      else flatSide.normalize();

      flatNormal.crossVectors(flatSide, tangent).normalize();
      if (flatNormal.y < 0) flatNormal.negate();

      const roll = this.rolls[i];
      const cosR = Math.cos(roll);
      const sinR = Math.sin(roll);
      side.copy(flatSide).multiplyScalar(cosR).addScaledVector(flatNormal, sinR).normalize();
      normal.copy(flatNormal).multiplyScalar(cosR).addScaledVector(flatSide, -sinR).normalize();

      const u = i / this.RENDER_N;
      const edgeDist = Math.min(u, 1 - u);
      const endTaper = edgeDist < 0.05 ? 0.62 + 0.38 * (edgeDist / 0.05) : 1.0;
      const hw = this.ribbonHalfW * endTaper;

      const tlx = p.x - side.x * hw + normal.x * ht;
      const tly = p.y - side.y * hw + normal.y * ht;
      const tlz = p.z - side.z * hw + normal.z * ht;

      const trx = p.x + side.x * hw + normal.x * ht;
      const try_ = p.y + side.y * hw + normal.y * ht;
      const trz = p.z + side.z * hw + normal.z * ht;

      const blx = p.x - side.x * hw - normal.x * ht;
      const bly = p.y - side.y * hw - normal.y * ht;
      const blz = p.z - side.z * hw - normal.z * ht;

      const brx = p.x + side.x * hw - normal.x * ht;
      const bry = p.y + side.y * hw - normal.y * ht;
      const brz = p.z + side.z * hw - normal.z * ht;

      const writeVert = (offset: number, vx: number, vy: number, vz: number, nx: number, ny: number, nz: number) => {
        const k = (i * vertsPerRing + offset) * 3;
        this.vPos[k] = vx;
        this.vPos[k + 1] = vy;
        this.vPos[k + 2] = vz;
        this.vNorm[k] = nx;
        this.vNorm[k + 1] = ny;
        this.vNorm[k + 2] = nz;
      };

      writeVert(0, tlx, tly, tlz, normal.x, normal.y, normal.z);
      writeVert(1, trx, try_, trz, normal.x, normal.y, normal.z);
      writeVert(2, brx, bry, brz, -normal.x, -normal.y, -normal.z);
      writeVert(3, blx, bly, blz, -normal.x, -normal.y, -normal.z);
      writeVert(4, tlx, tly, tlz, -side.x, -side.y, -side.z);
      writeVert(5, blx, bly, blz, -side.x, -side.y, -side.z);
      writeVert(6, trx, try_, trz, side.x, side.y, side.z);
      writeVert(7, brx, bry, brz, side.x, side.y, side.z);
    }
  }

  /**
   * Silky damped fabric follow-through:
   * - Completely still & 0-CPU at rest (zero jitter!).
   * - When the ID slides aside, lifts, or flips 180°, the pinned ends stay glued to the carabiner
   *   while the long satin loop flexes & trails naturally across the desk (riding cleanly over the iPad!).
   */
  public update(dt: number, collarAnchor: THREE.Object3D) {
    collarAnchor.getWorldPosition(this.tmpAnchor);
    let maxMoved = 0;

    for (let i = 0; i <= this.RENDER_N; i++) {
      const u = i / this.RENDER_N;
      // 0 at carabiner ends, 1 at far loop apex
      const distFromPin = Math.sin(u * Math.PI);
      const restOff = this.restOffsets[i];

      // Keep far fabric resting on desk surface even when the carabiner lifts up during a card flip!
      const anchorYInfluence = 1 - Math.min(1, distFromPin * 1.45);
      const restY = Math.max(this.minYs[i], this.tmpAnchor.y + restOff.y);
      const targetY = THREE.MathUtils.lerp(this.minYs[i] + 0.015, restY, anchorYInfluence);

      this.tmpTarget.set(
        this.tmpAnchor.x + restOff.x,
        targetY,
        this.tmpAnchor.z + restOff.z
      );

      // Smoothly drape lanyard over the Silver iPad Pro footprint with soft feathered edges (zero hard step!)
      const ipadHalfX = 1.04;
      const ipadHalfZ = 0.76;
      const dxIpad = Math.abs(this.tmpTarget.x - -5.06) - ipadHalfX;
      const dzIpad = Math.abs(this.tmpTarget.z - -1.05) - ipadHalfZ;
      const distOutside = Math.max(dxIpad, dzIpad);
      if (distOutside < 0.35) {
        const ramp = 1 - smoothstep(0.0, 0.35, Math.max(0, distOutside));
        const ipadSurfaceY = 0.105 + this.minYs[i] * 0.5;
        this.tmpTarget.y = Math.max(this.tmpTarget.y, THREE.MathUtils.lerp(this.minYs[i], ipadSurfaceY, ramp));
      }

      // Distance-based fabric drag: pinned ends track instantly, far arch trails lazily like real satin!
      const speed = THREE.MathUtils.lerp(30, 4.4, distFromPin);
      const alpha = 1 - Math.exp(-speed * dt);
      const p = this.curPts[i];
      const dx = (this.tmpTarget.x - p.x) * alpha;
      const dy = (this.tmpTarget.y - p.y) * alpha;
      const dz = (this.tmpTarget.z - p.z) * alpha;
      p.x += dx;
      p.y += dy;
      p.z += dz;

      const d = Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
      if (d > maxMoved) maxMoved = d;
    }

    if (maxMoved > 0.00015) {
      this.rebuildRibbon();
      (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.geo.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
    }
  }
}
